import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVehicleInfoHandler, matchScore, searchKey } from '../src/self-host/vehicle-info';

const handler = createVehicleInfoHandler({ dataDir: 'Data' });
const get = async (path: string, ip = '1.1.1.1') => {
  const response = await handler(new Request(`https://wtwiki.pw${path}`, { headers: { 'CF-Connecting-IP': ip } }));
  return { status: response.status, body: await response.json(), headers: response.headers };
};

test('search keys ignore case, spaces, punctuation and a leading count', () => {
  assert.equal(searchKey('2 × AGM-130A-12 guided bomb'), 'agm130a12guidedbomb');
  assert.equal(matchScore(searchKey('m1a2'), ['M1A2']), 3);
  assert.equal(matchScore(searchKey('m1a2'), ['M1A2 SEP']), 2);
  assert.equal(matchScore(searchKey('sep'), ['M1A2 SEP']), 1);
  assert.equal(matchScore(searchKey('t90'), ['M1A2']), 0);
});

test('vehicles are found by Chinese name, English name or id, best match first', async () => {
  const zh = await get('/api/vehicles/search?q=梅卡瓦 Mk.4M');
  assert.equal(zh.status, 200);
  assert.equal(zh.body.results[0].id, 'il_merkava_mk_4m');
  assert.deepEqual(zh.body.results[0].country, { code: 'israel', name: '以色列' });
  assert.equal(zh.body.results[0].type, 'ground');
  const en = await get('/api/vehicles/search?q=F-15E&type=aviation');
  assert.equal(en.body.results[0].id, 'f_15e');
  assert.equal(typeof en.body.results[0].battleRating.groundRb, 'number');
  assert.equal(en.headers.get('Access-Control-Allow-Origin'), null);
});

test('vehicle info combines the tree entry with specifications, APS and loadouts', async () => {
  const tank = await get('/api/vehicles/info?id=il_merkava_mk_4m');
  assert.equal(tank.status, 200);
  assert.equal(tank.body.aps.model, 'trophy_hv');
  assert.deepEqual(tank.body.aps.horizontal, [-180, 180]);
  assert.ok(tank.body.specifications.protection);
  assert.equal(tank.body.loadouts, undefined);
  const jet = await get('/api/vehicles/info?q=F-15E&sections=loadouts');
  assert.equal(jet.body.id, 'f_15e');
  assert.equal(jet.body.specifications, undefined);
  const agm = jet.body.loadouts.weapons.find((w: { name: string }) => w.name === 'AGM-130A-12 guided bomb');
  assert.equal(agm.man_in_the_loop, true);
  assert.equal(agm.name_zh, 'AGM-130A-12 制导炸弹');
  const mods = await get('/api/vehicles/info?id=us_m1a2_sep2_abrams_trophy&sections=modifications');
  assert.ok(mods.body.modifications.categories.length > 0);
});

test('weapons come from the datamine with man-in-the-loop flags', async () => {
  const found = await get('/api/weapons/search?q=Walleye');
  assert.equal(found.status, 200);
  const byFile = (name: string) => found.body.results.find((w: { file: string }) => w.file.endsWith(`/${name}.blkx`));
  assert.equal(byFile('us_agm_62a_2_erdl').manInTheLoop, true);
  assert.equal(byFile('us_agm_62a').manInTheLoop, false);
  assert.match(byFile('us_agm_62a').page, /^https:\/\/wtwiki\.pw\/gamedata\/\?id=/);
});

test('bad queries, unknown vehicles and too many requests are answered as JSON errors', async () => {
  assert.equal((await get('/api/vehicles/search?country=nowhere&q=a')).body.code, 'INVALID_QUERY');
  assert.equal((await get('/api/vehicles/info')).status, 400);
  assert.equal((await get('/api/vehicles/info?id=no_such_tank')).status, 404);
  assert.equal((await get('/api/weapons/search')).status, 400);
  const limited = createVehicleInfoHandler({ dataDir: 'Data', limitPerMinute: 2 });
  for (let i = 0; i < 2; i++) await limited(new Request('https://wtwiki.pw/api/vehicles/search?q=t', { headers: { 'CF-Connecting-IP': '9.9.9.9' } }));
  const response = await limited(new Request('https://wtwiki.pw/api/vehicles/search?q=t', { headers: { 'CF-Connecting-IP': '9.9.9.9' } }));
  assert.equal(response.status, 429);
  const missing = createVehicleInfoHandler({ dataDir: 'no-such-folder' });
  assert.equal((await missing(new Request('https://wtwiki.pw/api/vehicles/search?q=t'))).status, 503);
});

