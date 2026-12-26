import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { weaponLocales } from './missile-catalog.mjs';

export function createLoadoutTranslator(csv) {
  const normalize = (name) =>
    name.normalize('NFKC').replace(/[Сс]/g, 'C').replace(/\s+/g, ' ').trim().toLowerCase();
  const dictionary = new Map();
  for (const { en, zh } of weaponLocales(csv).values()) {
    if (!en || !zh) continue;
    // An untranslated game locale is not permission to invent a Chinese name.
    if (!/[\u3400-\u9fff]/u.test(zh)) continue;
    const localized = zh
      .replace(/air-to-air missiles?/gi, '空对空导弹')
      .replace(/air-to-(?:ground|surface) missiles?/gi, '空对地导弹')
      .replace(/Drop tank/gi, '可抛副油箱')
      .replace(/gal\./gi, '加仑')
      .replace(/\bliters?\b/gi, '升');
    dictionary.set(normalize(en), localized);
  }
  const aliases = {
    'AR rockets': 'AR 火箭弹',
    Countermeasures: '干扰弹',
    'Countermeasures (BOL)': 'BOL 干扰弹',
    'Large caliber countermeasures': '大口径干扰弹',
    'Large caliber chaff countermeasures': '大口径箔条干扰弹',
    'Conformal fuel tank': '保形油箱',
    'SEPR 844 liquid-propellant rocket booster': 'SEPR 844 液体燃料火箭助推器',
    'Fuel tank for SEPR 844': 'SEPR 844 燃料箱',
    // The game has no Chinese name for this variant (the others are 黛利拉 (红外) 巡航导弹 etc.).
    'Delilah (ARM) missiles': '黛利拉 (反辐射) 巡航导弹',
    'Exocet AM39 Block 2 anti-ship missile': '飞鱼 AM39 Block 2 反舰导弹',
    'RB 15F anti-ship missile': 'RB 15F 反舰导弹',
    'Kh-58UShKE anti-radiation missile': 'Kh-58UShKE 反辐射导弹',
    'Kh-35UE anti-ship missile': 'Kh-35UE 反舰导弹',
    // The game now calls these "Type 130-1 rockets" in English (its Chinese name is still 130-2 型火箭弹);
    // the wiki's loadout tables keep the old name.
    'Type 130-2 rockets': '130-2 型火箭弹',
  };
  // The game's own name wins as soon as it has one.
  for (const [en, zh] of Object.entries(aliases)) if (!dictionary.has(normalize(en))) dictionary.set(normalize(en), zh);
  // Bare calibre/weight short names are not equipment components ("1500 kg" can
  // be the short name of a Japanese bomb). Do not translate a weight as that bomb.
  const phrases = [...dictionary.keys()]
    .filter(
      (key) =>
        /missile|rocket|bomb|torpedo|cannon|machine gun|countermeasure|fuel tank|drop tank|booster|targeting pod/.test(
          key,
        ) || /^gbu-[\w/-]+$/.test(key),
    )
    .sort((a, b) => b.length - a.length);

  // Wiki pages sometimes concatenate several equipment labels without a separator.
  // Consume complete locale phrases, including each component's own quantity.
  function official(name) {
    let rest = normalize(name);
    const quantity = rest.match(/^(\d+) ×\s*/);
    const exact = dictionary.get(quantity ? rest.slice(quantity[0].length) : rest);
    if (exact) return `${quantity ? `${quantity[1]} × ` : ''}${exact}`;
    const parts = [];
    while (rest) {
      const quantity = rest.match(/^(\d+) ×\s*/);
      if (quantity) rest = rest.slice(quantity[0].length);
      const key = phrases.find((key) => rest.startsWith(key));
      if (!key) return null;
      parts.push(`${quantity ? `${quantity[1]} × ` : ''}${dictionary.get(key)}`);
      rest = rest.slice(key.length).trim();
      // New game-derived grids use explicit separators; old Wiki labels concatenate.
      if (rest.startsWith('+')) {
        rest = rest.slice(1).trim();
        if (!rest) return null;
      }
    }
    return parts.join(' + ');
  }

  function exceptional(name) {
    // Older Wiki bomb descriptions omit the word "guided" used by the game locale.
    if (/\b(?:KAB|UPAB)-|FAB-\d+.*UMPK/i.test(name)) {
      return name.replace(/\bkg\b/g, '千克').replace(/\b(?:guided )?bomb\b/g, '制导炸弹');
    }
    // 2.60.0.35: the Mistel composite aircraft (fighter on an explosive-laden unmanned Ju 88); the game's
    // Chinese locale leaves it in English.
    if (/^aircraft-bomb mistel$/i.test(name)) return '“槲寄生”子母机（无人驾驶炸弹机）';
    const translated = official(name);
    if (translated) return translated;
    // Newer weapon locales may leave only these generic category words in English.
    if (name === 'Flz Lwf 63/90 air-to-air missiles') return 'Flz Lwf 63/90 空对空导弹';
    if (/Combined Effects Munition|cluster bomb|targeting pod/i.test(name))
      return name.replace(/\bkg\b/g, '千克').replace(/Combined Effects Munition/gi, '集束炸弹')
        .replace(/cluster bomb/gi, '集束炸弹').replace(/targeting pod/gi, '瞄准吊舱');
    const n = name.toLowerCase();
    if (/^spike x[24] without wire$/.test(n))
      return `${n.includes('x2') ? 2 : 4} × 长钉反坦克导弹（无线制导）`;
    if (n === 'b8m s8ko') return 'B-8M 吊舱 / S-8KO 火箭弹';
    if (n === 'b13l s13of') return 'B-13L 吊舱 / S-13OF 火箭弹';
    if (n.startsWith('mbd3 u2t '))
      return `MBD3-U2T 挂架 / 2 × ${n.slice(9).replace(/ x2$/, '').toUpperCase()} 炸弹`;
    if (n.startsWith('uk rp 3 pylon '))
      return `RP-3 火箭弹（${n.includes('60lb') ? '60' : '25'} 磅，Mk 12 挂架）`;
    if (n === 'fr lm 3787 exocet rafale') return 'LM 3787 挂架 / 飞鱼反舰导弹';
    if (/^fz231 x12/.test(n)) return `FZ231 挂载组件（×12${n.includes('275lgr') ? '，275LGR' : ''}）`;
    if (n === 'ch hf20 type90 ap') return 'HF20 / 90 式挂载组件（AP）';
    if (n === 'swd arak m57b') return 'M/57B 火箭弹挂载组件';
    if (/^matra (?:lr f[14]|116)$/.test(n)) return `马特拉 ${n.slice(6).toUpperCase()} 火箭弹吊舱`;
    const side = /left/.test(n) ? '左翼 ' : /right/.test(n) ? '右翼 ' : '';
    const count = n.match(/\bx\s*(\d+)\b/)?.[1];
    const rack = n.startsWith('ter ') ? 'TER 三联挂架' : n.startsWith('mer ') ? 'MER 多联挂架' : '';
    const suffix = rack ? `（${rack}）` : '';
    if (/ffar mighty mouse|zuni wafar/.test(n)) {
      const launcher = n.match(/lau (\d+[a-z]?)/)?.[1].toUpperCase();
      const rocket = n.includes('ffar') ? 'FFAR“巨鼠”' : '祖尼 Mk32';
      return `${side}${count ? `${count} × ` : ''}LAU-${launcher} ${rocket}火箭弹吊舱${suffix}`;
    }
    if (n.includes('launcher agm 45b')) {
      const launcher = n.includes('lau118') ? 'LAU-118' : 'LAU-34';
      return `${launcher} 挂架 / AGM-45B-${n.endsWith('10') ? '10' : '9'}“百舌鸟”反辐射导弹`;
    }
    if (n.startsWith('lau 88a agm 65d')) return 'LAU-88A 挂架 / 3 × AGM-65D“小牛”空对地导弹';
    if (/^(?:ter|mer|clb 4|fr auf2|at 730) /.test(n)) {
      const pounds = n.match(/(\d+)lb/)?.[1];
      const kg = n.match(/(\d+)kg/)?.[1];
      let model = n
        .match(/\b(mk ?\d+|m117|m82|blu 27|type 21)/)?.[1]
        .toUpperCase()
        .replace(/^M82$/, 'Mk 82');
      // Preserve variants and rack markings; do not infer unavailable weapon parameters.
      if (!model) return null;
      model = model
        .replace(/^MK\s*/, 'Mk ')
        .replace('TYPE 21', '21 型')
        .replace('BLU 27', 'BLU-27');
      const variant = n.match(/\bmod(\d+)\b/)?.[1];
      if (variant) model += ` Mod.${variant}`;
      const drag = n.includes('snakeye') ? '“蛇眼”减速' : '';
      const incendiary = /mk ?77|blu 27/.test(n);
      const marking = n.startsWith('clb 4')
        ? 'CLB 4 挂架'
        : n.startsWith('fr auf2')
          ? 'AUF2 挂架'
          : n.startsWith('at 730')
            ? 'AT 730 挂架'
            : '';
      return `${side}${count ? `${count} × ` : ''}${pounds ? `${pounds} 磅 ` : kg ? `${kg} 千克 ` : ''}${model} ${drag}${incendiary ? '燃烧弹' : '炸弹'}${suffix || (marking ? `（${marking}${/ x4 200$/.test(n) ? '，200' : ''}）` : '')}`;
    }
    return null;
  }

  // Names made up of the game's names only, without the hand-written rules above.
  exceptional.game = official;
  return exceptional;
}

