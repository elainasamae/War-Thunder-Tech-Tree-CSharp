import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basicRolesFromScript, classifyTrees, vehicleClassification, roleIconsFromScript, roleColorsFromScript, CLASSIFICATION_ICONS } from '../tools/update-vehicle-classes.mjs';
import { weaponLocales } from '../tools/missile-catalog.mjs';

// Basic role allowlists from the client's unitinforoles.nut, with secondary roles omitted.
const script = `let basicUnitRoles = {
  [ES_UNIT_TYPE_AIRCRAFT] = ["type_fighter", "type_assault", "type_bomber"],
  [ES_UNIT_TYPE_TANK] = ["type_tank", "type_light_tank", "type_medium_tank", "type_heavy_tank",
    "type_tank_destroyer", "type_spaa"],
  [ES_UNIT_TYPE_BOAT] = ["type_boat", "type_heavy_boat", "type_barge", "type_frigate"],
  [ES_UNIT_TYPE_SHIP] = ["type_ship", "type_destroyer", "type_light_cruiser",
    "type_heavy_cruiser", "type_battlecruiser", "type_battleship", "type_submarine"],
  [ES_UNIT_TYPE_HELICOPTER] = ["type_attack_helicopter", "type_utility_helicopter"]
}
let unitRoleFontIcons = {
  fighter = loc("icon/unitclass/fighter"),
  assault = loc("icon/unitclass/assault"),
  bomber = loc("icon/unitclass/bomber"),
  attack_helicopter = loc("icon/unitclass/attack_helicopter"),
  utility_helicopter = loc("icon/unitclass/utility_helicopter"),
  light_tank = loc("icon/unitclass/light_tank"),
  medium_tank = loc("icon/unitclass/medium_tank"),
  heavy_tank = loc("icon/unitclass/heavy_tank"),
  tank_destroyer = loc("icon/unitclass/tank_destroyer"),
  spaa = loc("icon/unitclass/spaa"),
  boat = loc("icon/unitclass/gun_boat")
  heavy_boat = loc("icon/unitclass/heavy_gun_boat")
  barge = loc("icon/unitclass/naval_ferry_barge")
  frigate = loc("icon/unitclass/destroyer")
  battleship = loc("icon/unitclass/battleship")
}
let unitRoleByTag = {
  type_fighter = "medium_fighter"
  type_jet_fighter = "jet_fighter"
  type_naval_fighter = "naval_fighter"
  type_bomber = "medium_bomber"
  type_assault = "common_assault"
  type_attack_helicopter = "attack_helicopter"
  type_utility_helicopter = "utility_helicopter"
  type_light_tank = "light_tank"
  type_medium_tank = "medium_tank"
  type_heavy_tank = "heavy_tank"
  type_boat = "boat"
  type_heavy_boat = "heavy_boat"
  type_frigate = "frigate"
  type_battleship = "battleship"
}`;
const roles = basicRolesFromScript(script);
const icons = roleIconsFromScript(script);
const colorScript = `return const {
  medium_fighterColor = "#ffac6f"
  jet_fighterColor = "#ffcc66"
  naval_fighterColor = "#ffaba1"
  medium_bomberColor = "#a3b1ff"
  common_assaultColor = "#bde9b5"
  attack_helicopterColor = "#f2f266"
  utility_helicopterColor = "#9bf266"
  light_tankColor = "#ffeeee"
  medium_tankColor = "#ffaaaa"
  heavy_tankColor = "#ff6666"
  boatColor = "#00d5e2"
  heavy_boatColor = "#a3b1ff"
  frigateColor = "#ffac6f"
  battleshipColor = "#ff6666"
}`;
const colors = roleColorsFromScript(script, colorScript);
const locales = weaponLocales(`"<ID|readonly|noverify>";"<English>";"<Chinese>"\n
"mainmenu/type_light_tank";"Light Tank";"轻\u200b型\u200b坦\u200b克"
"mainmenu/type_medium_tank";"Medium Tank";"中型坦克"
"mainmenu/type_assault";"Attacker";"攻击机"
"mainmenu/type_fighter";"Fighter";"战斗机"
"mainmenu/type_bomber";"Bomber";"轰炸机"
"mainmenu/type_attack_helicopter";"Attack Helicopter";"攻击直升机"
"mainmenu/type_utility_helicopter";"Utility Helicopter";"通用直升机"
"mainmenu/type_battleship";"Battleship";"战列舰"
"mainmenu/type_torpedo_boat";"Motor Torpedo Boat";"鱼雷艇"
"mainmenu/type_submarine_chaser";"Sub-chaser";"猎潜艇"
"mainmenu/type_heavy_boat";"Armored Gun Boat";"装甲炮艇"
"mainmenu/type_frigate";"Frigate";"护卫舰"\n`);