test('a weapon lists the vehicles using it, and a tank shell its penetration without a vehicle', async () => {
  const { body } = await get('/api/weapons/search?q=DM53&limit=5', '7.7.7.1');
  const rh120 = body.results.find((r: { weapon: string }) => r.weapon.includes('Rh120 L/55 A1'));
  assert.ok(rh120.vehicles.some((v: { id: string; name: string }) => v.id === 'germ_leopard_2a6' && v.name === '豹 2A6'));
  assert.equal(rh120.vehiclesTotal, rh120.vehicles.length);
  assert.deepEqual(rh120.dataPath, ['120mm_DM_APDS_FS', 'bullet']);
  const kinetic = rh120.penetration.penetration_profiles[0];
  assert.equal(kinetic.mechanism_zh, '动能');
  assert.deepEqual(kinetic.penetration_mm[0], { distance_m: 10, by_angle: { '0': 653, '30': 551, '60': 377 } });
  // Guided rounds come with the figures of their own data block.
  const r73 = (await get('/api/weapons/search?q=R-73&limit=1', '7.7.7.1')).body.results[0];
  assert.equal(r73.missile.loadFactorMax, 40);
  assert.equal(r73.missile.opticalSeeker.angleMax, 75);
  assert.ok(r73.missile.thrustVectoringAngle > 0);
});

test('details carry Chinese names next to the wiki labels, and aircraft their gun belts', async () => {
  const tank = (await get('/api/vehicles/info?id=germ_leopard_2a6&sections=specifications,ammunition', '7.7.7.2')).body;
  assert.ok(tank.gameVersion);
  assert.deepEqual(tank.specifications.protection.features_zh, ['复合装甲']);
  assert.equal(tank.specifications.optics.device_zh.gunner, '热成像仪');
  assert.equal(tank.specifications.main_gun.name_zh, '120 毫米 Rh120 L/55 坦克炮');
  assert.equal(tank.ammunition.ammunition[0].characteristics[0].label_zh, '口径');
  const plane = (await get('/api/vehicles/info?id=p-51d-5&sections=ammunition', '7.7.7.2')).body;
  const gun = plane.ammunition.weapons[0];
  assert.equal(gun.name_zh, '12.7 毫米 M2 勃朗宁 机枪');
  const belt = gun.belts[0];
  assert.deepEqual([belt.name, belt.name_zh, belt.filling], ['Default', '默认', 'API-T/AP/AP/I']);
  assert.equal(belt.rounds[1].name_zh, 'M2 穿甲弹');
  assert.deepEqual(belt.penetration_mm[0], { distance_m: 10, by_angle: { '0': 30, '30': 22, '60': 11 } });
});

