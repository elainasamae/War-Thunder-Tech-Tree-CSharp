// Air RB base-health alternatives, read from the same game snapshot as the ordnance.
// Scope policy: use the standard four-base Air RB template. Legacy three-base
// and special JIP mission templates are not ordinary alternatives for every plane.
// This scope correction is not proof of every server's current mission rotation.
// Audited native
// missionGetBalanceLevel and mission.ranks.max share game_start.maxRank; the GUI
// converts that rank with rank / 3 + 1 (native-bridge.md records version limits).
import assert from 'node:assert/strict';

const ROOT = 'mis.vromfs.bin_u/gamedata/missions/templates/';
export const BOMBING_ZONE_TARGET_PATHS = {
  respawning: `${ROOT}enduring_confrontation/bdt_bases_destroy_template.blkx`,
};
export const RESPAWN_COUNT_MODES_PATH = 'gui.vromfs.bin_u/globals/missions/respawncountmodes.nut';
export const BOMBING_ZONE_RANK_RULE_PATHS = {
  conversion: 'gui.vromfs.bin_u/globals/ranks_common_shared.nut',
  spread: 'gui.vromfs.bin_u/scripts/events/secondgamemodesutils.nut',
};
const list = value => value == null ? [] : Array.isArray(value) ? value : [value];
const positive = value => Number.isSafeInteger(value) && value > 0;
const targets = action => list(action).flatMap(item => list(item?.target));
const same = (actual, expected, label) => assert.deepEqual(actual, expected, `Game base-health structure changed: ${label}`);

function walk(value, visit, path = []) {
  if (!value || typeof value !== 'object') return;
  for (const [key, item] of Object.entries(value)) {
    // Mission editor disabled actions have a __ prefix; they are not executable writes.
    if (key.startsWith('__')) continue;
    visit(key, item, [...path, key]);
    walk(item, visit, [...path, key]);
  }
}

