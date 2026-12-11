import assert from 'node:assert/strict';
import test from 'node:test';
import {
  battleRating,
  parseNavalPage,
  parseTrees,
  researchCost,
  treeVehicles,
  unitList,
} from '../tools/update-naval-wiki.mjs';

const escape = (html) =>
  html.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const item = (id, name, { req, cls = '' } = {}) =>
  `<div class="wt-tree_item${cls}" data-unit-id="${id}"${req ? ` data-unit-req="${req}"` : ''}><div class="wt-tree_item-icon" style="background-image:url(&#039;https://static.encyclopedia.warthunder.com/slots/${id}.png&#039;)" loading="lazy"></div><div class="wt-tree_item-text"><span>${name}</span></div><a class="wt-tree_item-link" href="/unit/${id}"></a></div>`;
const rank = (roman, researchable, premium) =>
  `<div class="wt-tree_r-header wt-tree_row"><div style="grid-column: 1 / 3"><div class="wt-tree_r-header_label">Rank <span>${roman}</span></div></div><div style="grid-column: 4 / 6"><div class="wt-tree_r-header_label"></div></div></div>` +
  `<div class="wt-tree_rank wt-tree_row"><div style="grid-column: 1 / 3"><table class="wt-tree_rank-instance" style="margin-left:auto;">${researchable}</table></div>` +
  `<div class="wt-tree_v-line" style="grid-column: 3 / 4"><div class="wt-tree_v-line_instance"></div></div><div style="grid-column: 4 / 6"><table class="wt-tree_rank-instance">${premium}</table></div></div>`;
const list = [
  [
    'us_destroyer_clemson_litchfield',
    'USS Litchfield',
    'usa',
    1,
    { ab: 7, rb: 7 },
    0,
    [],
    [['destroyer', 'Destroyer', '#ffac6f'], [0, 'Free', 'w'], ''],
  ],
  [
    'us_cruiser_northampton_class',
    'USS Northampton',
    'usa',
    4,
    { ab: 14, rb: 14 },
    0,
    [],
    [['cruiser', 'Heavy cruiser', '#f66'], [270000, '270,000', 'w'], ''],
  ],
  [
    'us_cruiser_portland_class',
    'USS Portland',
    'usa',
    4,
    { ab: 15, rb: 15 },
    0,
    [],
    [['cruiser', 'Heavy cruiser', '#f66'], [300000, '300,000', 'w'], ''],
  ],
  [
    'us_destroyer_welborn',
    'USS Welborn C. Wood',
    'usa',
    1,
    { ab: 8, rb: 8 },
    1,
    [],
    [['destroyer', 'Destroyer', '#ffac6f'], [1000, '1,000', 'g'], ''],
  ],
  [
    'us_destroyer_event',
    'USS Event',
    'usa',
    1,
    { ab: 8, rb: 8 },
    0,
    [],
    [['destroyer', 'Destroyer', '#ffac6f'], [], ''],
  ],
  [
    'us_destroyer_squad',
    'USS Squad',
    'usa',
    4,
    { ab: 14, rb: 14 },
    2,
    [],
    [['destroyer', 'Destroyer', '#ffac6f'], [450000, '450,000', 'w'], ''],
  ],
];
// One nation of the /ships tree page: two ranks, a folder, premium, event and squadron vehicles.
const treePage =
  `<script>window.WT_UnitList = '${JSON.stringify(list)}';\n</script>` +
  `<div class="unit-tree" data-tree-id="usa" style="display:none"><div class="wt-tree wt-tree--double">` +
  rank(
    'I',
    `<tr><td>${item('us_destroyer_clemson_litchfield', 'USS Litchfield')}</td><td></td></tr>`,
    `<tr><td>${item('us_destroyer_welborn', 'USS Welborn C. Wood', { cls: ' wt-tree_item--prem' })}</td><td>${item('us_destroyer_event', 'USS Event')}</td></tr>`,
  ) +
  rank(
    'IV',
    `<tr><td></td><td><div class="wt-tree_group" data-unit-id="us_cruiser_group" data-unit-req="us_destroyer_clemson_litchfield"><div class="wt-tree_group-folder"><div class="wt-tree_group-folder_inner"><div class="wt-tree_item-icon" style="background-image:url(&#039;https://static.encyclopedia.warthunder.com/slots/us_cruiser_group.png&#039;)"></div><div class="wt-tree_item-text"><span>USS Northampton/Portland</span></div></div></div><div class="wt-tree_group-items"><canvas class="wt-tree_group-canvas"></canvas>${item('us_cruiser_northampton_class', 'USS Northampton')}${item('us_cruiser_portland_class', 'USS Portland', { req: 'us_cruiser_northampton_class' })}</div></div></td></tr>`,
    `<tr><td>${item('us_destroyer_squad', 'USS Squad', { cls: ' wt-tree_item--squad' })}</td></tr>`,
  ) +
  `</div></div>`;