// Exact repairs for old generator output, using the project's existing reviewed
// Data/loadout-names-zh.json translations. These are not newly invented game names.
const reviewedRepairs = new Map([
  ['LMUR "Izdeliye 305" missiles', ['LMUR "Izdeliye 305" missiles 导弹', 'LMUR“产品 305”空对地导弹']],
  ['2 × LMUR "Izdeliye 305" missiles', ['2 × LMUR "Izdeliye 305" missiles 导弹', '2 × LMUR“产品 305”空对地导弹']],
]);

const hasChinese = (value) => typeof value === 'string' && /[\u3400-\u9fff]/u.test(value);

// The game's present name comes first; a reviewed translation stays where the game has none.
// Game-derived grids also carry authoritative name_zh;
// publish those in the dictionary because loadDetail looks up the complete English label.
export function generateLoadoutNames(data, csv, previous = {}) {
  const official = createLoadoutTranslator(csv);
  const embedded = new Map();
  const names = new Set();
  for (const vehicle of Object.values(data.vehicles)) {
    for (const weapon of vehicle.weapons || []) {
      if (typeof weapon.name !== 'string' || !weapon.name.trim())
        throw new Error('Loadout weapon has no name');
      names.add(weapon.name);
      if (!hasChinese(weapon.name_zh)) continue;
      if (!embedded.has(weapon.name)) embedded.set(weapon.name, new Set());
      embedded.get(weapon.name).add(weapon.name_zh);
    }
  }
  const counts = { previous: 0, restored: 0, embedded: 0, game: 0, untranslated: 0 };
  const untranslated = [], conflictingEmbedded = [];
  const translations = Object.fromEntries([...names].sort().map((name) => {
    const present = official.game(name);
    if (hasChinese(present)) {
      counts.game++;
      return [name, present];
    }
    if (hasChinese(previous[name])) {
      const repair = reviewedRepairs.get(name);
      if (repair && previous[name] === repair[0]) {
        counts.restored++;
        return [name, repair[1]];
      }
      counts.previous++;
      return [name, previous[name]];
    }
    const candidates = embedded.get(name);
    if (candidates?.size === 1) {
      counts.embedded++;
      return [name, [...candidates][0]];
    }
    if (candidates?.size > 1) conflictingEmbedded.push(name);
    const translated = official(name);
    if (hasChinese(translated)) {
      counts.game++;
      return [name, translated];
    }
    counts.untranslated++;
    untranslated.push(name);
    return [name, name];
  }));
  return { names: translations, counts, untranslated, conflictingEmbedded };
}