test('game tags distinguish light/medium tanks and override misleading model categories', () => {
  const examples = [
    ['ground', 'tank', { type_light_tank: true }, 'type_light_tank', 'Light Tank', '轻型坦克', 'light_tank', '#ffeeee'],
    ['ground', 'tank', { type_medium_tank: true }, 'type_medium_tank', 'Medium Tank', '中型坦克', 'medium_tank', '#ffaaaa'],
    ['aviation', 'aircraft', { type_assault: true, type_strike_aircraft: true }, 'type_assault', 'Attacker', '攻击机', 'assault', '#bde9b5'],
    ['helicopter', 'helicopter', { type_attack_helicopter: true }, 'type_attack_helicopter', 'Attack Helicopter', '攻击直升机', 'assault', '#f2f266'],
    ['helicopter', 'helicopter', { type_utility_helicopter: true }, 'type_utility_helicopter', 'Utility Helicopter', '通用直升机', 'bomber', '#9bf266'],
    ['ship', 'ship', { type_battleship: true }, 'type_battleship', 'Battleship', '战列舰', 'battleship', '#ff6666'],
    ['boat', 'ship', { type_torpedo_boat: true, type_boat: true }, 'type_torpedo_boat', 'Motor Torpedo Boat', '鱼雷艇', 'gun_boat', '#00d5e2'],
    ['boat', 'ship', { type_frigate: true }, 'type_frigate', 'Frigate', '护卫舰', 'destroyer', '#ffac6f'],
  ];
  for (const [treeType, type, tags, code, name, name_zh, icon, color] of examples)
    assert.deepEqual(vehicleClassification({ type, tags }, treeType, roles, locales, icons, colors), { code, name, name_zh, icon, color });
});

test('basic role excludes secondary tags while color follows the first enabled color role', () => {
  const unit = { type: 'aircraft', tags: { type_jet_fighter: true, type_bomber: false, type_assault: true, type_fighter: true, type_naval_fighter: true } };
  assert.deepEqual(vehicleClassification(unit, 'aviation', roles, locales, icons, colors), { code: 'type_assault', name: 'Attacker', name_zh: '攻击机', icon: 'assault', color: '#ffcc66' });
});

