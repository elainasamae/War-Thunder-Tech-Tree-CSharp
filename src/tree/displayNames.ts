// Names for the identifiers and English codes in the detail data, so that every page shows its own language: scan
// patterns ("twsWide"), rounds that only have a game type ("ap_i_t"), guidance values ("Laser + IOG") and
// modifications without a name ("gau_22_new_gun"). All in Chinese, which uiText translates.

/** "radarSearchManualMedium2" → "手动搜索 · 中扫描 · 2 行"; `type` is the shape of the pattern. */
export function scanPatternLabel(id: string, type = ''): string {
  const name = id.replace(/^radar(?=[A-Z])|Radar$/g, ''), has = (word: string) => new RegExp(word, 'i').test(name);
  const base = has('^bvrLock|^GTMBvrLock') ? '超视距锁定' : has('lock') ? '锁定' : has('^track') ? '跟踪' : has('^ranging') ? '测距' : has('^tws') ? '边扫边跟（TWS）'
    : has('^superScan') ? '超级扫描' : has('^microSearch') ? '微扫描' : has('^cas') ? '近距支援' : has('manual') ? '手动搜索' : has('auto') ? '自动搜索' : '搜索';
  const parts = [base];
  for (const [word, text] of [['narrow', '窄扫描'], ['medium', '中扫描'], ['wide', '宽扫描'], ['full', '全宽扫描'], ['highAlt', '高空'], ['lowAlt', '低空'], ['side', '侧向'], ['centered', '居中'], ['maxBars', '最多行数'], ['midBars', '中等行数'], ['minBars', '最少行数']]) if (has(word)) parts.push(text);
  const bars = /(?:(\d)Bars?|(?:Medium|Narrow|Wide)(\d))$/i.exec(name), angle = /^(?:search|cas)(\d{2,3})$/i.exec(name);
  if (bars) parts.push(`${bars[1] ?? bars[2]} 行`);
  if (angle) parts.push(`${angle[1]}°`);
  if (type === 'pyramide') parts.push('逐行扫描');
  if (type === 'cone') parts.push('圆锥扫描');
  return parts.join(' · ');
}

// Rounds of belts the game has no name for: their type, as the game names it.
export const roundTypes: Readonly<Record<string, string>> = {
  ap_t: '穿甲曳光弹', he_frag_t: '高爆破片曳光弹', he_frag_i_t: '高爆破片燃烧曳光弹', he_frag: '高爆破片弹', he_frag_i: '高爆破片燃烧弹', ap_ball: '穿甲弹', he_i_ball: '指示瞬间燃烧弹',
  he_i: '高爆燃烧弹', ap_i_t: '穿甲燃烧曳光弹', t_ball: '曳光弹', ap_i_ball: '穿甲燃烧弹', ap_i_t_ball: '穿甲燃烧曳光弹', i_t_ball: '燃烧曳光弹', frag_i_t: '破片燃烧曳光弹', he_ball: '试射燃烧弹',
  he_i_t: '高爆燃烧曳光弹', he_tf: '榴弹 (时间引信)', ap_t_ball: '穿甲曳光弹', ap_i: '穿甲燃烧弹', apcr_t: '高速穿甲曳光弹', he_vt: '榴弹 (近炸引信)', apcr_i_ball_bs41: '穿甲燃烧弹 (金属陶瓷核心)',
  apds_autocannon: '脱壳穿甲弹', he_frag_tank: '杀伤榴弹', frag_i: '破片燃烧弹', i_ball: '燃烧弹', atgm_tank: '反坦克导弹', i_t: '燃烧曳光弹', apcr: '高速穿甲弹', sapi: '半穿甲燃烧弹', aphe: '穿甲榴弹', ap: '穿甲弹',
  sap_hei: '半穿甲燃烧榴弹', sap_hei_t: '半穿甲燃烧曳光榴弹', he_frag_t_ball: '高爆破片曳光弹', he_frag_ball: '高爆破片弹', ball: '通用弹', t_shell: '曳光弹', smoke_tank: '烟雾弹',
};
/** Gives the rounds of a detail record that are named by their type the name of that type. */
export function nameRounds<T>(value: T): T {
  if (Array.isArray(value)) for (const entry of value) nameRounds(entry);
  else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.name === 'string' && Object.hasOwn(roundTypes, record.name)) record.name = record.name_zh = roundTypes[record.name];
    for (const key in record) if (typeof record[key] === 'object') nameRounds(record[key]);
  }
  return value;
}

