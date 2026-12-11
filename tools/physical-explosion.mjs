// Ground-weapon blast estimates from the matching game version's explosive.blkx
// and armor_classes.blkx bombing_zone. Calibrated against HE and HEAT economic
// damage; this does not simulate the placement or additional effects of a hit.
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const scalar = value => Array.isArray(value) ? value[0] : value;
const none = () => ({ damage: 0, explosive: false, estimated: false });
const unknown = reason => ({ damage: null, explosive: true, estimated: false, reason });
const excludedTypes = new Set(['aam', 'sam_tank', 'sam', 'flr', 'flare', 'chff', 'chaff', 'smoke', 'smoke_shell']);
// Verified solid 25 lb AP Mk1/Mk2 rockets and TBA Multi-Dart payloads omit both
// explosive fields. Missing fields on an unspecified/HE payload prove nothing.
const inertTypes = new Set(['ap_tank', 'apds_fs_long_tank']);
const incendiaries = new Set(['napalm', 'napalm_gel', 'oktogel', 'octogel', 'sks', 'fp_02', 'aerea_64057']);

function curvePoints(config, name) {
  const curve = config?.explosiveTypeToSplashParams?.[name];
  if (!object(curve)) return null;
  const points = Object.entries(curve).filter(([key]) => /^p\d+$/.test(key))
    .sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1))).map(([, point]) => point);
  if (points.length < 2 || points.some((point, i) => !Array.isArray(point) || point.length !== 2
    || !finite(point[0]) || !finite(point[1]) || point[0] < 0 || point[1] < 0
    || (i > 0 && (point[0] <= points[i - 1][0] || point[1] < points[i - 1][1])))) return null;
  return points;
}

const onlyKeys = (value, keys) => object(value) && Object.keys(value).every(key => keys.includes(key));
const nonnegative = value => finite(value) && value >= 0;
function validShatters(value) {
  if (!onlyKeys(value, ['useRealShatters', 'countPortion', 'segment'])) return false;
  if (value.useRealShatters != null && typeof value.useRealShatters !== 'boolean') return false;
  if (value.countPortion != null && !nonnegative(value.countPortion)) return false;
  if (value.segment == null) return true;
  const segments = Array.isArray(value.segment) ? value.segment : [value.segment];
  return segments.every(segment => onlyKeys(segment,
    ['radiusScale', 'penetrationScale', 'damageScale', 'angles', 'countPortion'])
    && Object.entries(segment).every(([key, v]) => key === 'angles'
      ? Array.isArray(v) && v.length === 2 && v.every(finite)
      : nonnegative(v)));
}

function hasOverride(document, projectile) {
  for (const source of [document, projectile]) {
    // Explicit blast amplitude/penetration changes are not the standard model.
    for (const key of ['splashDamage', 'splash', 'splashPenetration', 'splashRadius', 'explosiveDamage', 'blastDamage',
      'explosiveStrength', 'strengthEquivalent', 'tntEquivalent'])
      if (source[key] != null) return true;
    const damage = source.damage;
    if (damage != null) {
      if (!onlyKeys(damage, ['explosive', 'kinetic', 'shatter', 'offset'])) return true;
      if (damage.offset != null && !finite(damage.offset)) return true;
      const explosive = damage.explosive;
      // Geometry and separate kinetic/shatter channels do not add to the base
      // blast value. FFAR/Zuni/TBA and kinetic AP bombs calibrate these shapes.
      if (explosive != null && (!onlyKeys(explosive, ['offset', 'radius'])
        || (explosive.offset != null && !finite(scalar(explosive.offset)))
        || (explosive.radius != null && !nonnegative(scalar(explosive.radius))))) return true;
      const kinetic = damage.kinetic;
      if (kinetic != null && (!onlyKeys(kinetic, ['damageType', 'demarrePenetrationK',
        'demarreSpeedPow', 'demarreMassPow', 'demarreCaliberPow'])
        || Object.entries(kinetic).some(([key, v]) => key === 'damageType'
          ? v !== 'generic' : !nonnegative(v)))) return true;
      if (damage.shatter != null && !validShatters(damage.shatter)) return true;
    }
  }
  return false;
}

// The calibrated target has no additional armour-quality/damage modifiers. A
// future target schema change must be reviewed instead of silently ignored.
export function validateBombingZone(zone) {
  return onlyKeys(zone, ['armorThickness', 'armorThrough', 'restrainExplosionDamage',
    'splashPenetrationToArmorThreshold', 'napalmDamageMult'])
    && finite(zone.armorThickness) && zone.armorThickness > 0
    && nonnegative(zone.restrainExplosionDamage)
    && zone.armorThrough === 1 && zone.splashPenetrationToArmorThreshold === 0
    && (zone.napalmDamageMult == null || nonnegative(zone.napalmDamageMult));
}