test('ships are found by name and answer with specifications, shells and modifications', async () => {
  for (const [q, id] of [
    ['Yamato', 'jp_battleship_yamato'],
    ['Bismarck', 'germ_battleship_bismarck'],
    ['USS Iowa', 'us_battleship_iowa_class_iowa'],
    ['大和', 'jp_battleship_yamato'],
  ]) {
    const found = await get(`/api/vehicles/search?q=${encodeURIComponent(q)}`, '6.6.6.1');
    assert.equal(found.status, 200);
    assert.equal(found.body.results[0].id, id, q);
    assert.equal(found.body.results[0].type, 'ship');
    assert.equal(found.body.results[0].typeName, '蓝水舰队');
    assert.equal(found.body.results[0].role, 'Battleship');
    assert.equal(found.body.results[0].roleName, '战列舰');
    assert.equal(found.body.results[0].battleRating.sb, null);
  }
  // type=naval matches both fleets; type=boat only the coastal one.
  const naval = await get('/api/vehicles/search?country=germany&type=naval&limit=50', '6.6.6.2');
  // The 51 German ships alone now fill the first 50 results.
  const ships = await get('/api/vehicles/search?country=germany&type=ship&limit=50', '6.6.6.2');
  assert.equal(ships.body.total, 51);
  assert.equal(naval.body.results.length, 50);
  const boats = await get('/api/vehicles/search?country=germany&type=boat&limit=50', '6.6.6.2');
  assert.ok(boats.body.results.every((r: { type: string }) => r.type === 'boat'));
  assert.equal(boats.body.total, 40);
  assert.equal(naval.body.total, ships.body.total + boats.body.total);
  const byId = await get('/api/vehicles/search?country=germany&type=naval&q=' + encodeURIComponent(boats.body.results[0].id), '6.6.6.2');
  assert.equal(byId.body.results[0].id, boats.body.results[0].id);
  assert.equal(byId.body.results[0].type, 'boat');

  const iowa = await get('/api/vehicles/info?q=USS Iowa', '6.6.6.3');
  assert.equal(iowa.status, 200);
  assert.equal(iowa.body.id, 'us_battleship_iowa_class_iowa');
  assert.equal(iowa.body.name, '衣阿华');
  const spec = iowa.body.specifications;
  assert.equal(spec.naval, true);
  assert.ok(spec.displacement);
  assert.equal(spec.forward_speed.rb, 60);
  assert.equal(spec.forward_speed.ab.maximum, 70);
  assert.ok(spec.armour.some((zone: { part_zh: string }) => zone.part_zh === '舰体'));
  const main = spec.armament.find((gun: { role: string }) => gun.role === 'primary');
  assert.equal(main.role_zh, '主炮');
  assert.ok(main.name_zh);
  const ammo = iowa.body.ammunition;
  assert.equal(ammo.source, 'datamine');
  const shells = ammo.weapons.find((w: { role: string }) => w.role === 'main');
  assert.equal(shells.count, 9);
  const ap = ammo.ammunition.find((r: { type: string }) => /^AP/.test(r.type));
  assert.ok(ap.name_zh);
  assert.equal(ap.penetration_profiles[0].mechanism_zh, '动能');
  assert.ok(ap.penetration_profiles[0].penetration_mm[0].by_angle['0'] > 500);
  assert.equal(iowa.body.loadouts, undefined);
  assert.equal(iowa.body.equipment, undefined);
  assert.equal(iowa.body.aps, undefined);
  // Torpedo and depth charge setups.
  const fletcher = await get(
    '/api/vehicles/info?id=us_destroyer_fletcher&sections=specifications',
    '6.6.6.3',
  );
  const setup = fletcher.body.specifications.additional_armament[0];
  assert.equal(setup.setup_zh, '方案 1');
  assert.match(setup.items[0].name, /torpedo/);
  const mods = await get(
    '/api/vehicles/info?id=jp_battleship_yamato&sections=modifications',
    '6.6.6.3',
  );
  assert.ok(
    mods.body.modifications.categories.some((c: { name: string }) => c.name === 'Firepower'),
  );
  // A naval shell lists the ships firing it, with its penetration.
  const shell = await get('/api/weapons/search?q=460 mm Type 91 APCBC&limit=1', '6.6.6.4');
  const yamato = shell.body.results[0];
  assert.ok(
    yamato.vehicles.some(
      (v: { id: string; name: string }) => v.id === 'jp_battleship_yamato' && v.name === '大和',
    ),
  );
  assert.equal(yamato.penetration.penetration_profiles[0].mechanism_zh, '动能');
  assert.equal(
    (await get('/api/vehicles/search?type=fleet', '6.6.6.4')).body.code,
    'INVALID_QUERY',
  );
});

test('every unit has its battle ratings for the replay PR, aircraft also their ground battle ones', async () => {
  const { status, body } = await get('/api/vehicles/ratings', '7.7.7.9');
  assert.equal(status, 200);
  assert.deepEqual(body.ratings.us_m1a2_sep2_abrams, [13.3, 13.3, 13.3]);
  assert.equal(body.ratings.f_15e.length, 5);
  assert.ok(body.ratings.f_15e.every((value: number | null) => typeof value === 'number'));
  assert.ok(Object.keys(body.ratings).length > 2000);
});
