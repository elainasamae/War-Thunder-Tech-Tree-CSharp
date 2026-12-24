// Shared by both import entry points. Classify extracted weapons, not country/name prefixes.
export function missileCategory(file, r) {
  if (!r || (!r.guidance && r.controlSensitivity === undefined)) return null;
  if (/_event(?:_|\.)/.test(file)) return null;
  if (file === 'fr_mm_38_exocet.blkx') return null; // Naval-only MM38, not air-launched AM39.
  const seeker = r.guidance?.radarSeeker;
  if (r.bulletType === 'aam') {
    return seeker?.aircraftAsTarget === false && seeker?.groundVehiclesAsTarget === true
      ? 'air-to-ground'
      : 'air-to-air';
  }
  if (/missile_air_to_uni|guided_missile_air_to_surface/.test(r.iconType ?? ''))
    return 'air-to-ground';
  // Helicopter ATGMs and guided rockets often reuse land-weapon icons. Keep an
  // explicit launch-family list rather than importing every tank missile.
  if (
    /^(cn_(akd_|ba_|cm_502kg|fire_snake_|hj_8)|euro_(hot|atgw3|trigat)|spike_(er|nlos)|zt_6_mokopa|sa_zt_35_ingwe|su_(9m(114|120|123|127|17)|s_25l|lmur)|tr_(cirit|l_umtas|umtas)|us_(hellfire_agm_|bgm_71_tow.*_heli|apkws_|agm_)|uk_(brimstone|martlet|alarm)|fr_fz275|il_gatr|dragonfly_atgm)/i.test(
      file,
    )
  )
    return 'air-to-ground';
  return null;
}
export function uniqueMissiles(missiles) {
  const packaged = (m) => /default|bol_pod|_group|_left|_right|_cwp|_heli/.test(m.file);
  const rank = (m) =>
    m.file.toLowerCase() === `${m.id}.blkx`.toLowerCase() ? 0 : packaged(m) ? 2 : 1;
  const fingerprint = (m) =>
    JSON.stringify([
      ...[
        'mass',
        'caliber',
        'length',
        'force',
        'force1',
        'force2',
        'force3',
        'timeFire',
        'timeFire1',
        'timeFire2',
        'timeFire3',
        'massEnd',
        'massEnd1',
        'massEnd2',
        'massEnd3',
        'CxK',
        'timeLife',
        'maxDistance',
        'motorStages',
        'guidanceType',
      ].map((k) => m.rocket[k]),
    ]);
  const groups = new Map(),
    result = [];
  for (const m of missiles.sort((a, b) => rank(a) - rank(b) || a.file.localeCompare(b.file))) {
    const group = groups.get(m.id) ?? [];
    const signature = fingerprint(m);
    if (group.length && (packaged(m) || group.includes(signature))) continue;
    const model = group.length
      ? { ...m, id: m.file.replace(/\.blkx$/, '') + (m.variant ? `_${m.variant}` : '') }
      : m;
    // bulletName can be reused by completely different missiles (e.g. AM39 and
    // Rb 15F, Spike ER and NLOS, AIM-4D and G). Retain their distinct ballistics.
    result.push(model);
    group.push(signature);
    groups.set(m.id, group);
  }
  return result.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
export function motorStages(r) {
  if (r.force > 0) return {};
  if ([1, 2, 3].some((i) => r[`force${i}`] > 0 && r[`timeFire${i}`] > 0)) {
    let start = r.fireDelay ?? 0,
      mass = r.mass;
    const stages = [];
    for (let i = 0; i < 4; i++) {
      const suffix = i || '';
      const duration = r[`timeFire${suffix}`] ?? 0;
      const force = r[`force${suffix}`] ?? 0;
      const end = r[`massEnd${suffix}`] ?? mass;
      if (
        ![start, duration, force, end].every(Number.isFinite) ||
        duration < 0 ||
        force < 0 ||
        end <= 0 ||
        end > mass
      )
        throw Error('无效旧式发动机参数');
      stages.push({ start, duration, force, massStart: mass, massEnd: end });
      start += duration;
      mass = end;
    }
    return { motorStages: stages };
  }
  let mass = r.mass,
    previousEnd = 0;
  const stages = [];
  let approximate = false;
  const numbered = (o, prefix) =>
    Object.keys(o)
      .filter((k) => new RegExp(`^${prefix}\\d+$`).test(k))
      .sort((a, b) => Number(a.slice(prefix.length)) - Number(b.slice(prefix.length)));
  for (const key of numbered(r, 'propulsion')) {
    const prop = r[key];
    let start = previousEnd + (prop.fireDelay ?? 0);
    for (const k of numbered(prop, 'impulse')) {
      const impulse = prop[k];
      const end = impulse.massEnd ?? mass - (impulse.massLost ?? 0);
      let force = impulse.force,
        duration = impulse.time;
      if (force === undefined && impulse.massFlow > 0 && impulse.isp > 0) {
        // Nominal full-flow estimate only: airflow/Mach/throttle maps and the
        // game propulsion autopilot are not implemented by this visualizer.
        force = impulse.massFlow * impulse.isp;
        duration = (mass - end) / impulse.massFlow;
        approximate = true;
      }
      if (
        ![force, duration, end, start].every(Number.isFinite) ||
        force < 0 ||
        duration < 0 ||
        end <= 0 ||
        end > mass
      )
        throw Error('无效或不支持的发动机参数');
      // The propulsion it belongs to: later ones can wait for propulsionAutopilot's ignition conditions.
      stages.push({ start, duration, force, massStart: mass, massEnd: end, propulsion: Number(key.slice(10)) });
      mass = end;
      start += duration;
      previousEnd = start;
    }
  }
  if (!stages.some((s) => s.force > 0 && s.duration > 0)) throw Error('缺少可用推进段');
  return {
    motorStages: stages,
    ...(approximate ? { propulsionApproximation: 'nominal-full-flow' } : {}),
  };
}
// Semicolon CSV supports quoted delimiters/newlines and doubled quotes.
export function parseCsv(text) {
  const rows = [];
  let row = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === ';' || ch === '\n')) {
      row.push(cell.replace(/\r$/, ''));
      cell = '';
      if (ch === '\n') {
        rows.push(row);
        row = [];
      }
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell.replace(/\r$/, ''));
    rows.push(row);
  }
  return rows;
}
export function weaponLocales(text) {
  const [header, ...rows] = parseCsv(text);
  const en = header.indexOf('<English>'),
    zh = header.indexOf('<Chinese>');
  if (en < 0 || zh < 0) throw Error('游戏武器语言文件缺少中英文列');
  const clean = (s = '') => s.replace(/[\u200b-\u200d\ufeff]/g, '').trim();
  return new Map(
    rows.flatMap((row) => {
      const names = { en: clean(row[en]), zh: clean(row[zh]) };
      return [
        [row[0], names],
        [row[0].toLowerCase(), names],
      ];
    }),
  );
}
export function weaponNames(locales, file, id) {
  const stem = file.replace(/\.blkx$/, '');
  const candidates = [stem, id, stem.replace(/_default.*$/, '')];
  const full = candidates.map((k) => locales.get(`weapons/${k}`)).find((n) => n?.en);
  const short = candidates.map((k) => locales.get(`weapons/${k}/short`)).find((n) => n?.en);
  const strip = (s) =>
    s
      ?.replace(
        /\s+(?:air-to-air|air-to-surface|air-to-ground|anti-ship)?\s*(?:missiles?|rockets?)$/i,
        '',
      )
      .replace(/\s*(?:空对空|空对地|空对面|空地|空空|反舰)?\s*(?:导弹|火箭弹)$/, '')
      .trim();
  if (!full && !short) {
    // No game name: borrow one from a sibling that differs only in the variant letters
    // (AGM-114A from "AGM-114B Hellfire" / "AGM-114B 地狱火"), else spell the designation from the id.
    const sibling = siblingNames(locales, id.toLowerCase());
    if (sibling) {
      const en = strip(sibling.en), zh = strip(sibling.zh);
      return { name: en, nameZh: zh || undefined, nameEn: en, nameSource: `units_weaponry.csv (${sibling.key})` };
    }
    const en = designation(id);
    return { name: en, nameZh: chinesePrefixes(locales).get(en.split('-')[0]) ? en.replace(/^[^-]+/, (p) => chinesePrefixes(locales).get(p)) : undefined, nameEn: en, nameSource: undefined };
  }
  return {
    name: strip(short?.en || full?.en),
    nameZh: strip(full?.zh || short?.zh) || undefined,
    nameEn: strip(full?.en || short?.en),
    nameSource: 'units_weaponry.csv',
  };
}
const NATION_PREFIX = /^(us|su|uk|fr|cn|il|it|jp|sw|swd|sws|sa|br|ir|de|ch|gr|is|rs|tr)_/;
/** A designation spelled from the id when the game has no name: cn_pl9 → PL-9, cn_ba_7 → BA-7, tr_umtas_missile → UMTAS. */
export function designation(id) {
  const tokens = id.toLowerCase().replace(NATION_PREFIX, '').split('_').filter((t) => t && t !== 'missile');
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i], next = tokens[i + 1];
    if (/^[a-z]+$/.test(t) && next && /^\d/.test(next)) { out.push(`${t}-${next}`.toUpperCase()); i++; }
    else if (/^[a-z]{1,3}\d/.test(t) && !t.includes('-')) out.push(t.replace(/^([a-z]+)(\d)/, '$1-$2').toUpperCase());
    else if (/^[a-z]$/.test(t) && /\d$/.test(out.at(-1) ?? '')) out[out.length - 1] += t.toUpperCase();
    else out.push(t.toUpperCase());
  }
  return out.join(' ').replace(/^KH-/, 'Kh-');
}
const prefixCache = new WeakMap();
/** Chinese series names the game uses (PL → 霹雳, TY → 天燕), learned from names such as "PL-5B" / "霹雳-5B". */
function chinesePrefixes(locales) {
  if (prefixCache.has(locales)) return prefixCache.get(locales);
  const map = new Map();
  for (const [key, { en, zh }] of locales) {
    if (!key.startsWith('weapons/') || !key.endsWith('/short')) continue;
    const e = en.match(/^([A-Z][A-Za-z]*)-(\S+)$/), z = zh.match(/^([一-鿿]+)-(\S+)$/);
    if (e && z && e[2] === z[2]) map.set(e[1], z[1]);
  }
  prefixCache.set(locales, map);
  return map;
}
/** The game names of the closest weapon whose id differs in the trailing variant letters of one part, rewritten for this id. */
function siblingNames(locales, id) {
  const tokens = id.split('_');
  let best;
  for (const [key, names] of locales) {
    if (!key.startsWith('weapons/') || key !== key.toLowerCase() || !names.en) continue;
    const other = key.slice(8).split('_');
    if (other.some((t) => t.includes('/')) || other.length !== tokens.length) continue;
    const diff = tokens.flatMap((t, i) => (t === other[i] ? [] : [i]));
    if (diff.length !== 1 || diff[0] === 0) continue;
    const i = diff[0], mine = tokens[i], theirs = other[i];
    let p = 0;
    while (p < mine.length && p < theirs.length && mine[p] === theirs[p]) p++;
    const add = mine.slice(p), drop = theirs.slice(p);
    // Only variant letters may differ (AIM-54A/54B, Kh-31P/31PK); other digits are another missile (9M336 Verba ≠ 9M342).
    if (!/^[a-z]*$/.test(add + drop) || (!p && !/\d$/.test(tokens[i - 1]))) continue;
    const before = i > 1 ? `${escapeRe(tokens[i - 1])}[-\\s]?` : '(?<![A-Za-z0-9])';
    const pattern = new RegExp(`${before}${escapeRe(theirs)}(?![A-Za-z0-9])`, 'i');
    const rewrite = (name) => {
      const m = name?.match(pattern);
      return m ? name.slice(0, m.index) + m[0].slice(0, m[0].length - drop.length) + add.toUpperCase() + name.slice(m.index + m[0].length) : undefined;
    };
    const en = rewrite(names.en);
    if (!en) continue;
    const distance = Math.abs((add.charCodeAt(0) || 96) - (drop.charCodeAt(0) || 96)) * 10 + add.length + drop.length;
    if (!best || distance < best.distance) best = { distance, key: key.slice(8), en, zh: rewrite(names.zh) };
  }
  return best;
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
export function groundMissileEntries(data) {
  const entries = [];
  const visit = (node, path = []) => {
    if (!node || typeof node !== 'object') return;
    const r = node.rocket;
    if (
      r &&
      (node.bulletType === 'sam_tank' || r.bulletType === 'sam_tank') &&
      r.guidanceType !== 'sns' &&
      (r.guidance || r.controlSensitivity !== undefined)
    ) {
      const seeker = r.guidance?.radarSeeker;
      if (!(seeker?.aircraftAsTarget === false && seeker?.groundVehiclesAsTarget === true))
        entries.push({
          rocket: r,
          bulletName: node.bulletName ?? r.bulletName,
          variant: path.join('.'),
        });
    }
    for (const [key, value] of Object.entries(node))
      if (key !== 'rocket') visit(value, [...path, key]);
  };
  visit(data);
  return entries;
}
export function groundWeaponNames(locales, file, id) {
  const specific = [id, `weapons/${id}/short`, `weapons/${id}`]
    .map((key) => locales.get(key) ?? locales.get(key.toLowerCase()))
    .find((n) => n?.en);
  if (specific)
    return {
      name: specific.en,
      nameEn: specific.en,
      nameZh: specific.zh || undefined,
      nameSource: 'units_weaponry.csv',
    };
  const fallback = weaponNames(locales, file, id);
  const strip = (s) =>
    s
      ?.replace(/\s+(?:AAM|SAM|ATGM(?:\/SAM)?)$/i, '')
      .replace(/\s*(?:地对空|便携式防空|防空\/反坦克|防空)导弹$/, '')
      .trim();
  return {
    ...fallback,
    name: strip(fallback.name),
    nameEn: strip(fallback.nameEn),
    nameZh: strip(fallback.nameZh),
  };
}