test('F-15E uses the attack aircraft base class and coastal vessels retain their actual ship type', () => {
  const f15e = { type: 'aircraft', tags: { ally: true, country_usa: true, type_assault: true, type_strike_aircraft: true, airfield_take_off_air_rb: true, pacific: true, air: true } };
  assert.deepEqual(vehicleClassification(f15e, 'aviation', roles, locales, icons, colors), { code: 'type_assault', name: 'Attacker', name_zh: '攻击机', icon: 'assault', color: '#bde9b5' });
  const boats = [
    ['us_pt6', { country_usa: true, type_torpedo_boat: true, type_boat: true, ship: true, boat: true }, 'type_torpedo_boat', '鱼雷艇', 'gun_boat'],
    ['uk_73ft_vosper_type2', { country_britain: true, type_torpedo_boat: true, type_boat: true, ship: true, boat: true }, 'type_torpedo_boat', '鱼雷艇', 'gun_boat'],
    ['us_pc_451', { country_usa: true, type_submarine_chaser: true, type_heavy_boat: true, type_boat: true, ship: true, boat: true }, 'type_submarine_chaser', '猎潜艇', 'heavy_gun_boat'],
  ];
  for (const [id, tags, code, name_zh, icon] of boats) {
    const result = vehicleClassification({ type: 'ship', tags }, 'boat', roles, locales, icons, colors);
    assert.equal(result.code, code, id);
    assert.equal(result.name_zh, name_zh, id);
    assert.equal(result.icon, icon, id);
  }
  const baseFirst = { type: 'ship', tags: { type_heavy_boat: true, type_submarine_chaser: true, type_boat: true } };
  assert.equal(vehicleClassification(baseFirst, 'boat', roles, locales, icons, colors).code, 'type_submarine_chaser');
  baseFirst.tags.visibleBaseTag = true;
  assert.equal(vehicleClassification(baseFirst, 'boat', roles, locales, icons, colors).code, 'type_heavy_boat');
  assert.throws(() => vehicleClassification({ type: 'ship', tags: { type_boat: true } }, 'boat', roles, locales, icons, colors), /missing English\/Chinese locale: mainmenu\/type_boat/);
  assert.throws(() => vehicleClassification({ type: 'ship', tags: { type_unknown_boat: true, type_torpedo_boat: true, type_boat: true } }, 'boat', roles, locales, icons, colors), /missing English\/Chinese locale: mainmenu\/type_unknown_boat/);
});

test('classification changes only its dedicated field and accepts case differences in game IDs', () => {
  const input = { 'usa-ground.json': { vehicle_type: 'ground', summary: { count: 1 }, vehicles: [{ unit_id: 'us_m47_patton_ii', vehicle: 'M47', role: 'Legacy role', research_rp: 100, tree_column: 3 }] } };
  const original = structuredClone(input);
  const tags = { us_m47_patton_II: { type: 'tank', tags: { type_medium_tank: true } } };
  const first = classifyTrees(input, tags, roles, locales, icons, colors);
  assert.deepEqual(input, original);
  assert.equal(first.stats.changed, 1);
  const { classification, ...vehicle } = first.trees['usa-ground.json'].vehicles[0];
  assert.deepEqual(vehicle, original['usa-ground.json'].vehicles[0]);
  assert.deepEqual(first.trees['usa-ground.json'].summary, original['usa-ground.json'].summary);
  assert.equal(classification.code, 'type_medium_tank');
  assert.equal(classification.icon, 'medium_tank');
  assert.equal(classification.color, '#ffaaaa');
  const second = classifyTrees(first.trees, tags, roles, locales, icons, colors);
  assert.equal(second.stats.changed, 0);
  assert.deepEqual(second.trees, first.trees);
});

test('incomplete tags and translations fail with affected IDs before changing any tree', () => {
  const input = { 'usa-ground.json': { vehicle_type: 'ground', vehicles: [
    { unit_id: 'valid' }, { unit_id: 'missing' }, { unit_id: 'unknown' }, { unit_id: 'untranslated' }, { unit_id: 'wrong_type' },
  ] } };
  const original = structuredClone(input);
  const tags = {
    valid: { type: 'tank', tags: { type_light_tank: true } },
    unknown: { type: 'tank', tags: { type_new_tank: true } },
    untranslated: { type: 'tank', tags: { type_heavy_tank: true } },
    wrong_type: { type: 'aircraft', tags: { type_fighter: true } },
  };
  assert.throws(() => classifyTrees(input, tags, roles, locales, icons, colors), (error) => {
    assert.equal(error.statistics.checked, 5);
    assert.equal(error.statistics.classified, 1);
    assert.deepEqual(error.statistics.failures.map((entry) => entry.id), ['missing', 'unknown', 'untranslated', 'wrong_type']);
    assert.match(error.message, /no files written/);
    return true;
  });
  assert.deepEqual(input, original);
});

