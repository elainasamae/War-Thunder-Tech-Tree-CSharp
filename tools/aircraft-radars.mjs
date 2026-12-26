import fs from 'node:fs/promises';
import path from 'node:path';
import { bandText } from './radar-bands.mjs';
import { upgradedSensors } from './update-auxiliary-equipment.mjs';
export const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const bool = (v) => (typeof v === 'boolean' ? v : null);
const unique = (a) => [...new Set(a)];
const targets = (s) =>
  Object.entries({
    aircraft: s?.aircraftAsTarget,
    groundVehicles: s?.groundVehiclesAsTarget,
    ships: s?.shipsAsTarget,
  })
    .filter(([, v]) => v === true)
    .map(([k]) => k);
const sourceAt = (source, pointer) => source;
const optical = (name, t) =>
  /irst|infrared|optical|laser|television|^tv$/i.test(name) ||
  ['infraRed', 'optic', 'optical', 'radarIntercept'].includes(t?.visibilityType);
/**
 * An infrared or television tracker (Auto tracker): every transceiver receives light only. It is no radar.
 * The game names the kind targetSignatureType (visibilityType in older files).
 */
export const isOpticalTracker = (sensor) => {
  const transceivers = Object.values(sensor?.transivers ?? {});
  return transceivers.length > 0 && transceivers.every((t) => /^(infraRed|optic(al)?)$/.test(t?.targetSignatureType ?? t?.visibilityType ?? ''));
};
/** The targeting pods' tracker: the page shows it on a card of its own, by this path. */
const TARGETING_POD_TRACKER = 'gamedata/sensors/ir_tracker_tgp.blkx';
function walk(value, visit, pointer = '') {
  if (!value || typeof value !== 'object') return;
  for (const [k, v] of Object.entries(value)) {
    visit(k, v, `${pointer}/${k}`);
    walk(v, visit, `${pointer}/${k}`);
  }
}
export function parseEsm(d) {
  const rx = d?.transivers?.common;
  if (d?.type !== 'radar' || rx?.targetSignatureType !== 'radarIntercept' || rx.active !== false) return null;
  const signal = d.signals?.search;
  const scans = Object.values(d.scanPatternSets?.search ?? {}).flatMap(key => {
    const p = d.scanPatterns?.[key];
    if (!p?.azimuthLimits || !p.elevationLimits) return [];
    return [{ key, horizontal: p.azimuthLimits, vertical: p.elevationLimits, period: num(p.period) }];
  });
  const limits = new Set();
  walk(d.fsms, (key, value) => {
    if (key === 'updateTargetOfInterest' && Number.isInteger(value?.limit)) limits.add(value.limit);
  });
  return {
    name: d.name, bands: bandText(list(rx.band)), range: num(rx.receiver?.range),
    maximum: num(rx.receiver?.rangeMax), scales: Object.values(d.scopeRangeSets?.search ?? {}).filter(Number.isFinite),
    targetLimit: limits.size === 1 ? [...limits][0] : null, targets: targets(signal),
    ranging: bool(signal?.rangeFinder), iff: bool(signal?.friendFoeId), scans,
  };
}
export function parseRadar(d, { sensorPath = '', source = '' } = {}) {
  if (d?.type !== 'radar') return null;
  const tx = d.transivers || (d.transiver ? { default: d.transiver } : {});
  const radioNames = Object.keys(tx).filter((k) => !optical(k, tx[k]));
  if (!radioNames.length) return null;
  const patterns = d.scanPatterns || {},
    signals = d.signals || {};
  const modes = [],
    unresolvedModes = [];
  const assignments = {};
  walk(d.fsms, (key, v) => {
    if (
      [
        'setTransiver',
        'setSignal',
        'setScanPattern',
        'setScanPatternSet',
        'setScopeRangeSet',
      ].includes(key)
    ) {
      for (const value of list(v))
        for (const [field, item] of Object.entries(value || {})) {
          const id = key + '.' + field;
          (assignments[id] ??= new Set()).add(item);
        }
    }
  });
  const sole = (key, field) => {
    const set = assignments[key + '.' + field];
    return set?.size === 1 ? [...set][0] : undefined;
  };
  const patternDetail = (id) => {
    const p = patterns[id];
    if (!p) return null;
    const width = num(p.width),
      bar = num(p.barHeight),
      bars = num(p.barsCount);
    return {
      id,
      type: p.type ?? null,
      azimuthWidthDeg: null,
      elevationHeightDeg: null,
      configuredWidthDeg: width,
      barHeightDeg: bar,
      rowMajor: bool(p.rowMajor),
      azimuthLimitsDeg: Array.isArray(p.azimuthLimits) ? p.azimuthLimits : null,
      elevationLimitsDeg: Array.isArray(p.elevationLimits) ? p.elevationLimits : null,
      bars,
      periodS: num(p.period),
      source,
      sourcePointer: `/scanPatterns/${id}`,
    };
  };
  const expand = (actions, templates, seen = new Set()) => {
    const out = [];
    for (const [key, value] of Object.entries(actions || {})) {
      if (templates[key] && !seen.has(key))
        out.push(...expand(templates[key], templates, new Set([...seen, key])));
      else out.push(...list(value).map((v) => [key, v]));
    }
    return out;
  };
  const activationContexts = {};
  for (const fsm of Object.values(d.fsms || {})) {
    const templates = fsm.actionsTemplates || {};
    for (const actions of [
      ...Object.values(templates),
      ...Object.values(fsm.transitions || {}).flatMap((v) => list(v).map((t) => t.actions)),
    ]) {
      const r = expand(actions, templates);
      for (const [key, v] of r)
        if (key === 'setFsmActive' && v.active === true) (activationContexts[v.fsm] ??= []).push(r);
    }
  }
  const inherited = (fsm, key, field) => {
    const contexts = activationContexts[fsm] || [],
      values = contexts
        .map((c) => c.filter(([k]) => k === key).at(-1)?.[1]?.[field])
        .filter((v) => v !== undefined);
    return values.length && new Set(values.map((v) => JSON.stringify(v))).size === 1
      ? values[0]
      : undefined;
  };
  for (const [fsmName, fsm] of Object.entries(d.fsms || {})) {
    const templates = fsm.actionsTemplates || {};
    function resolve(actions, seen = new Set()) {
      const out = [];
      for (const [key, value] of Object.entries(actions || {})) {
        if (templates[key] && !seen.has(key)) {
          out.push(...resolve(templates[key], new Set([...seen, key])));
        } else out.push(...list(value).map((v) => [key, v]));
      }
      return out;
    }
    const candidates = [
      ...Object.entries(templates).map(([k, v]) => [
        k,
        v,
        `/fsms/${fsmName}/actionsTemplates/${k}`,
      ]),
      ...Object.entries(fsm.transitions || {}).flatMap(([k, v]) =>
        list(v).map((t, i) => [
          k,
          t.actions,
          `/fsms/${fsmName}/transitions/${k}${Array.isArray(v) ? '/' + i : ''}/actions`,
        ]),
      ),
    ];
    for (const [key, actions, pointer] of candidates) {
      const resolved = resolve(actions);
      if (!resolved.some(([k]) => ['setTransiver', 'setSignal', 'setModeName'].includes(k)))
        continue;
      const get = (name, field) =>
        resolved.filter(([k]) => k === name).at(-1)?.[1]?.[field] ??
        inherited(fsmName, name, field) ??
        (['setTransiver', 'setSignal'].includes(name) ? sole(name, field) : undefined);
      const txName = get('setTransiver', 'transiver'),
        signalName = get('setSignal', 'signal');
      if (!txName || !radioNames.includes(txName) || !signals[signalName]) {
        if (get('setModeName', 'name') && !/standby|irst|off/i.test(get('setModeName', 'name')))
          unresolvedModes.push({
            id: `${fsmName}.${key}`,
            name: get('setModeName', 'name'),
            source,
            sourcePointer: pointer,
            reason: 'State-dependent transceiver/signal association is not resolved',
          });
        continue;
      }
      const t = tx[txName],
        s = signals[signalName],
        name = get('setModeName', 'name') || signalName;
      if (/standby/i.test(name)) continue;
      let ids = [];
      const single = get('setScanPattern', 'scanPattern'),
        set = get('setScanPatternSet', 'scanPatternSet');
      if (single) ids.push(single);
      else
        for (const context of activationContexts[fsmName] || []) {
          const inheritedPattern = context
            .filter(([key]) => key === 'setScanPattern')
            .at(-1)?.[1]?.scanPattern;
          if (inheritedPattern) ids.push(inheritedPattern);
        }
      if (set) ids.push(...Object.values(d.scanPatternSets?.[set] || {}));
      if (
        !ids.length &&
        radioNames.length === Object.keys(tx).length &&
        Object.keys(patterns).length === 1
      )
        ids = Object.keys(patterns);
      const scans = unique(ids)
        .filter((id) => !/irst|optical|laser/i.test(id))
        .map(patternDetail)
        .filter(Boolean);
      const active = resolved
        .filter(([k, v]) => k === 'setFsmActive' && v.active === true)
        .map(([, v]) => v.fsm);
      const counts = [];
      for (const f of active)
        walk(d.fsms?.[f], (k, v) => {
          if (
            ['matchTargetsOfInterest', 'updateTargetOfInterest'].includes(k) &&
            num(v?.limit) !== null
          )
            counts.push(v.limit);
        });
      // Raid assessment mode counts its targets in its own state machine (AN/APG-63 PSP: 4).
      if (!counts.length && /\bRAM\b/.test(name))
        walk(fsm.transitions, (k, v) => {
          if (k === 'updateTargetOfInterest' && num(v?.limit) !== null) counts.push(v.limit);
        });
      const tws =
        scans.some((p) => patterns[p.id]?.tws === true) ||
        active.includes('tws') ||
        active.some((f) => /tws/i.test(f))
          ? true
          : null;
      const kind = /ranging/i.test(signalName)
        ? 'ranging'
        : s.track === true || /\btrack\b/i.test(name)
          ? 'track'
          : /acquisition|lock|\bACM\b|\bHMD\b/i.test(name)
            ? 'acquisition'
            : /search/i.test(name)
              ? 'search'
              : 'unknown';
      const rangeSet = get('setScopeRangeSet', 'scopeRangeSet');
      const rangeScalesM = unique(
        Object.values(rangeSet ? d.scopeRangeSets?.[rangeSet] || {} : d.scopeRanges || {}).filter(
          (v) => num(v) !== null,
        ),
      ).sort((a, b) => a - b);
      modes.push({
        id: `${fsmName}.${key}`,
        name,
        kind,
        source,
        sourcePointer: pointer,
        transceiver: txName,
        signal: signalName,
        sourceRefs: {
          transceiver: { source, pointer: `/transivers/${txName}` },
          signal: { source, pointer: `/signals/${signalName}` },
        },
        targetTypes: targets(s),
        iff: bool(s.friendFoeId),
        pd: s.dopplerSpeed?.presents === true ? true : null,
        tws,
        trackingTargetsMax: counts.length ? Math.max(...counts) : null,
        rangeScalesM,
        referenceDetection: num(t.range) !== null ? { rangeM: t.range, rcsM2: num(t.rcs) } : null,
        scanPatternContext: single || set ? 'resolved' : 'possible activation contexts',
        scanPatterns: scans,
      });
    }
  }
  // Older/simple ranging radars have no named FSM mode. Preserve direct references without guessing associations.
  if (!modes.length) {
    for (const txName of radioNames) {
      const t = tx[txName];
      modes.push({
        id: `transivers.${txName}`,
        name: txName,
        kind: /ranging/i.test(txName) ? 'ranging' : 'unknown',
        source: sourceAt(source, `/transivers/${txName}`),
        targetTypes: [],
        iff: null,
        pd: null,
        tws: null,
        trackingTargetsMax: null,
        rangeScalesM: [],
        referenceDetection: num(t.range) !== null ? { rangeM: t.range, rcsM2: num(t.rcs) } : null,
        scanPatterns: [],
      });
    }
  }
  const seen = new Set(),
    distinct = modes.filter((m) => {
      const key = JSON.stringify({ ...m, id: null, source: null, sourcePointer: null });
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const capability = (k) =>
    distinct.some((m) => m[k] === true)
      ? true
      : distinct.every((m) => m[k] === false)
        ? false
        : null;
  const counts = distinct.map((m) => m.trackingTargetsMax).filter((x) => x !== null);
  const esm = parseEsm(d);
  return {
    ...(esm ? { esm } : {}),
    model: d.name || null,
    sensorPath,
    source,
    weaponTargetsMax: num(d.weaponTargetsMax),
    trackingTargetsMax: counts.length ? Math.max(...counts) : null,
    targetTypes: unique(distinct.flatMap((m) => m.targetTypes)),
    capabilities: { iff: capability('iff'), pd: capability('pd'), tws: capability('tws') },
    modes: distinct,
    unresolvedModes,
  };
}
/** Semicolon CSV with escaped quotes and multiline fields used by game localization. */
export function parseLocalization(text) {
  const rows = [];
  let row = [],
    field = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === ';' || c === '\n')) {
      row.push(field.replace(/\r$/, ''));
      field = '';
      if (c === '\n') {
        rows.push(row);
        row = [];
      }
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const header = rows.shift() || [],
    en = header.indexOf('<English>'),
    zh = header.indexOf('<Chinese>');
  if (en < 0) throw Error('Localization English column missing');
  return new Map(
    rows
      .filter((r) => r[0])
      .map((r) => [
        r[0],
        { en: r[en]?.replace(/\u200b/g, '') || null, zh: r[zh]?.replace(/\u200b/g, '') || null },
      ]),
  );
}
export async function generateRadarDetails(options = {}) {
  const dataDir = options.dataDir || 'Data',
    snapshotDir = options.snapshotDir || dataDir;
  const index = JSON.parse(
    await fs.readFile(path.join(snapshotDir, 'datamine/vehicles/index.json'), 'utf8'),
  );
  const repository = index.repository || 'gszabi99/War-Thunder-Datamine',
    commit = options.commit || index.commit;
  if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('A pinned 40-character commit is required');
  const repo = repository.replace(/^https:\/\/github.com\//, '').replace(/\/$/, '');
  const base = `https://raw.githubusercontent.com/${repo}/${commit}/`;
  const cache = path.join('artifacts/aircraft-radar-details/cache', commit);
  await fs.mkdir(cache, { recursive: true });
  const pending = new Map();
  function get(file) {
    if (!pending.has(file))
      pending.set(
        file,
        (async () => {
          const destination = path.join(cache, file.replace(/[\\/]/g, '__'));
          try {
            const raw = await fs.readFile(destination, 'utf8');
            return file.endsWith('.csv') ? raw : JSON.parse(raw);
          } catch (e) {
            if (e.code !== 'ENOENT') throw e;
          }
          for (let n = 0; n < 4; n++) {
            try {
              const r = await fetch(base + file, { signal: AbortSignal.timeout(45000) });
              if (!r.ok) throw Error(`${r.status} ${file}`);
              const raw = await r.text(),
                doc = file.endsWith('.csv') ? raw : JSON.parse(raw);
              await fs.writeFile(destination, raw);
              return doc;
            } catch (e) {
              if (n === 3) throw e;
              await new Promise((r) => setTimeout(r, 1000 * (n + 1)));
            }
          }
        })(),
      );
    return pending.get(file);
  }
  let version = index.version;
  if (options.commit) {
    const r = await fetch(base + 'version', { signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw Error('Cannot verify pinned version');
    version = (await r.text()).trim();
  }
  const localizationFile = 'lang.vromfs.bin_u/lang/units_modifications.csv';
  const localization = parseLocalization(await get(localizationFile));
  const names = (await fs.readdir(dataDir)).filter((x) => /-aviation\.json$/.test(x));
  const ids = new Set();
  for (const file of names) {
    const tree = JSON.parse(await fs.readFile(path.join(dataDir, file), 'utf8'));
    for (const v of tree.vehicles || []) if (v.unit_id) ids.add(v.unit_id);
  }
  const entries = new Map(
    index.entries.filter((e) => e.group === 'aircraft').map((e) => [e.id, e]),
  );
  const vehicles = {},
    errors = [],
    sensorPaths = new Set();
  let done = 0;
  const queue = [...ids].sort();
  await Promise.all(
    Array.from({ length: 10 }, async () => {
      while (queue.length) {
        const id = queue.shift();
        try {
          const entry = entries.get(id),
            file = entry?.file || `aces.vromfs.bin_u/gamedata/flightmodels/${id}.blkx`;
          let doc;
          if (!options.commit && entry?.detailUrl)
            doc = JSON.parse(await fs.readFile(path.join(snapshotDir, entry.detailUrl), 'utf8'));
          else doc = await get(file);
          const radars = [];
          const sensorRefs = new Map(
            list(doc.sensors?.sensor)
              .filter((s) => s?.blk)
              .map((s) => [s.blk, { ...s, configurations: ['base'] }]),
          );
          for (const [mod, definition] of Object.entries(doc.modifications || {}))
            for (const ref of list(definition.effects?.sensors?.sensor)) {
              if (!ref?.blk) continue;
              const existing = sensorRefs.get(ref.blk);
              if (existing) existing.configurations.push(mod);
              else sensorRefs.set(ref.blk, { ...ref, configurations: [mod] });
            }
          // Fully upgraded aircraft: a stock radar that a modification replaces is left out (Mirage 2000-5EG
          // Mk.2 of Greece: RDY-2 instead of RDY).
          const upgraded = new Set(upgradedSensors(doc).map((s) => s.blk.toLowerCase()));
          for (const blk of [...sensorRefs.keys()]) if (!upgraded.has(blk.toLowerCase())) sensorRefs.delete(blk);
          walk(doc.WeaponSlots, (key, v, pointer) => {
            if (key !== 'sensors') return;
            for (const ref of list(v?.sensor)) {
              if (!ref?.blk) continue;
              const label = 'WeaponSlots' + pointer;
              const existing = sensorRefs.get(ref.blk);
              if (existing) existing.configurations.push(label);
              else sensorRefs.set(ref.blk, { ...ref, configurations: [label] });
            }
          });
          for (const s of sensorRefs.values()) {
            if (!s?.blk) continue;
            const sensorPath = s.blk.toLowerCase().replace(/\.blk$/, '.blkx');
            sensorPaths.add(sensorPath);
            const sensor = await get('aces.vromfs.bin_u/' + sensorPath);
            if (sensorPath !== TARGETING_POD_TRACKER && isOpticalTracker(sensor)) continue;
            const radar = parseRadar(sensor, {
              sensorPath,
              source: `https://github.com/${repo}/blob/${commit}/aces.vromfs.bin_u/${sensorPath}`,
            });
            if (radar) {
              const localizationKey = 'sensors/' + path.posix.basename(sensorPath, '.blkx'),
                label = localization.get(localizationKey);
              radar.configName = radar.model;
              radar.model = label?.en || radar.model;
              radar.modelZh = label?.zh || null;
              radar.modelSource = label?.en
                ? `https://github.com/${repo}/blob/${commit}/${localizationFile}`
                : null;
              radar.modelSourceKey = label?.en ? localizationKey : null;
              radar.configurations = s.configurations;
              radars.push(radar);
            }
          }
          vehicles[id] = {
            version,
            commit,
            source: `https://github.com/${repo}/blob/${commit}/${file}`,
            radars,
          };
        } catch (e) {
          errors.push({ id, error: e.message });
        }
        if (++done % 100 === 0) console.log(`radars ${done}/${ids.size}`);
      }
    }),
  );
  if (errors.length) throw Error(`Radar extraction incomplete: ${JSON.stringify(errors)}`);
  const out = {
    schemaVersion: 1,
    repository: repo,
    commit,
    version,
    generatedAt: new Date().toISOString(),
    coverage: {
      scope: 'local aviation trees',
      aircraft: ids.size,
      withRadar: Object.values(vehicles).filter((v) => v.radars.length).length,
      validatedSensors: sensorPaths.size,
    },
    vehicles: Object.fromEntries(Object.entries(vehicles).sort(([a], [b]) => a.localeCompare(b))),
  };
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(path.join(dataDir, 'aircraft-radar-details.json'), JSON.stringify(out));
  console.log(JSON.stringify(out.coverage));
  return out;
}
