import fs from 'node:fs';
const att = JSON.parse(fs.readFileSync('attackers.json'));
const meshes = JSON.parse(fs.readFileSync('meshes.json'));
const idx = JSON.parse(fs.readFileSync('index.json'));
const TYPE_ART = { ap_i_ball: 'ac_ap', ap_i_t_ball: 'ac_ap', ap_i_t_ball_M20: 'ac_ap', apcbc_tank: 'tank_shell_apcbc', apcr: 'tank_shell_apcr',
  apds_fs_long_tank: 'tank_shell_apdsfs_long', apds_fs_tungsten_l10_l15_tank: 'tank_shell_apdsfs_ld_13', he_frag_fs_tank: 'tank_shell_he_fs',
  he_frag_radio_fuse: 'tank_shell_he_vt', he_frag_tank: 'tank_shell_he', he_or_tank: 'tank_shell_he', heat_fs_tank: 'tank_shell_heat_fs',
  heat_mp_vt_tank: 'tank_shell_heat_mp_vt_fs', hesh_tank: 'tank_shell_hesh', sap_hei_t: 'ac_he', sap_hei_tank: 'tank_shell_sap', sap_tank: 'tank_shell_sap', sapcbc_tank: 'tank_shell_sap' };
const FAM = { apfsds: 'apdsfs', apds: 'apds', apcr: 'apcr', ap: 'ap', aphe: 'apcbc', heat: 'heat', hesh: 'hesh', he: 'he' };
const where = new Map();
for (const [pack, names] of Object.entries(idx.grp)) for (const n of names) if (!where.has(n) || pack.startsWith('patch/')) where.set(n, pack);
const rounds = {}, families = {};
for (const a of att.attackers) for (const s of a.shells) if (s.bullet) families[s.bullet] ??= s;
for (const [key, s] of Object.entries(families)) {
  const m = meshes[key] ?? {};
  let model = m.mesh ?? m.model ?? m.gbuf;
  if (!model && m.sabot?.startsWith('tank_sabot_')) model = 'tank_shell_' + m.sabot.slice('tank_sabot_'.length);
  // The launcher file names these rockets one level above their rocket block.
  model ||= {"atgm_302@220": "hj8_rocket_deployed", "120mm_type64@85": "type_64_mat_rocket_deployed", "130mm_type75@700": "130mm_type_75_rocket", "130mm_9m114@550": "9m114_rocket_deployed", "114mm_m8@260": "m8_rocket", "103_milan@200": "milan_rocket_deployed", "152mm_rp_3@260": "rp3_rocket", "127_bgm_71_tow@299": "bgm_71_tow_rocket_deployed", "136mm_k3s_hot@250": "waffensystem_hot_rocket_deployed", "164mm_lfk_ss_11@220": "ss11_rocket_deployed", "132mm_m_13@355": "m_13uk_rocket", "300mm_m_31_uk@245": "m_31_rocket", "82mm_m_8@315": "m_8_rocket", "125mm_9M14@140": "9m14m_rocket_deployed", "250kg_tt@135": "tt_250_rocket", "164mm_robot_52@220": "ss11_rocket_deployed", "125mm_hj_73@140": "aft07c_rocket"}[key];
  const own = !!model;
  model ||= TYPE_ART[att.bullets[key].bt] ?? 'tank_shell_' + FAM[s.family];
  // A missile's in-flight look: prefer the deployed-fins variant when the game has one.
  if (/_rocket$/.test(model) && where.has(model + '_deployed')) model += '_deployed';
  rounds[key] = { model, own, kind: s.type };
}
const models = [...new Set(Object.values(rounds).map(r => r.model))];
const missing = models.filter(n => !where.has(n));
console.log('rounds', Object.keys(rounds).length, 'models', models.length, 'found', models.length - missing.length, 'missing', missing.join(' '));
const packs = {}; for (const n of models) if (where.has(n)) (packs[where.get(n)] ??= []).push(n);
console.log(Object.entries(packs).map(([p, n]) => p + ' (' + n.length + ')').join('\n'));
fs.writeFileSync('plan.json', JSON.stringify({ rounds, packs }));