test('unsupported role table formats and case-colliding unit IDs cannot silently default', () => {
  assert.throws(() => basicRolesFromScript('let different = {}'), /basicUnitRoles table not found/);
  assert.throws(() => basicRolesFromScript(script.replace('ES_UNIT_TYPE_SHIP', 'ES_UNIT_TYPE_FUTURE_SHIP')), /invalid ship roles/);
  assert.throws(() => classifyTrees({}, { Duplicate: {}, duplicate: {} }, roles, locales, icons, colors), /Ambiguous unittags unit ID/);
});

test('coastal vessels with the same displayed subtype can have different basic icons', () => {
  const small = vehicleClassification({ type: 'ship', tags: { type_submarine_chaser: true, type_boat: true } }, 'boat', roles, locales, icons, colors);
  const large = vehicleClassification({ type: 'ship', tags: { type_submarine_chaser: true, type_heavy_boat: true, type_boat: true } }, 'boat', roles, locales, icons, colors);
  assert.equal(small.code, large.code);
  assert.equal(small.name_zh, large.name_zh);
  assert.equal(small.icon, 'gun_boat');
  assert.equal(large.icon, 'heavy_gun_boat');
  assert.equal(small.color, '#00d5e2');
  assert.equal(large.color, '#a3b1ff');
});

test('shared fighter and helicopter SVGs retain each actual game role color', () => {
  const examples = [
    ['aviation', { type: 'aircraft', tags: { type_jet_fighter: false, type_fighter: true } }, 'fighter', '#ffac6f'],
    ['aviation', { type: 'aircraft', tags: { type_jet_fighter: true, type_fighter: true } }, 'fighter', '#ffcc66'],
    ['aviation', { type: 'aircraft', tags: { type_naval_fighter: true, type_fighter: true } }, 'fighter', '#ffaba1'],
    ['aviation', { type: 'aircraft', tags: { type_assault: true } }, 'assault', '#bde9b5'],
    ['helicopter', { type: 'helicopter', tags: { type_attack_helicopter: true } }, 'assault', '#f2f266'],
    ['aviation', { type: 'aircraft', tags: { type_bomber: true } }, 'bomber', '#a3b1ff'],
    ['helicopter', { type: 'helicopter', tags: { type_utility_helicopter: true } }, 'bomber', '#9bf266'],
  ];
  for (const [type, unit, icon, color] of examples) {
    const result = vehicleClassification(unit, type, roles, locales, icons, colors);
    assert.equal(result.icon, icon);
    assert.equal(result.color, color);
  }
});

test('game palette references and opaque ARGB values become CSS RGB without swapping channels', () => {
  const unit = { type: 'tank', tags: { type_light_tank: true } };
  const colorFor = (definition) => vehicleClassification(unit, 'ground', roles, locales, icons,
    roleColorsFromScript(script, `return const {\n${definition}\n}`)).color;
  assert.equal(colorFor('light_tankColor = 0xFF102030'), '#102030');
  assert.equal(colorFor('light_tankColor = "#FFABCDEF"'), '#abcdef');
  assert.equal(colorFor('light_tankColor = "@alias"\nalias = "@original"\noriginal = 0xFF123456'), '#123456');
  assert.throws(() => colorFor('light_tankColor = "@absent"'), /missing game color: absent/);
  assert.throws(() => colorFor('light_tankColor = "@alias"\nalias = "@light_tankColor"'), /cyclic game color reference/);
  assert.throws(() => colorFor('light_tankColor = "#80112233"'), /non-opaque game role color/);
  assert.throws(() => colorFor('light_tankColor = futureColorFunction()'), /unsupported game color/);
});

