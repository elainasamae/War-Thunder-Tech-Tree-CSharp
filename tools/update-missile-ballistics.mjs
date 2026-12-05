import fs from 'node:fs/promises';
import {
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
  const [files, groundFiles, localeText, version] = await Promise.all([
    folder(path),
    folder(groundPath),
    request(raw + localePath, true),
    request(raw + 'version', true),
  ]);
  const locales = weaponLocales(localeText);
  const missiles = [],
    skipped = [];
  let cursor = 0;
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (cursor < files.length) {
        const f = files[cursor++];
        if (!f.name.endsWith('.blkx')) continue;
        // A pinned snapshot cache is optional for repeatable local audits.
        const cached = process.env.MISSILE_CACHE ? `${process.env.MISSILE_CACHE}/${f.name}` : null;
        const data = cached
          ? JSON.parse(await fs.readFile(cached, 'utf8'))
          : await request(`${raw}${path}/${f.name}`);
        const r = data.rocket,
          category = missileCategory(f.name, r);
        if (!category) continue;
        try {
          if (![r.mass, r.caliber, r.timeLife].every((n) => Number.isFinite(n) && n > 0))
            throw Error('缺少有效质量、口径或存活时间');
          const normalized = motorStages(r);
          const id = r.bulletName ?? f.name.replace('.blkx', '');
          missiles.push({
            category,
            id,
            ...weaponNames(locales, f.name, id),
            file: f.name,
            source: `https://github.com/${repo}/blob/${sha}/${path}/${f.name}`,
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
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (cursor < groundFiles.length) {
        const f = groundFiles[cursor++];
        if (!f.name.endsWith('.blkx')) continue;
        const data = process.env.SAM_CACHE
          ? JSON.parse(await fs.readFile(`${process.env.SAM_CACHE}/${f.name}`, 'utf8'))
          : await request(`${raw}${groundPath}/${f.name}`);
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
              source: `https://github.com/${repo}/blob/${sha}/${groundPath}/${f.name}`,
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
