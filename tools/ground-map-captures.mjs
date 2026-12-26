// Resolve the capture areas registered by the mission at the start of the battle.
// Briefing markers may be obsolete or include another mode's objectives; they never
// participate in this selection. Later objectives gated on combat are not initial points.
const list = value => value == null ? [] : Array.isArray(value) ? value : [value];
const round = value => Math.round(value * 10) / 10;
const difficultyName = value => value === 'hardcore' ? 'simulator' : value;
/** Centre, sides and turn of an area's box. */
export function areaBox({ type, tm: [ax, , az, pos] }) {
  // A box turned by 90° steps is the same box with its sides swapped; keep the angle within
  // ±45° so the grid's rows run top-down and its columns left-right like in the game.
  // A Box spans its unit cube (scale = side); a Cylinder or Sphere has unit radius (scale = radius),
  // so it spans twice its scale.
  const round_ = /^(cylinder|sphere)$/i.test(type ?? '') ? 2 : 1;
  let angle = (Math.atan2(ax[2], ax[0]) * 180) / Math.PI, w = Math.hypot(...ax) * round_, h = Math.hypot(...az) * round_;
  while (angle > 45) { angle -= 90; [w, h] = [h, w]; }
  while (angle <= -45) { angle += 90; [w, h] = [h, w]; }
  return { x: round(pos[0]), z: round(pos[2]), w: round(w), h: round(h), angle: Math.round(angle * 100) / 100 };
}
const GAMEPLAY_CONDITIONS = new Set(['missionIsZoneCaptured', 'unitWhenStatus', 'areaWhenInArea']);