function readBands(document) {
  const healthVar = 'bdt_base_hp';
  const balanceVar = 'bdt_balance_level';
  const triggers = document?.triggers;
  const group = triggers?.bdt_balance_routine;
  const init = triggers?.bdt_init;
  assert(group && init, 'Missing game bombing-zone template triggers');
  same(init.actions?.missionGetBalanceLevel, { input_var: balanceVar }, 'balance-level input');
  const enabled = targets(init.actions?.triggerEnable);
  const bands = [];
  for (const [name, trigger] of Object.entries(group)) {
    const setters = list(trigger?.actions?.varSetReal).filter(item => item?.var === healthVar);
    if (!setters.length) continue;
    assert.equal(setters.length, 1, 'Ambiguous base-health assignment');
    const setter = setters[0];
    same(Object.keys(setter).sort(), ['value', 'var'], 'literal health assignment');
    assert(positive(setter.value), 'Invalid game bombing-zone health');
    assert(enabled.includes(name), `Base-health branch is not activated: ${name}`);
    assert.equal(trigger.props?.conditionsType, 'ALL', 'Unsupported base-health condition grouping');
    same(Object.keys(trigger.conditions ?? {}), ['varCompareInt'], 'balance-only health condition');
    same(trigger.else_actions ?? {}, {}, 'health branch else actions');
    let min = 0, max = Infinity;
    for (const condition of list(trigger.conditions.varCompareInt)) {
      same(Object.keys(condition).sort(), ['comparasion_func', 'value', 'var_value'], 'balance comparison');
      assert.equal(condition.var_value, balanceVar);
      assert(Number.isSafeInteger(condition.value) && condition.value >= 0, 'Invalid balance-level boundary');
      if (condition.comparasion_func === 'less') max = Math.min(max, condition.value - 1);
      else if (condition.comparasion_func === 'more') min = Math.max(min, condition.value + 1);
      else throw Error(`Unsupported balance comparison: ${condition.comparasion_func}`);
    }
    assert(min <= max, 'Empty game base-health interval');
    assert(targets(trigger.actions.triggerEnable).includes('bomb_areas_helicpoters_check'));
    bands.push({ name, min, max, health: setter.value });
  }
  bands.sort((a, b) => a.min - b.min);
  assert(bands.length > 0 && bands[0].min === 0, 'Missing lowest base-health interval');
  for (let i = 1; i < bands.length; i++) assert.equal(bands[i].min, bands[i - 1].max + 1, 'Base-health intervals overlap or have gaps');
  assert.equal(bands.at(-1).max, Infinity, 'Missing highest base-health interval');

  // Reject added formulas/writes instead of quietly publishing stale literal health.
  const allowed = new Set(bands.map(band => `bdt_balance_routine.${band.name}.actions.varSetReal`));
  allowed.add('bdt_balance_routine.bomb_areas_helicpoters_check.actions.varModify');
  let areaCount = 0;
  let fireParameters = null;
  walk(triggers, (key, value, path) => {
    if (key.startsWith('var') && /^(varSet|varModify)/.test(key)) {
      for (const action of list(value)) if (action?.var === healthVar)
        assert(allowed.has(path.join('.')), `Unrecognized base-health write: ${path.join('.')}`);
    }
    if (key === 'missionSetBombingArea') for (const area of list(value)) {
      assert.equal(area.use_variable, true, 'Base no longer uses calculated health');
      assert.equal(area.var_value, healthVar, 'Base health variable changed');
      // Audited native loop burns only while 0 < HP < maxHP * hpFireMult.
      // A positive fireSpeed removes maxHP * fireSpeed * dt. Read the current
      // snapshot's parameters instead of retaining the former 5% estimate.
      assert(Number.isFinite(area.hpFireMult) && area.hpFireMult > 0 && area.hpFireMult < 1,
        'Invalid game base burnout fraction');
      assert(Number.isFinite(area.fireSpeed) && area.fireSpeed > 0, 'Inactive or invalid game base fire speed');
      const parameters = { fraction: area.hpFireMult, speed: area.fireSpeed };
      if (fireParameters) same(parameters, fireParameters, 'team burnout parameters differ');
      else fireParameters = parameters;
      areaCount++;
    }
  });
  assert.equal(areaCount, 2, 'Bombing-area template layout changed');
  assert.equal(document.variables?.bdt_mission_mode, 'planes', 'Standard Air RB template is no longer in plane mode');
  const heli = group.bomb_areas_helicpoters_check;
  same(heli?.conditions, { varCompareString: { var_value: 'bdt_mission_mode', value: 'heli', comparasion_func: 'equal' } }, 'helicopter-only adjustment');
  same(heli.actions?.varModify, { operator: 'divAB', value: 10, var: healthVar }, 'helicopter adjustment');
  same(heli.else_actions ?? {}, {}, 'plane health adjustment');
  return { bands, fireParameters };
}

export function isAirRealisticAircraft(unitCosts) {
  return ['exp_fighter', 'exp_assault', 'exp_bomber'].includes(unitCosts?.unitClass);
}

function aircraftBattleRanks(unitCosts) {
  const rank = unitCosts?.economicRankHistorical;
  assert(Number.isSafeInteger(rank) && rank >= 0, 'Invalid Air RB economic rank');
  const modifications = unitCosts.modifications ?? {};
  assert(typeof modifications === 'object' && !Array.isArray(modifications), 'Invalid aircraft modifications');
  const deltas = new Set([0]);
  // getSelectableAddMranks uses distinct configured deltas, not their sum. We
  // cannot know which modifications this viewer bought or which BR they selected.
  // Weapon required_mods do not force the player's selected BR to their minimum.
  for (const [id, modification] of Object.entries(modifications)) {
    const delta = modification?.addMrank;
    if (delta == null) continue;
    assert(Number.isSafeInteger(delta) && delta >= 0, `Invalid aircraft addMrank: ${id}`);
    deltas.add(delta);
  }
  return [...deltas].map(delta => {
    assert(Number.isSafeInteger(rank + delta), 'Invalid effective Air RB rank');
    return rank + delta;
  }).sort((a, b) => a - b);
}

export function bombingZoneRankCeiling(costs) {
  // The GUI's getMaxEconomicRank reads this same-snapshot global cap. Also cap
  // by available aircraft ranks so another vehicle mode cannot invent Air RB rooms.
  assert(Number.isSafeInteger(costs?.economicRankMax) && costs.economicRankMax >= 0, 'Invalid game economic rank ceiling');
  const ranks = Object.values(costs).filter(isAirRealisticAircraft).flatMap(aircraftBattleRanks);
  assert(ranks.length > 0, 'No aircraft ranks in economy snapshot');
  return Math.min(costs.economicRankMax, Math.max(...ranks));
}