test('naval tree pages become tree files: ranks, sections, folders, premium kinds and ratings', () => {
  const trees = parseTrees(treePage);
  assert.deepEqual(Object.keys(trees), ['usa']);
  assert.deepEqual(trees.usa.groups, {
    us_cruiser_group: {
      name: 'USS Northampton/Portland',
      image_url: 'https://static.encyclopedia.warthunder.com/slots/us_cruiser_group.png',
    },
  });
  const vehicles = treeVehicles(trees.usa, unitList(treePage), {
    us_destroyer_clemson_litchfield: 'Free',
    us_cruiser_northampton_class: '96,000',
    us_cruiser_portland_class: '120,000',
  });
  const byId = Object.fromEntries(vehicles.map((v) => [v.unit_id, v]));
  assert.deepEqual(
    vehicles.map((v) => v.tree_order),
    [1, 2, 3, 4, 5, 6],
  );
  const litchfield = byId.us_destroyer_clemson_litchfield;
  assert.equal(litchfield.rank, 'I');
  assert.equal(litchfield.tree_section, 'researchable');
  assert.equal(litchfield.research_display, 'Free');
  assert.equal(litchfield.research_rp, 0);
  assert.equal(litchfield.purchase_sl, 0);
  assert.equal(litchfield.battle_rating_ab, '3.3');
  assert.equal(litchfield.battle_rating_sb, null);
  assert.equal(litchfield.role, 'Destroyer');
  assert.equal(litchfield.fetch_status, 'OK');
  // The folder's first ship inherits the folder's requirement; the second follows the first.
  const northampton = byId.us_cruiser_northampton_class;
  assert.equal(northampton.rank_number, 4);
  assert.deepEqual([northampton.tree_row, northampton.tree_column], [1, 2]);
  assert.equal(northampton.group_id, 'us_cruiser_group');
  assert.equal(northampton.group_position, 1);
  assert.equal(northampton.requirement_id, 'us_destroyer_clemson_litchfield');
  assert.equal(northampton.research_rp, 96000);
  assert.equal(byId.us_cruiser_portland_class.requirement_id, 'us_cruiser_northampton_class');
  assert.equal(byId.us_cruiser_portland_class.group_position, 2);
  assert.equal(byId.us_cruiser_portland_class.vehicle, 'USS Portland');
  assert.equal(byId.us_destroyer_welborn.premium_kind, 'premium');
  assert.equal(byId.us_destroyer_welborn.purchase_sl, null);
  assert.equal(byId.us_destroyer_event.premium_kind, 'special');
  assert.equal(byId.us_destroyer_squad.premium_kind, 'squadron');
  assert.equal(byId.us_destroyer_squad.research_rp, 0);
  assert.equal(battleRating(23), '8.7');
});

const chars = (header, value) =>
  `<div class="game-unit_chars-line"> <span class="game-unit_chars-header">${header}</span> <span class="game-unit_chars-value"> ${value} </span> </div>`;
const sub = (header, value) =>
  `<div class="game-unit_chars-subline"> <span>${header}</span> <span class="game-unit_chars-value"> ${value} </span> </div>`;