const guidance: Readonly<Record<string, string>> = {
  IR: '红外制导', Laser: '激光制导', TV: '电视制导', GNSS: '卫星导航', PRH: '被动雷达制导（PRH）', SARH: '半主动雷达制导（SARH）', ARH: '主动雷达制导（ARH）',
  'Semi-Automatic (SACLOS)': '半自动视线指令制导', 'Manual (MCLOS)': '手动视线指令制导', 'Semi-Automatic': '半自动视线指令制导', Manual: '手动视线指令制导',
};
const aspects: Readonly<Record<string, string>> = { 'All-aspects': '全向', 'All-aspect': '全向', 'Rear-aspect': '尾向', 'Front-aspect': '迎头' };
const seekers: Readonly<Record<string, string>> = { IR: '红外', Laser: '激光', TV: '电视' };
/** Values of a weapon's parameters: "All-aspects", "Laser", "Laser + IOG + GNSS". Abbreviations of the game stay. */
export function parameterValue(value: string): string {
  if (Object.hasOwn(aspects, value)) return aspects[value];
  if (Object.hasOwn(guidance, value)) return guidance[value];
  return /^[A-Za-z]+(?:\s*\+\s*[A-Za-z]+)+$/.test(value) ? value.split(/\s*\+\s*/).map((part) => seekers[part] ?? part).join(' + ') : value;
}

type Modification = { name?: unknown; ammunition?: unknown };
/** The caliber of the gun a modification belongs to: "25 毫米 GAU-22/A 机炮" → "25". */
const caliberOf = (mod: Modification) => {
  const gun = Array.isArray(mod.ammunition) ? (mod.ammunition[0] as { weapon?: unknown } | undefined)?.weapon : undefined;
  return typeof gun === 'string' ? /^([\d.]+) (?:毫米|mm)/.exec(gun)?.[1] : undefined;
};
/**
 * English names the game builds from a pattern, for a modification that has only its identifier in the data:
 * "gau_22_new_gun" → "New 25 mm cannons". Shells: "105mm_usa_HEAT_FS_ammo_pack" → "105 mm HEAT-FS".
 */
export function modificationName(mod: Modification): string {
  const name = typeof mod.name === 'string' ? mod.name : '';
  const gun = /_(turret_)?(new_gun|belt_pack)$/i.exec(name), caliber = caliberOf(mod);
  if (gun && caliber) {
    const cannon = Number(caliber) >= 20, turret = !!gun[1];
    if (gun[2] === 'belt_pack') return turret ? `Turret ${caliber} mm belts` : `Offensive ${caliber} mm belts`;
    return `New ${caliber} mm ${cannon ? 'cannons' : 'MGs'}${turret ? ' (turret)' : ''}`;
  }
  const shell = /^(\d+)mm_.*?_?(APCBC|APDS_FS|APDS|HEAT_FS|HESH|SAPHEI|SAP|ATGM|AHEAD|HE_AB|HE_DF|HEI|HE|AP|AA|AAVT|special_common)(?:_|$)/i.exec(name);
  if (shell && /_ammo_pack$/i.test(name)) return `${shell[1]} mm ${/radio_fu[sz]e/i.test(name) ? 'HE-VT' : shell[2].toLowerCase() === 'special_common' ? 'SAP' : shell[2].toUpperCase().replace('_', '-')}`;
  if (/_tow_2a?_ammo_pack$/i.test(name)) return /2a_/i.test(name) ? 'TOW-2A' : 'TOW-2B';
  return name;
}

/** Simplified Chinese for the English names of modifications the game builds from a pattern. */
export const chineseModification = (name: string) => name
  .replace(/^Offensive ([\d.,]+) mm belts$/, '$1 毫米进攻弹链')
  .replace(/^Turret ([\d.,]+) mm belts$/, '$1 毫米炮塔弹链')
  .replace(/^New ([\d.,]+) mm cannons( \(turret\))?$/, (_, caliber: string, turret?: string) => `新 ${caliber} 毫米${turret ? '炮塔' : ''}机炮`)
  .replace(/^New ([\d.,]+) mm MGs( \(turret\))?$/, (_, caliber: string, turret?: string) => `新 ${caliber} 毫米${turret ? '炮塔' : ''}机枪`)
  .replace(/^(.+?)[. ]*gun pod$/, '$1 机炮吊舱')
  .replace(/^([\d.]+) (mm|cm|inch) (?:Type (\d+) )?(shrapnel|SAP|HE-TF|HE-VT|HE|APHE|AP|APDS-FS|APDS|HEAT-FS|HESH|SAPHEI|HEI|ATGM|AHEAD|HE-AB|HE-DF)$/i, (_, caliber: string, unit: string, type: string | undefined, kind: string) =>
    `${caliber} ${({ mm: '毫米', cm: '厘米', inch: '英寸' } as Record<string, string>)[unit.toLowerCase()]} ${type ? `${[...type].map((digit) => '零一二三四五六七八九'[Number(digit)]).join('')}式` : ''}${shells[kind.toUpperCase()]}`)
  .replace(/^Degaussing Coils$/, '消磁线圈')
  .replace(/^(\d+) octane fuel( usage)?$/, (_, grade: string, usage?: string) => (usage ? `使用 ${grade} 号汽油` : `${grade} 号汽油`));