function interpolate(points, mass) {
  if (mass < points[0][0] || mass > points.at(-1)[0]) return null;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    if (mass <= x1) return y0 + (y1 - y0) * (mass - x0) / (x1 - x0);
  }
  return null;
}

/** Estimate ONE projectile, before rack/external ammunition counts.
 * document: resolved weapon BLK; weapon: its bomb/rocket payload, or null to
 * select automatically; config: the FULL same-version explosive.blkx object;
 * bombingZone: the exact armor_classes.blkx bombing_zone object of that version.
 * Caller must also filter mount triggers (AAM, smoke and countermeasures) and
 * prefer an existing economic weaponDamage, especially for incendiary weapons.
 * A null damage plus reason is actionable missing/unsupported data, never zero.
 * rawDamage lets the caller round once after summing complete racks.
 */
export function estimateGroundWeaponDamage(document, weapon, config, bombingZone) {
  if (!object(document)) return unknown('missing-weapon-document');
  if (document.fuelTankGun || document.boosterGun || document.airDropGun || document.undercarriageGun
    || document.torpedoGun || (!document.bombGun && !document.rocketGun)) return none();
  const projectile = weapon ?? (document.bombGun ? document.bomb : document.rocket);
  if (!object(projectile)) return unknown('missing-projectile');
  const bulletType = scalar(projectile.bulletType);
  const explosiveType = scalar(projectile.explosiveType);
  // AGM-122 and LD-10 reuse the AAM projectile type, but their actual seeker is
  // explicitly passive and ground-only. The caller still filters AAM mounts.
  const seeker = projectile.guidance?.radarSeeker;
  const groundPassiveRadar = bulletType === 'aam' && projectile.guidanceType === 'radar'
    && seeker?.groundVehiclesAsTarget === true && seeker.aircraftAsTarget === false
    && seeker.targetSignatureType === 'radarIntercept' && seeker.active === false;
  if ((excludedTypes.has(bulletType) && !groundPassiveRadar) || explosiveType === 'smoke_composition') return none();
  if (incendiaries.has(explosiveType) || projectile.fireDamage != null || document.fireDamage != null)
    return unknown('incendiary-requires-economic-damage');
  if (/cluster|nuclear/i.test(String(bulletType ?? '')) || projectile.clusterMunition != null
    || projectile.submunition != null || projectile.submunitions != null || projectile.nuclear != null
    || projectile.nuclearYield != null || projectile.yield != null || document.nuclear != null)
    return unknown('unsupported-special-warhead');
  if (/hesh/i.test(String(bulletType ?? ''))) return unknown('unsupported-squash-head');
  if (projectile.cumulativeDamage != null && (!onlyKeys(projectile.cumulativeDamage,
    ['armorPower', 'distance', 'damage', 'onHitChanceMultFire'])
    || Object.values(projectile.cumulativeDamage).some(value => !nonnegative(value))))
    return unknown('custom-cumulative-override');
  if (hasOverride(document, projectile)) return unknown('custom-explosion-override');
  const mass = scalar(projectile.explosiveMass);
  // Solid AP rockets have no explosive charge. An identified explosive with a
  // missing mass remains unknown rather than becoming a false zero.
  if (mass == null) return explosiveType == null && inertTypes.has(bulletType)
    ? none() : unknown('missing-explosive-mass');
  if (!finite(mass) || mass < 0) return unknown('invalid-explosive-mass');
  if (mass === 0) return none();
  if (typeof explosiveType !== 'string' || !explosiveType) return unknown('missing-explosive-type');
  const type = config?.explosiveTypes?.[explosiveType];
  if (!object(type)) return unknown('unknown-explosive-type');
  const strength = scalar(type.strengthEquivalent);
  if (!finite(strength) || strength <= 0) return unknown('invalid-strength-equivalent');
  const points = curvePoints(config, 'explosiveMassToDamage');
  if (!points) return unknown('invalid-damage-curve');
  const penetrationPoints = curvePoints(config, 'explosiveMassToPenetration');
  if (!penetrationPoints) return unknown('invalid-penetration-curve');
  if (!validateBombingZone(bombingZone)) return unknown('invalid-bombing-zone');
  const massEquivalent = mass * strength;
  // The public config does not establish extrapolation semantics outside the
  // table. Do not substitute a constant TNT ratio or invent a distant endpoint.
  if (!finite(massEquivalent)) return unknown('outside-damage-curve');
  let damage = interpolate(points, massEquivalent);
  if (damage == null) return unknown('outside-damage-curve');
  const penetration = interpolate(penetrationPoints, massEquivalent);
  if (penetration == null) return unknown('outside-penetration-curve');
  if (penetration < bombingZone.armorThickness)
    damage *= penetration / bombingZone.armorThickness * bombingZone.restrainExplosionDamage;
  return { damage: Math.round(damage), rawDamage: damage, explosive: true, estimated: true };
}