const modes = (rbRef, rbBasic, abRef, abBasic, unit) =>
  `<span class="show-char-rb-mod-ref">${rbRef}</span><span class="show-char-rb-mod-basic text-danger">${rbBasic}</span><span class="show-char-ab-mod-ref text-success">${abRef}</span><span class="show-char-ab-mod-basic text-danger">${abBasic}</span> ${unit}`;
const penetration = escape(
  '<div><div class="form-text text-center">High-explosive fragmentation</div><div class="fw-bold text-center">65&nbsp;mm</div><div class="form-text text-center">Kinetic</div><table class="w-100 text-center"><tr class="border-bottom"><th class="border-end">Distance / Angle of attack</th><th>0°</th><th>30°</th><th>60°</th></tr><tr><th class="border-end">1000 m</th><td>870</td><td>671</td><td>311</td></tr><tr><th class="border-end">15000 m</th><td>599</td><td>474</td><td>231</td></tr></table></div>',
);
const shellPopover = escape(
  `<div class="game-unit_popover-header"><span>460 mm Type 91 APCBC</span></div><div class="game-unit_popover-content"><div style="font-size: .9em"><div class="mb-1">Armor-piercing capped ballistic capped shell</div><button type="button" class="penetration-info" data-bs-toggle="popover" data-bs-content="${penetration}"></button><div><div class="game-unit_chars-line"><div class="game-unit_chars-header">Caliber</div><div class="game-unit_chars-value">460&nbsp;mm</div></div><div class="game-unit_chars-line"><div class="game-unit_chars-header">Projectile Mass</div><div class="game-unit_chars-value">1,458.3 kg</div></div><div class="game-unit_chars-line"><div class="game-unit_chars-header">Muzzle Velocity</div><div class="game-unit_chars-value">780 m/s</div></div><div class="game-unit_chars-line"><div class="game-unit_chars-header">Explosive Mass</div><div class="game-unit_chars-value">23.9 kg</div></div></div></div></div>`,
);
const beltPopover = escape(
  `<div class="game-unit_popover-header"><span>Default</span></div><div class="game-unit_popover-content"><button type="button" class="penetration-info" data-bs-content="${escape('<div><table class="w-100"><tr><th>Distance / Angle of attack</th><th>0°</th><th>30°</th><th>60°</th></tr><tr><th class="border-end">10 m</th><td>55</td><td>41</td><td>21</td></tr></table></div>')}"></button><div>Belt filling: HEF-T/AP-T<br><ul class="ps-3 m-0"><li>HEF-T: High-explosive fragmentation tracer shell</li><li>AP-T: Armor-piercing tracer shell</li></ul></div></div>`,
);
const torpedo = escape(
  '<div class="game-unit_popover-header"><span>533 mm Mk.15 torpedo</span></div><div class="game-unit_popover-content"><div class="game-unit_chars-line"><div class="game-unit_chars-header">Projectile Mass</div><div class="game-unit_chars-value">1,559 kg</div></div><div class="game-unit_chars-line"><div class="game-unit_chars-header">Explosive Mass</div><div class="game-unit_chars-value">224 kg</div></div></div>',
);
// A ship unit page (IJN Yamato, trimmed): specification, three armament groups and torpedo setups.
const shipPage = `<div class="game-unit_card-info_line"><div class="game-unit_card-info_item"><div class="game-unit_card-info_value"> <div>400,000</div> <div> <img src="rp.png"> </div> </div> <div class="game-unit_card-info_title">Research</div> </div></div>
<div id="specification" class="block mb-3"> <div class="block-header">Specification</div> <div class="block-content pb-3">
<div class="game-unit_features mb-2"> <button type="button" class="game-unit_feature" data-feature-popover="x"><div class="icon"></div><span>Radar</span></button> </div>
<div class="game-unit_chars"> <div class="game-unit_chars-block"> <div class="game-unit_chars-line"> <span class="game-unit_chars-header">Armour</span> </div>
${sub('Citadel', '340 / 410 / 380&nbsp;mm')}${sub('Hull', '25&nbsp;mm (steel)')} </div>
<div class="game-unit_chars-block">${chars('Number of sections', '8')}${chars('Displacement', '72,809 t')}${chars('Crew', '3,332 persons')}</div>
<div class="game-unit_chars-block"> <div class="game-unit_chars-line"> <span class="game-unit_chars-header">Max speed</span> </div>
${sub('Forward', modes(51, 43, 59, 43, 'km/h'))}${sub('Backward', modes(18, 15, 21, 15, 'km/h'))} </div> </div> </div>
</div>
<div id="weapon"> <div class="block mb-3"> <div class="block-header">Primary armament</div> <div class="block-content pb-3"> <div class="tab-content"> <div id="weapon-preset-primary-0" class="tab-pane fade show active">
<div class="game-unit_weapon"> <span class="game-unit_weapon-title"><small>3 × Turret —</small> 3 × 460 mm/45 Type 94 gun</span> <div class="game-unit_chars mt-2">
<div class="game-unit_chars-block">${chars('Ammunition', '900 rounds')}</div>
<div class="game-unit_chars-block"> <div class="game-unit_chars-line"> <span class="game-unit_chars-header">Reload</span> <span class="game-unit_chars-info">basic crew → aces</span> </div> ${sub('', '41.3 → 31.7 s')} </div>
<div class="game-unit_chars-block">${chars('Vertical guidance', '-5 / 45°')}</div>
<div class="game-unit_chars-block"> <div class="game-unit_chars-line"> <span class="game-unit_chars-header"> Turret Rotation Speed </span> <span class="game-unit_chars-info"></span> </div> ${sub('Horizontal', modes(2, 1.7, 2, 1.7, '°/s'))} </div> </div>
<div class="game-unit_belts mt-2"> Available ammunition <table class="game-unit_belt-list"><thead><tr><th scope="col" rowspan="2">Ammunition</th><th scope="col" rowspan="2">Type</th><th scope="col" colspan="6">Armor penetration (mm) at a distance:</th></tr><tr><th scope="col">1000 m</th><th scope="col">15000 m</th></tr></thead><tbody><tr><td><button class="underline-dotted" data-feature-popover="${shellPopover}"><div class="game-unit_b-icon"></div>460 mm Type 91 APCBC</button></td><td style="font-size:.95em;">APCBC</td><td>870</td><td>599</td></tr></tbody></table> </div> </div>
</div> </div> </div> </div>
<div class="block mb-3"> <div class="block-header">Anti-aircraft armament</div> <div class="block-content pb-3"> <div class="tab-content"> <div id="weapon-preset-anti_aircraft-0" class="tab-pane fade show active">
<div class="game-unit_weapon"> <span class="game-unit_weapon-title"><small>50 × Turret —</small> 3 × <a href="/collections/weapon/25mm">25 mm/60 Type 96 automatic cannon</a></span> <div class="game-unit_chars mt-2">
<div class="game-unit_chars-block">${chars('Ammunition', '225,000 rounds')}${chars('Belt capacity', '15 rounds')}${chars('Fire rate', '261 shots/min')}</div> </div>
<div class="game-unit_belts mt-2"> Available belts <table class="game-unit_belt-list"><thead><tr><th scope="col">Belt</th><th scope="col">Belt filling</th></tr><tr><th scope="col">10 m</th></tr></thead><tbody><tr><td><button class="underline-dotted" data-feature-popover="${beltPopover}">Default</button></td><td>HEF-T/AP-T</td><td>55</td></tr></tbody></table> </div> </div>
</div> </div> </div> </div>
<div class="block mb-3"> <div class="block-header">Additional armament</div> <div class="block-content pb-3">
<div class="game-unit_chars-line"> <span class="game-unit_chars-header text-nowrap">Setup 1</span> <span class="game-unit_chars-value text-end">10 × <span class="underline-dotted" data-feature-popover="${torpedo}">533 mm Mk.15 torpedo</span></span> </div>
</div> </div> </div>
<div id="economy" class="block mb-3"> <div class="block-header">Economy</div> </div>`;