const shells: Readonly<Record<string, string>> = {
  SHRAPNEL: '榴霰弹', SAP: '半穿甲弹', 'HE-TF': '定时引信榴弹', 'HE-VT': '近炸引信榴弹', HE: '高爆弹', APHE: '穿甲榴弹', AP: '穿甲弹', 'APDS-FS': '尾翼稳定脱壳穿甲弹', APDS: '脱壳穿甲弹', 'HEAT-FS': '尾翼稳定破甲弹',
  HESH: '碎甲弹', SAPHEI: '半穿甲燃烧榴弹', HEI: '高爆燃烧弹', ATGM: '反坦克导弹', AHEAD: '可编程空爆弹', 'HE-AB': '空爆榴弹', 'HE-DF': '防空榴弹',
};

const explosives: Readonly<Record<string, string>> = {
  'Comp. H6': 'H6 炸药', 'Composition B': 'B 炸药', 'Comp.B, mod.': 'B 炸药（改）', 'Comp. A': 'A 炸药', 'Exp. D': 'D 炸药', 'Explosive D': 'D 炸药', DD: 'DD 炸药', 'RDX/TNT': '黑梯', RDX: '黑索今', 'RDX/PWX': '黑索金/PWX',
  HMX: '奥克托今', Oktogel: '奥克托今', 'explosiveType/octogel': '奥克托今', Octol: '奥梯', 'Octol/TNT': '奥梯/TNT', Cyclotol: '塞克洛托', Tetryl: '特屈儿', PETN: '太安', Pentolite: '喷托莱特', Tritonal: '特里托纳尔', 'Trialen 105': '特里亚伦 105',
  Amatol: '阿马托', 'Amatol 80/20': '阿马托 80/20', 'Amatol and TNT': '阿马托 加 TNT', Torpex: '托佩克斯', Hexal: '海萨尔', Minol: '米诺尔', Shellite: '施立德', Lyddite: '立德炸药', Melinite: '麦宁炸药', 'Melinite 80/20': '麦宁炸药 80/20',
  Shimose: '下濑火药', 'Type 88': '八八式爆药', 'Type 91': '九一式爆药', 'Type 97': '九七式爆药', 'Picric acid': '苦味酸', 'Picric acid/TNT 34/66': '苦味酸/TNT 34/66', 'Napalm-B': '凝固汽油-B', Napalm: '凝固汽油', 'Smoke composition': '发烟剂',
};
/** The explosive among a round's characteristics: the Chinese pages show Chinese names; codes and names like Torpex are the same in the others. */
export function characteristicValue(label: string, value: string, language: string): string {
  if (label !== 'Explosive Type' && label !== '炸药类型') return value;
  if (language.startsWith('zh')) return explosives[value] ?? value.replace(' and ', ' 和 ');
  const name = value.replace(/^explosiveType\/o/, 'O');
  return language === 'en' ? name : name.replace(' and ', ' + ');
}

const kinds: readonly [string, string][] = [['air-to-air missiles?', '空空导弹'], ['air-to-ground missiles?', '空地导弹'], ['anti-radiation missiles?', '反辐射导弹'], ['anti-ship missiles?', '反舰导弹'], ['penetrating warhead missiles?', '侵彻弹头导弹'],
  ['cluster missiles?', '集束弹头导弹'], ['guided cluster bombs?', '制导集束炸弹'], ['cluster bombs?', '集束炸弹'], ['guided bombs?', '制导炸弹'], ['incendiary bombs?', '燃烧弹'], ['bombs?', '炸弹'], ['missiles?', '导弹'], ['rockets?', '火箭弹'],
  ['targeting pods?', '瞄准吊舱'], ['gun pods?', '机炮吊舱'], ['machine guns?', '机枪'], ['cannons?', '机炮'], ['shells?', '炮弹']];
/** A weapon the data has only in English, for the Chinese pages: "4 × GB6A cluster missile" → "4 × GB6A 集束弹头导弹". */
export function chineseWeapon(name: string): string {
  if (name.includes(' + ')) return name.split(' + ').map(chineseWeapon).join(' + ');
  if (/\p{Script=Han}/u.test(name)) return name;
  const kind = kinds.find(([words]) => new RegExp(` ${words}$`, 'i').test(name));
  const text = kind ? name.replace(new RegExp(` ${kind[0]}$`, 'i'), ` ${kind[1]}`) : name;
  return text.replace(/(^|× )([\d.,/]+) mm /, '$1$2 毫米 ').replace(/(^|× )([\d.,]+) kg /, '$1$2 千克 ');
}