test('missing or changed game color sources fail before publishing an incorrect fallback', () => {
  assert.throws(() => roleColorsFromScript('let other = {}', colorScript), /unitRoleByTag table not found/);
  assert.throws(() => roleColorsFromScript(script.replace('type_fighter = "medium_fighter"', 'type_fighter = unknownFunction()'), colorScript), /unsupported color role mapping/);
  assert.throws(() => roleColorsFromScript(script, 'let other = {}'), /color table not found/);
  assert.throws(() => roleColorsFromScript(script, 'return const {}'), /empty color table/);
  const unit = { type: 'tank', tags: { type_light_tank: true } };
  assert.throws(() => vehicleClassification(unit, 'ground', roles, locales, icons, { byTag: {}, palette: colors.palette }), /missing game color role/);
  const trees = { 'usa-ground.json': { vehicle_type: 'ground', vehicles: [{ unit_id: 'unit' }] } };
  const before = structuredClone(trees);
  assert.throws(() => classifyTrees(trees, { unit }, roles, locales, icons, { byTag: colors.byTag, palette: {} }), (error) => {
    assert.deepEqual(error.statistics.failures, [{ file: 'usa-ground.json', id: 'unit', reason: 'missing game color: light_tankColor' }]);
    return /no files written/.test(error.message);
  });
  assert.deepEqual(trees, before);
});

test('the inline submarine glyph is accepted only for the matching bluewater role', () => {
  const labels = new Map([...locales, ['mainmenu/type_submarine', { en: 'Submarine', zh: '潜艇' }]]);
  const unit = { type: 'ship', tags: { type_submarine: true } };
  const appearance = { byTag: { type_submarine: 'submarineColor' }, palette: { submarineColor: '#c6a0ff' } };
  const iconMap = { ...icons, type_submarine: 'submarine' };
  const role = vehicleClassification(unit, 'ship', roles, labels, iconMap, appearance);
  assert.equal(role.icon, 'submarine');
  assert.equal(role.name_zh, '潜艇');
  assert.throws(() => vehicleClassification(
    { type: 'tank', tags: { type_light_tank: true } }, 'ground', roles, labels,
    { ...iconMap, type_light_tank: 'submarine' }, colors,
  ), /missing supported icon/);
});

test('icon lookup changes and unavailable assets fail explicitly before publication', () => {
  assert.throws(() => roleIconsFromScript('let other = {}'), /unitRoleFontIcons table not found/);
  assert.throws(() => roleIconsFromScript(script.replace('loc("icon/unitclass/fighter")', 'unknownFunction()')), /unsupported icon mapping/);
  const unit = { type: 'tank', tags: { type_light_tank: true } };
  assert.throws(() => vehicleClassification(unit, 'ground', roles, locales, {}), /missing supported icon/);
  assert.throws(() => vehicleClassification(unit, 'ground', roles, locales, { type_light_tank: 'future_tank' }), /missing supported icon/);
  assert.throws(() => classifyTrees({ 'usa-ground.json': { vehicle_type: 'ground', vehicles: [{ unit_id: 'unit' }] } }, { unit }, roles, locales, {}), (error) => {
    assert.equal(error.statistics.failures[0].id, 'unit');
    assert.equal(error.statistics.classified, 0);
    return /no files written/.test(error.message);
  });
});

test('every allowed official SVG asset is present, attributable and unchanged', async () => {
  const folder = new URL('../Data/vehicle-class-icons/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', folder), 'utf8'));
  assert.deepEqual(Object.keys(manifest.assets).sort(), [...CLASSIFICATION_ICONS].sort());
  for (const [icon, record] of Object.entries(manifest.assets)) {
    const asset = await readFile(new URL(`${icon}.svg`, folder));
    assert.equal(record.source, `https://wiki.warthunder.com/static/class_icon/${icon}.svg`);
    assert.equal(createHash('sha256').update(asset).digest('hex'), record.sha256, icon);
    assert.equal(asset.length, record.bytes, icon);
    const svg = asset.toString('utf8');
    assert.match(svg, /<svg\s+id="icon"[^>]*viewBox="[-\d. ]+"/);
    assert.match(svg, /<path\s+fill="currentColor"[\s\S]+\bd="[^"]+"/);
    assert.doesNotMatch(svg, /<script|<foreignObject|\s(?:href|xlink:href|on\w+)\s*=/i);
  }
});