export function resolveGroundCaptures(documents, difficulty, postfix) {
  const areas = new Map(), squads = new Map(), units = new Map(), triggers = new Map(), vars = new Map();
  function addTriggers(tree, enabled = true) {
    for (const [name, trigger] of Object.entries(tree ?? {})) {
      if (!trigger || typeof trigger !== 'object' || Array.isArray(trigger)) continue;
      if (trigger.isCategory) addTriggers(trigger, enabled && trigger.is_enabled !== false);
      else if (trigger.events) triggers.set(name, { ...trigger, initiallyEnabled: enabled && trigger.is_enabled !== false });
    }
  }
  // The collector lists the mission before its imports. Owning definitions win.
  for (const { data, importAreas = true, importUnits = true, importTriggers = true } of documents
    .filter(doc => doc.tag === 'any' || doc.tag === difficulty).reverse()) {
    for (const [name, initial] of Object.entries(data.variables ?? {}))
      if (['string', 'boolean', 'number'].includes(typeof initial)) vars.set(name, initial);
    if (importAreas) for (const [name, area] of Object.entries(data.areas ?? {})) areas.set(name, area);
    if (importUnits) for (const [kind, entries] of Object.entries(data.units ?? {})) for (const unit of list(entries)) {
      if (!unit?.name) continue;
      units.set(unit.name, unit);
      if (kind.endsWith('squad')) squads.set(unit.name, unit);
    }
    if (importTriggers) addTriggers(data.triggers, data.triggers?.is_enabled !== false);
  }
  const value = raw => typeof raw === 'string' && raw.startsWith('@') ? vars.get(raw.slice(1)) : raw;
  const compare = (a, b, op = 'equal') => {
    if (a === undefined || b === undefined) return undefined;
    if (op === 'equal') return a === b;
    if (op === 'notEqual') return a !== b;
    if (op === 'more') return a > b;
    if (op === 'less') return a < b;
    if (op === 'moreOrEqual') return a >= b;
    if (op === 'lessOrEqual') return a <= b;
    return undefined;
  };
  function condition(kind, entry) {
    if (kind === 'gameWhenDifficulty') return (difficultyName(entry.difficulty) === difficulty) !== (entry.is === 'notEqual');
    if (kind === 'missionNamePostfix') return (postfix === entry.postfix) !== (entry.equal === false);
    if (kind === 'objectExists') {
      const objects = entry.type === 'squad' ? squads : entry.type === 'var' ? vars : entry.type === 'unit' ? units
        : entry.type === 'area' ? areas : undefined;
      if (!objects) return undefined;
      const exists = objects.has(value(entry.target));
      return entry.exists === false ? !exists : exists;
    }
    if (/^varCompare(Bool|String|Int|Real)$/.test(kind))
      return compare(vars.get(entry.var_value), entry.var_value_other ? vars.get(entry.var_value_other)
        : entry.use_variable ? vars.get(entry.var_value2) : value(entry.value), entry.comparasion_func);
    return undefined;
  }
  function affectsCaptures(name, seen = new Set()) {
    if (seen.has(name)) return false;
    seen.add(name);
    const trigger = triggers.get(name);
    return [trigger?.actions, trigger?.else_actions].some(actions =>
      list(actions?.missionMarkAsCaptureZone).length > 0
      || list(actions?.triggerEnable).some(action => list(action.target).some(target => affectsCaptures(value(target), seen))));
  }
  const selected = new Map(), executed = new Set(), unsupported = new Set(), unresolvedCaptures = new Set();
  const missingAreas = new Set(), unsupportedGeometry = new Set(), deferred = new Set();
  const queue = [...triggers].filter(([, trigger]) => trigger.initiallyEnabled && trigger.events.initMission).map(([name]) => name);
  const disabled = new Set();
  let battleArea, nextIconIndex = 0;
  while (queue.length) {
    const name = queue.shift(), trigger = triggers.get(name);
    if (!trigger || executed.has(name) || disabled.has(name)) continue;
    // Explicitly enabled short timer/periodic initialization is part of the initial
    // state (Break fills its area names this way; Defense starts after 0.01 seconds).
    if (!trigger.events.initMission && !trigger.events.periodicEvent && !trigger.events.timeExpires) {
      if (affectsCaptures(name)) unresolvedCaptures.add(name);
      continue;
    }
    // Only the source's short startup timers are supported here. Do not silently
    // turn a future delayed change into a point that is active at battle start.
    const delay = trigger.events.timeExpires?.time ?? trigger.events.periodicEvent?.time ?? 0;
    if (!Number.isFinite(delay) || delay > 1) {
      if (affectsCaptures(name)) unresolvedCaptures.add(`${name}:delayed event`);
      continue;
    }
    const kinds = Object.keys(trigger.conditions ?? {});
    if (kinds.some(kind => GAMEPLAY_CONDITIONS.has(kind))) {
      deferred.add(name);
      continue;
    }
    executed.add(name);
    const checks = Object.entries(trigger.conditions ?? {}).flatMap(([kind, entries]) => list(entries).map(entry => condition(kind, entry)));
    if (checks.some(check => check === undefined)) {
      unsupported.add(name);
      if (affectsCaptures(name)) unresolvedCaptures.add(name);
      continue;
    }
    const passes = !checks.length || (trigger.props?.conditionsType === 'ANY' ? checks.some(Boolean) : checks.every(Boolean));
    let elapsed = delay;
    actionLoop: for (const [kind, raw] of Object.entries((passes ? trigger.actions : trigger.else_actions) ?? {})) for (const action of list(raw)) {
      if (kind === 'wait') {
        elapsed += Number(value(action.time));
        if (!Number.isFinite(elapsed) || elapsed > 1) { deferred.add(`${name}:wait`); break actionLoop; }
      } else if (/^varSet(String|Bool|Int|Real)$/.test(kind)) {
        for (const target of list(action.var)) vars.set(target, action.input_var ? vars.get(action.input_var) : value(action.value));
      } else if (kind === 'varAddString') {
        const input = action.input_var ? vars.get(action.input_var) : value(action.value);
        const suffix = typeof input === 'number' && Number.isInteger(action.digits) ? String(input).padStart(action.digits, '0') : String(input ?? '');
        for (const target of list(action.var)) vars.set(target, String(vars.get(target) ?? '') + suffix);
      } else if (kind === 'varModify') {
        const operand = Number(action.use_variable ? vars.get(action.var_value) : value(action.value));
        for (const target of list(action.var)) {
          const previous = Number(vars.get(target));
          const result = action.operator === 'add' ? previous + operand : action.operator === 'subAB' ? previous - operand
            : action.operator === 'mul' ? previous * operand : action.operator === 'divAB' ? previous / operand : undefined;
          vars.set(target, result);
        }
      } else if (kind === 'triggerEnable') {
        for (const target of list(action.target).map(value)) { disabled.delete(target); queue.push(target); }
      } else if (kind === 'triggerDisable') {
        for (const target of list(action.target).map(value)) disabled.add(target);
      } else if (kind === 'missionBattleArea' && action.ground === true && action.mapArea === true) battleArea = value(action.area);
      else if (kind === 'missionMarkAsCaptureZone') {
        for (const target of list(action.target).map(value)) {
          if (action.disableZone) { selected.delete(target); continue; }
          if (action.canCaptureByGM !== true && action.capture_tags?.tank !== true) continue;
          const area = areas.get(target), team = value(action.army);
          if (area?.tm?.[3]?.length !== 3 || !area.tm[3].every(Number.isFinite)) { missingAreas.add(target ?? `${name}:unset target`); continue; }
          if (![0, 1, 2].includes(team)) { unresolvedCaptures.add(`${name}:army`); continue; }
          if (!/^(cylinder|sphere|box)$/i.test(area.type ?? '')) { unsupportedGeometry.add(`${target}:${area.type}`); continue; }
          const rx = Math.hypot(...area.tm[0]), rz = Math.hypot(...area.tm[2]);
          if (![rx, rz].every(v => Number.isFinite(v) && v > 0)) { unsupportedGeometry.add(`${target}:radius`); continue; }
          const angle = Math.round(Math.atan2(area.tm[0][2], area.tm[0][0]) * 180 / Math.PI * 100) / 100;
          const box = /^box$/i.test(area.type);
          const geometry = box ? { shape: 'box', w: round(rx), h: round(rz), angle }
            : Math.abs(rx - rz) > 0.1 ? { shape: 'ellipse', rx: round(rx), rz: round(rz), angle } : {};
          // r remains a compatibility/marker bound. Boxes use full side lengths,
          // while Cylinder/Sphere transforms use radii. The UI draws the shape.
          const radius = box ? Math.hypot(rx, rz) / 2 : rx;
          const explicitIndex = action.iconIndexVar ? vars.get(action.iconIndexVar) : value(action.iconIndex);
          if (action.iconIndexVar && !Number.isInteger(explicitIndex)) { unresolvedCaptures.add(`${name}:iconIndexVar`); continue; }
          const hasExplicitIndex = Number.isInteger(explicitIndex) && explicitIndex >= 0;
          const index = hasExplicitIndex ? explicitIndex : selected.get(target)?.index ?? nextIconIndex;
          if (!Number.isInteger(index) || index < 0 || index >= 26) { unresolvedCaptures.add(`${name}:iconIndex`); continue; }
          if (!selected.has(target)) nextIconIndex = Math.max(nextIconIndex, index + 1);
          selected.set(target, { x: round(area.tm[3][0]), z: round(area.tm[3][2]), r: round(radius), ...geometry, team,
            label: team && !hasExplicitIndex ? '' : String.fromCharCode(65 + index), source: target, index });
        }
      }
    }
  }
  const captures = [...selected.values()];
  return { complete: captures.length > 0 && !unresolvedCaptures.size && !missingAreas.size && !unsupportedGeometry.size,
    captures, battleArea: areas.has(battleArea) ? { name: battleArea, area: areas.get(battleArea) } : undefined,
    unsupported: [...unsupported], unresolvedCaptures: [...unresolvedCaptures], missingAreas: [...missingAreas],
    unsupportedGeometry: [...unsupportedGeometry], deferred: [...deferred], executed: [...executed] };
}
