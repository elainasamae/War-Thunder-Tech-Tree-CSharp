import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  boostedBomb,
  missileCategory,
  motorStages,
  weaponLocales,
  weaponNames,
  uniqueMissiles,
  groundMissileEntries,
  groundWeaponNames,
} from './missile-catalog.mjs';
const repo = 'gszabi99/War-Thunder-Datamine';
const path = 'aces.vromfs.bin_u/gamedata/weapons/rocketguns';
const localePath = 'lang.vromfs.bin_u/lang/units_weaponry.csv';
const groundPath = 'aces.vromfs.bin_u/gamedata/weapons/groundmodels_weapons';
const bombPath = 'aces.vromfs.bin_u/gamedata/weapons/bombguns';
const navalPath = 'aces.vromfs.bin_u/gamedata/weapons/navalmodels_weapons';
/**
 * The naval weapon files the ships and boats of the trees fire (lower case names): the folder also holds the
 * launchers of ships that only the game's AI has. Null without the vehicle snapshot of this commit.
 */
export async function treeShipWeapons(commit, data = 'Data') {
  const read = async (file) => JSON.parse(await fs.readFile(`${data}/${file}`, 'utf8'));
  const index = await read('datamine/vehicles/index.json').catch(() => null);
  if (index?.commit !== commit) return null;
  const entries = new Map(index.entries.map((entry) => [entry.id, entry])), files = new Set();
  for (const file of (await fs.readdir(data)).filter((name) => /^[a-z]+-(?:ship|boat)\.json$/.test(name)))
    for (const { unit_id } of (await read(file)).vehicles) {
      const entry = entries.get(unit_id);
      if (!entry) continue;
      for (const [, name] of (await fs.readFile(data + entry.detailUrl, 'utf8')).matchAll(/navalmodels_weapons\/([\w.-]+)\.blk"/gi)) files.add(`${name.toLowerCase()}.blkx`);
    }
  return files;
}
async function request(url, text = false) {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'WarThunderTechTree' } });
      if (!r.ok) throw Error(`${r.status}: ${url}`);
      return text ? await r.text() : await r.json();
    } catch (error) {
      if (attempt >= 2) throw error;
    }
  }
}
export async function updateMissileBallistics() {
  const head = await request(
    `https://api.github.com/repos/${repo}/commits/${process.env.MISSILE_COMMIT || 'master'}`,
  );
  const sha = head.sha;
  if (process.env.MISSILE_CACHE) {
    const cachedSnapshot = JSON.parse(
      await fs.readFile(`${process.env.MISSILE_CACHE}/snapshot.json`, 'utf8'),
    );
    if (cachedSnapshot.commit !== sha) throw Error('缓存与选定游戏提交不一致，请重新获取数据');
  }
  if (process.env.SAM_CACHE) {
    const snapshot = JSON.parse(
      await fs.readFile(`${process.env.SAM_CACHE}/snapshot.json`, 'utf8'),
    );
    if (snapshot.commit !== sha) throw Error('地对空缓存与选定提交不一致');
  }
  const raw = `https://raw.githubusercontent.com/${repo}/${sha}/`;
  // The nightly job has the weapon files of this commit already (update-datamine-ammunition.mjs).
  const document = async (file) => {
    const key = createHash('sha256').update(file).digest('hex').slice(0, 24);
    try {
      return JSON.parse(await fs.readFile(`Data/datamine/ammunition/${sha}/${key}.json`, 'utf8'));
    } catch {
      return request(raw + file);
    }
  };
  // Folders are listed through their git tree: the contents API stops at 1000 entries, which
  // groundmodels_weapons passed in 2.60.0.31.
  const folder = async (dir) => {
    const parent = dir.slice(0, dir.lastIndexOf('/')),
      name = dir.split('/').at(-1);
    const siblings = await request(`https://api.github.com/repos/${repo}/contents/${parent}?ref=${sha}`);
    const entry = Array.isArray(siblings) && siblings.find((f) => f.name === name && f.type === 'dir');
    if (!entry) throw Error(`找不到目录: ${dir}`);
    const tree = await request(`https://api.github.com/repos/${repo}/git/trees/${entry.sha}`);
    if (tree.truncated || !Array.isArray(tree.tree)) throw Error(`目录列表被截断: ${dir}`);
    return tree.tree.filter((f) => f.type === 'blob').map((f) => ({ name: f.path }));
  };
  const shipWeapons = await treeShipWeapons(sha);
  const [files, groundFiles, bombFiles, navalFiles, localeText, version] = await Promise.all([
    folder(path),
    folder(groundPath),
    folder(bombPath),
    shipWeapons ? folder(navalPath).then((all) => all.filter((f) => shipWeapons.has(f.name))) : [],
    request(raw + localePath, true),
    request(raw + 'version', true),
  ]);
  const locales = weaponLocales(localeText);
  const missiles = [],
    skipped = [];
  let cursor = 0;
  const airFiles = [...files.map((f) => ({ ...f, dir: path })), ...bombFiles.map((f) => ({ ...f, dir: bombPath }))];
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (cursor < airFiles.length) {
        const f = airFiles[cursor++];
        if (!f.name.endsWith('.blkx')) continue;
        // A pinned snapshot cache is optional for repeatable local audits.
        const cached = process.env.MISSILE_CACHE && f.dir === path ? `${process.env.MISSILE_CACHE}/${f.name}` : null;
        const data = cached
          ? JSON.parse(await fs.readFile(cached, 'utf8'))
          : await document(`${f.dir}/${f.name}`);
        const r = data.rocket,
          category = f.dir === path || boostedBomb(r) ? missileCategory(f.name, r) : null;
        if (!category) continue;
        try {
          if (![r.mass, r.caliber, r.timeLife].every((n) => Number.isFinite(n) && n > 0))
            throw Error('缺少有效质量、口径或存活时间');
          const normalized = motorStages(r);
          // Bombs carry no bullet name: the variant without the player camera is the same store.
          const id = r.bulletName ?? f.name.replace('.blkx', '').replace(f.dir === bombPath ? /_wo_mitl$/ : /$^/, '');
          const names = weaponNames(locales, f.name, id);
          if (f.dir === bombPath && !names.nameSource) continue; // not in the game yet
          missiles.push({
            category,
            id,
            ...names,
            file: f.name,
            source: `https://github.com/${repo}/blob/${sha}/${f.dir}/${f.name}`,
            ...(normalized.propulsionApproximation
              ? { propulsionApproximation: normalized.propulsionApproximation }
              : {}),
            rocket: {
              ...r,
              ...(normalized.motorStages ? { motorStages: normalized.motorStages } : {}),
            },
          });
        } catch (error) {
          skipped.push({ file: f.name, category, reason: error.message });
        }
      }
    }),
  );
  cursor = 0;
  const surfaceFiles = [...groundFiles.map((f) => ({ ...f, dir: groundPath })), ...navalFiles.map((f) => ({ ...f, dir: navalPath }))];
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (cursor < surfaceFiles.length) {
        const f = surfaceFiles[cursor++];
        if (!f.name.endsWith('.blkx')) continue;
        const data = process.env.SAM_CACHE && f.dir === groundPath
          ? JSON.parse(await fs.readFile(`${process.env.SAM_CACHE}/${f.name}`, 'utf8'))
          : await document(`${f.dir}/${f.name}`);
        for (const entry of groundMissileEntries(data)) {
          const r = entry.rocket;
          const id = entry.bulletName ?? f.name.replace('.blkx', '');
          try {
            if (![r.mass, r.caliber, r.timeLife].every((n) => Number.isFinite(n) && n > 0))
              throw Error('缺少有效质量、口径或存活时间');
            const normalized = motorStages(r);
            missiles.push({
              category: 'surface-to-air',
              id: `sam_${id}`,
              ...groundWeaponNames(locales, f.name, id),
              file: f.name,
              variant: entry.variant,
              source: `https://github.com/${repo}/blob/${sha}/${f.dir}/${f.name}`,
              ...(normalized.propulsionApproximation
                ? { propulsionApproximation: normalized.propulsionApproximation }
                : {}),
              rocket: {
                ...r,
                ...(normalized.motorStages ? { motorStages: normalized.motorStages } : {}),
              },
            });
          } catch (error) {
            skipped.push({
              file: f.name,
              variant: entry.variant,
              category: 'surface-to-air',
              reason: error.message,
            });
          }
        }
      }
    }),
  );
  const unique = uniqueMissiles(missiles);
  const outputs = [];
  for (const category of ['air-to-air', 'air-to-ground', 'surface-to-air']) {
    const selected = unique.filter((m) => m.category === category);
    const excluded = skipped
      .filter((m) => m.category === category)
      .sort((a, b) => a.file.localeCompare(b.file));
    const output = `Data/${category}-ballistics.json`;
    const document = {
      repository: `https://github.com/${repo}`,
      commit: sha,
      version: version.trim(),
      sourceDate: head.commit.committer.date,
      fetchedAt: new Date().toISOString(),
      localeSource: `https://github.com/${repo}/blob/${sha}/${localePath}`,
      missiles: selected,
      skipped: excluded,
    };
    outputs.push([output, document]);
  }
  // Fetch and validate all categories before replacing any snapshot.
  for (const [output, document] of outputs)
    await fs.writeFile(`${output}.tmp`, JSON.stringify(document));
  for (const [output, document] of outputs) {
    await fs.rename(`${output}.tmp`, output);
    console.log(
      JSON.stringify({
        category: document.missiles[0]?.category,
        count: document.missiles.length,
        chinese: document.missiles.filter((m) => m.nameZh).length,
        skipped: document.skipped,
        commit: sha,
        version: version.trim(),
      }),
    );
  }
}
