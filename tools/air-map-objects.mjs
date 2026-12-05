import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const list = v => v == null ? [] : Array.isArray(v) ? v : [v];
const prefix = 'gamedata/missions/cta/planes/';
const isField = c => /^dynaf[_\d]/i.test(c);
const units = { tankModels: 'armor', wheeled_vehicles: 'vehicle', tracked_vehicles: 'armor', air_defence: 'aaa', artillery: 'gun', radars: 'radar', infantry: 'infantry' };

// The _2 localization key is the game's unit category, independent of mission instance names.
export function groundTargetKinds([header, ...rows]) {
  const column = header.indexOf('<English>');
  if (column < 0) throw Error('Missing game unit category column');
  const kinds = new Map(Object.entries({
    'light pillbox': 'lightPillbox', pillbox: 'pillbox', 'heavy pillbox': 'heavyPillbox',
    howitzer: 'howitzer', artillery: 'gun', 'coastal artillery': 'gun', 'long range artillery': 'gun',
    'anti-tank gun': 'antiTankGun', spaa: 'spaa', sam: 'sam', aaa: 'aaa', radar: 'radar',
  }));
  const byModel = {};
  for (const row of rows) {
    const model = /^(?:(?:structures|air_defence|tracked_vehicles|wheeled_vehicles)\/)?([\w-]+)_2$/i.exec(row[0]);
    const kind = kinds.get(row[column]?.trim().replace(/\s+/g,' ').toLowerCase());
    if (model && kind) byModel[model[1].toLowerCase()] = kind;
  }
  if (!Object.values(byModel).includes('howitzer') || !Object.values(byModel).includes('spaa'))
    throw Error('Missing ground target categories in game units');
  return byModel;
}

// Only placed objects in the mission and its location-specific parts have map coordinates.
// Shared unit-set templates contain prototypes that triggers later place on the battlefield.
export function missionObjects(file, targetKinds = {}) {
  const points = [];
  function runways(value) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (key !== 'addAirfield') { runways(child); continue; }
      for (const r of list(child)) {
        const a = file.areas?.[r.runwayStart]?.tm?.[3], b = file.areas?.[r.runwayEnd]?.tm?.[3];
        if (a && b && [a[0],a[2],b[0],b[2]].every(Number.isFinite))
          points.push(['field', [1,2].includes(r.army) ? r.army : 0, Math.round((a[0]+b[0])/2), Math.round((a[2]+b[2])/2),
            { line:[Math.round(a[0]),Math.round(a[2]),Math.round(b[0]),Math.round(b[2])], name:r.runwayStart }]);
      }
    }
  }
  runways(file.triggers);
  for (const [group, items] of Object.entries(file.units ?? {})) {
    for (const u of list(items)) {
      const c = u.unit_class ?? '', pos = u.tm?.[3];
      if (!Array.isArray(pos) || !Number.isFinite(pos[0]) || !Number.isFinite(pos[2]) || !c || /dummy|fake_|immortal/i.test(c)) continue;
      // dynTrench groups are scenery meshes. Targetable units have their own model and transform.
      let kind;
      if (group === 'objectGroups') kind = isField(c) ? 'field' : /^dynbase_/i.test(c) ? 'base' : null;
      else if (group === 'structures' || units[group]) {
        kind = targetKinds[c.toLowerCase()] ?? (group === 'structures'
          ? /bunker|pillbox|casemate/i.test(c) ? 'fort' : /artillery|cannon/i.test(c) ? 'gun' : null
          : /(?:^|_)(?:aaa|spaa|sam)(?:_|$)/i.test(u.name ?? '') ? 'aaa' : units[group]);
      }
      if (!kind) continue;
      const team = [1, 2].includes(u.props?.army) ? u.props.army : 0;
      const p = [kind, team, Math.round(pos[0]), Math.round(pos[2])];
      if (kind === 'field') p.push({model:c.toLowerCase(),tm:u.tm.flat(),name:u.name});
      points.push(p);
    }
  }
  const imports = list(file.imports?.import_record).filter(r => r.importUnits !== false && typeof r.file === 'string')
    .filter(r => r.file.toLowerCase().startsWith(prefix) && r.file.toLowerCase().endsWith('.blk'))
    .map(r => ({path:r.file.toLowerCase().slice(prefix.length) + 'x', range:r.rankRange}));
  return { points, imports, locName:file.mission_settings?.mission?.locName ?? '' };
}

export async function mapObjectFiles({ entries, levels, loadPart, loadRunway, locale, destination }) {
  const index = new Map(entries.map(e => [e.path.toLowerCase(), e]));
  const roots = new Map(entries.filter(e => levels.some(m => m.missions.includes(path.posix.basename(e.path,'.blkx').toLowerCase())))
    .map(e => [path.posix.basename(e.path,'.blkx').toLowerCase(), e]));
  await fs.mkdir(destination, { recursive: true });
  for (const map of levels) {
    const layouts = {};
    map.missionNames = {};
    const models = new Set();
    for (const id of map.missions) {
      const root = roots.get(id);
      if (!root) throw Error('Missing air mission ' + id);
      const visited = new Set(), seen = new Set(), markers = [];
      async function collect(entry, min = 0, max = 100) {
        const visit = [entry.path,min,max].join('|');
        if (visited.has(visit) || min > max) return;
        visited.add(visit);
        const part = await loadPart(entry);
        for (const point of part.points) {
          const p = point.slice(0,4), placement = point[4];
          if (placement || min !== 0 || max !== 100) p.push(min,max);
          if (placement) p.push(placement);
          if (placement?.model) models.add(placement.model);
          const key = JSON.stringify(p);
          if (!seen.has(key)) { seen.add(key); markers.push(p); }
        }
        for (const ref of part.imports) if (index.has(ref.path)) {
          await collect(index.get(ref.path),Math.max(min,ref.range?.[0] ?? min),Math.min(max,ref.range?.[1] ?? max));
        }
      }
      await collect(root);
      const names = (await loadPart(root)).locName.split(';').map(k=>locale.get(k.trim().toLowerCase()));
      const title = language => names.every(n=>n?.[language]) ? names.map(n=>n[language]).join(' ').replace(/\s+/g,' ').trim() : undefined;
      const replayTitle = title('en');
      const chinese = title('zh');
      if (chinese) map.missionNames[id] = chinese.replace(/】\s+/g,'】').replace(/\s+（/g,'（');
      layouts[id] = { mode: root.path.split('/')[0], replayTitle, markers };
    }
    map.runwayModels = Object.fromEntries(await Promise.all([...models].sort().map(async id=>[id,await loadRunway(id)])));
    map.ratingTitles = {};
    for (const { mode,replayTitle } of Object.values(layouts)) {
      const titles = map.ratingTitles[mode] ??= [];
      if (replayTitle && !titles.includes(replayTitle)) titles.push(replayTitle);
    }
    const bytes = JSON.stringify(layouts) + '\n';
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0,16);
    const filename = map.level + '-objects-' + hash + '.json';
    await fs.writeFile(path.join(destination,filename), bytes);
    map.objects = '/maps/air/' + filename;
  }
}