test('a ship page gives armour, speed, every armament with its shells, belts and torpedo setups', () => {
  assert.equal(researchCost(shipPage), '400,000');
  assert.equal(
    researchCost(
      '<div class="game-unit_card-info_value"> <span>Free</span> </div> <div class="game-unit_card-info_title">Research</div>',
    ),
    'Free',
  );
  const { specifications: spec, ammunition } = parseNavalPage(shipPage);
  assert.equal(spec.naval, true);
  assert.deepEqual(spec.features, ['Radar']);
  assert.deepEqual(spec.armour, [
    { part: 'Citadel', value: '340 / 410 / 380 mm' },
    { part: 'Hull', value: '25 mm (steel)' },
  ]);
  assert.equal(spec.sections, 8);
  assert.equal(spec.displacement, '72,809 t');
  assert.equal(spec.crew, 3332);
  assert.deepEqual(spec.forward_speed, {
    ab: { minimum: 43, maximum: 59 },
    rb: { minimum: 43, maximum: 51 },
    sb: { minimum: 43, maximum: 51 },
    unit: 'km/h',
  });
  const [main, aa] = spec.armament;
  assert.equal(main.role, 'primary');
  assert.equal(main.name, '460 mm/45 Type 94 gun');
  assert.deepEqual(
    [main.mount, main.mounts, main.per_mount, main.ammunition],
    ['3 × Turret', 3, 3, 900],
  );
  assert.deepEqual(main.reload, { basic: 41.3, aces: 31.7, unit: 's' });
  assert.deepEqual(main.vertical_guidance, { minimum: -5, maximum: 45, unit: '°' });
  assert.deepEqual(main.turret_horizontal.rb, { minimum: 1.7, maximum: 2 });
  assert.equal(aa.role, 'anti_aircraft');
  assert.equal(aa.name, '25 mm/60 Type 96 automatic cannon');
  assert.deepEqual([aa.mounts, aa.per_mount, aa.belt_capacity, aa.fire_rate], [50, 3, 15, 261]);
  assert.deepEqual(spec.additional_armament, [
    {
      role: 'additional',
      role_name: 'Additional armament',
      setup: 'Setup 1',
      items: [
        {
          name: '533 mm Mk.15 torpedo',
          count: 10,
          characteristics: [
            { label: 'Projectile Mass', value: '1,559 kg' },
            { label: 'Explosive Mass', value: '224 kg' },
          ],
        },
      ],
    },
  ]);
  const [shells, belts] = ammunition;
  assert.equal(shells.weapon, '460 mm/45 Type 94 gun');
  assert.deepEqual(shells.distances_m, [1000, 15000]);
  const apcbc = shells.ammunition[0];
  assert.equal(apcbc.name, '460 mm Type 91 APCBC');
  assert.equal(apcbc.type, 'APCBC');
  assert.equal(apcbc.projectile_mass, '1,458.3 kg');
  assert.equal(apcbc.muzzle_velocity, '780 m/s');
  assert.equal(apcbc.fragmentation_penetration_mm, 65);
  assert.deepEqual(apcbc.characteristics, [
    { label: 'Caliber', value: '460 mm' },
    { label: 'Explosive Mass', value: '23.9 kg' },
  ]);
  assert.deepEqual(apcbc.penetration_profiles, [
    {
      mechanism: 'Kinetic',
      angles_deg: [0, 30, 60],
      penetration_mm: [
        { distance_m: 1000, by_angle: { 0: 870, 30: 671, 60: 311 } },
        { distance_m: 15000, by_angle: { 0: 599, 30: 474, 60: 231 } },
      ],
    },
  ]);
  assert.equal(belts.role, 'anti_aircraft');
  assert.equal(belts.belts[0].filling, 'HEF-T/AP-T');
  assert.deepEqual(
    belts.belts[0].rounds.map((r) => r.code),
    ['HEF-T', 'AP-T'],
  );
  assert.deepEqual(belts.belts[0].penetration_mm, [
    { distance_m: 10, by_angle: { 0: 55, 30: 41, 60: 21 } },
  ]);
  assert.equal(parseNavalPage('<div id="general"></div>'), null);
});