export async function main({
  csvFile = process.argv[2],
  dataDir = process.env.DATA_DIR || 'Data',
  commit = process.env.DATAMINE_COMMIT || '277035c4005078f5d142ec6717e416bbb2300fd4',
} = {}) {
  const source = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit}/lang.vromfs.bin_u/lang/units_weaponry.csv`;
  let csv;
  if (csvFile) csv = await fs.readFile(csvFile, 'utf8');
  else {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`Weapon locale download failed: ${response.status}`);
    csv = await response.text();
  }
  const data = JSON.parse(await fs.readFile(path.join(dataDir, 'aircraft-loadouts.json'), 'utf8'));
  const output = path.join(dataDir, 'loadout-names-zh.json');
  const previous = await fs.readFile(output, 'utf8')
    .then((text) => JSON.parse(text).names ?? {})
    .catch((error) => { if (error.code === 'ENOENT') return {}; throw error; });
  const result = generateLoadoutNames(data, csv, previous);
  await fs.writeFile(output, JSON.stringify({ commit, source, names: result.names }, null, 2) + '\n');
  console.log(`Loadout labels: ${JSON.stringify(result.counts)}`);
  if (result.untranslated.length)
    console.warn(`No Chinese name available; kept original: ${result.untranslated.join('; ')}`);
  if (result.conflictingEmbedded.length)
    console.warn(`Conflicting embedded translations: ${result.conflictingEmbedded.join('; ')}`);
  return result;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]))
  main().catch((error) => { console.error(error); process.exitCode = 1; });