export function bombingZoneTargetCatalog(documents, respawnModes, rankCeiling, rankRules) {
  // Client respawnCountModes.nut: SINGLE_SPAWN=1, missionsText.nut labels it noRespawns.
  // Air RB uses the single selected aircraft (official Realistic Battles mode page).
  // Multi-spawn/custom/EC/Arcade missions are outside this profile's scope.
  assert(/\bSINGLE_SPAWN\s*=\s*1\b/.test(respawnModes ?? ''), 'Single-spawn mission semantics changed');
  assert(Number.isSafeInteger(rankCeiling) && rankCeiling >= 0, 'Invalid Air RB room rank ceiling');
  // Audited normal-mode rules; larger live event-specific spreads are not covered.
  // A same-snapshot GUI change requires renewed review, not silent old formulas.
  assert(/\blet\s+calcBattleRatingFromRank\s*=\s*@\(economicRank\)\s+round_by_value\(economicRank\s*\/\s*3\.0\s*\+\s*1,\s*0\.1\)/
    .test(rankRules?.conversion ?? ''), 'Game battle-rating conversion changed');
  assert(/\bconst\s+DEFAULT_MM_RANGE_MRANK_SPREAD\s*=\s*3\s*(?:\r?\n|;|$)/
    .test(rankRules?.spread ?? ''), 'Game default matchmaking rank spread changed');
  const bands = [];
  let burnoutRemainingFraction = null;
  for (const [kind, path] of Object.entries(BOMBING_ZONE_TARGET_PATHS)) {
    const parsed = readBands(documents[path]);
    if (burnoutRemainingFraction !== null) same(parsed.fireParameters.fraction, burnoutRemainingFraction, 'template burnout fractions differ');
    burnoutRemainingFraction = parsed.fireParameters.fraction;
    for (const band of parsed.bands) bands.push({
      ...band, kind, label: '重生战区',
    });
  }
  return { bands, rankCeiling, burnoutRemainingFraction };
}

const battleRating = rank => Math.round((rank / 3 + 1) * 10) / 10;

export function bombingZoneTargets(catalog, unitCosts) {
  if (!isAirRealisticAircraft(unitCosts)) return null;
  const ranks = aircraftBattleRanks(unitCosts);
  assert(ranks.every(rank => rank <= catalog.rankCeiling), 'Aircraft rank exceeds game room ceiling');
  const healths = new Map();
  // Normal Air RB has at most three integer ranks (1.0 BR) of room spread.
  // Its TOP rank is own rank through own+3, not the opponents' own-3..own+3.
  for (const rank of ranks) for (const band of catalog.bands) {
    const min = Math.max(rank, band.min);
    const max = Math.min(rank + 3, catalog.rankCeiling, band.max);
    if (min > max) continue;
    const target = healths.get(band.health) ?? { labels: new Set(), intervals: [] };
    target.labels.add(band.label);
    target.intervals.push({ min, max });
    healths.set(band.health, target);
  }
  assert(healths.size > 0, 'No reachable bombing-zone health for aircraft');
  const variants = [...healths].sort(([a], [b]) => a - b).map(([health, target]) => {
    const intervals = target.intervals.sort((a, b) => a.min - b.min);
    const min = intervals[0].min;
    let max = intervals[0].max;
    for (const interval of intervals.slice(1)) {
      // Current configured deltas produce contiguous possible room intervals.
      // Do not flatten a future disjoint set into misleading displayed BR bounds.
      assert(interval.min <= max + 1, 'Disjoint bombing-zone room BR ranges need display review');
      max = Math.max(max, interval.max);
    }
    return { id: `hp_${health}`, label: [...target.labels].join(' / '), health,
      room_br_min: battleRating(min), room_br_max: battleRating(max) };
  });
  return {
    mode: 'air_realistic',
    // Legacy immutable files used an estimated 5% allowance without this flag.
    // The native self-burning comparison is strictly below remaining HP.
    burnout_remaining_fraction: catalog.burnoutRemainingFraction,
    burnout_requires_strictly_below: true,
    variants,
    note: '按普通空战历史模式四基地规则与这架飞机的可选战斗等级对照；组队进入更高等级另计。',
  };
}
