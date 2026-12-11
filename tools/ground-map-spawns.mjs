// Resolve the initial selectable tank spawns from the mission's own init-trigger graph.
// A squad's editor pivot and the pre-battle briefing icons are not its spawn areas.
const list = value => value == null ? [] : Array.isArray(value) ? value : [value];
const round = value => Math.round(value * 10) / 10;
const difficultyName = value => value === 'hardcore' ? 'simulator' : value;

export function resolveGroundSpawns(documents, difficulty, postfix) {
  const areas = new Map(), squads = new Map(), triggers = new Map(), vars = new Map();
  const applicable = documents.filter(d => d.tag === 'any' || d.tag === difficulty);
  function addTriggers(tree, enabled = true) {
    for (const [name, value] of Object.entries(tree ?? {})) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      if (value.isCategory) addTriggers(value, enabled && value.is_enabled !== false);
      else if (value.events?.initMission) triggers.set(name, { ...value, initiallyEnabled: enabled && value.is_enabled !== false });
    }
  }
  // Imported records come first; definitions in the owning mission override them.
  for (const { data, importAreas = true, importUnits = true, importTriggers = true } of [...applicable].reverse()) {
    for (const [name, initial] of Object.entries(data.variables ?? {}))
      if (['string', 'boolean', 'number'].includes(typeof initial)) vars.set(name, initial);
    if (importAreas) for (const [name, area] of Object.entries(data.areas ?? {})) areas.set(name, area);
    if (importUnits) for (const squad of list(data.units?.area_squad)) if (squad?.name) squads.set(squad.name, squad);
    if (importTriggers) addTriggers(data.triggers, data.triggers?.is_enabled !== false);
  }
  const value = raw => typeof raw === 'string' && raw.startsWith('@') ? vars.get(raw.slice(1)) : raw;
  function condition(kind, entry) {
    if (kind === 'gameWhenDifficulty') return (difficultyName(entry.difficulty) === difficulty) !== (entry.is === 'notEqual');
    if (kind === 'missionNamePostfix') return (postfix === entry.postfix) !== (entry.equal === false);
    if (kind === 'objectExists') {
      const exists = (entry.type === 'squad' ? squads : areas).has(value(entry.target));
      return entry.exists === false ? !exists : exists;
    }
    if (kind === 'varCompareBool') return (vars.get(entry.var_value) === entry.value) !== (entry.comparasion_func === 'notEqual');
    if (kind === 'varCompareString') return (vars.get(entry.var_value) === value(entry.value)) !== (entry.comparasion_func === 'notEqual');
    // Unknown gameplay conditions are not assumed true.
    return undefined;
  }
  const queue = [...triggers].filter(([, trigger]) => trigger.initiallyEnabled).map(([name]) => name);
  const executed = new Set(), selected = new Map(), unsupported = new Set();
  let activeBattleArea;
  const unresolvedSpawns = new Set();
  function affectsTankSpawns(name, seen = new Set()) {
    if (seen.has(name)) return false;
    seen.add(name);
    const trigger = triggers.get(name);
    return [trigger?.actions, trigger?.else_actions].some(actions =>
      list(actions?.missionMarkAsRespawnPoint).some(action => action.tags?.tank === true)
      || list(actions?.triggerEnable).some(action => list(action.target).some(target => affectsTankSpawns(target, seen))));
  }
  while (queue.length) {
    const name = queue.shift(), trigger = triggers.get(name);
    if (!trigger || executed.has(name)) continue;
    executed.add(name);
    const checks = Object.entries(trigger.conditions ?? {}).flatMap(([kind, entries]) => list(entries).map(entry => condition(kind, entry)));
    if (checks.some(check => check === undefined)) {
      unsupported.add(name);
      if (affectsTankSpawns(name)) unresolvedSpawns.add(name);
      continue;
    }
    const passes = !checks.length || (trigger.props?.conditionsType === 'ANY' ? checks.some(Boolean) : checks.every(Boolean));
    const actions = passes ? trigger.actions : trigger.else_actions;
    for (const [kind, raw] of Object.entries(actions ?? {})) for (const action of list(raw)) {
      if (kind === 'varSetString' || kind === 'varSetBool') {
        for (const target of list(action.var)) vars.set(target, action.input_var ? vars.get(action.input_var) : value(action.value));
      } else if (kind === 'varAddString') {
        for (const target of list(action.var)) vars.set(target, String(vars.get(target) ?? '') + String(value(action.value) ?? ''));
      } else if (kind === 'triggerEnable') queue.push(...list(action.target).map(value));
      else if (kind === 'missionBattleArea' && action.ground === true && action.mapArea === true) activeBattleArea = value(action.area);
      else if (kind === 'missionMarkAsRespawnPoint' && action.tags?.tank === true && action.showOnMap !== false) {
        const team = action.team === 'A' ? 1 : action.team === 'B' ? 2 : 0;
        if (!team) continue;
        for (const rawTarget of list(action.target)) {
          const target = value(rawTarget);
          if (typeof target === 'string' && (areas.has(target) || squads.has(target))) selected.set(`${team}:${target}`, { target, team });
        }
      }
    }
  }
  const missingMembers = new Set();
  function points(name, path = new Set()) {
    if (path.has(name)) { missingMembers.add(name); return []; }
    const area = areas.get(name);
    if (area?.tm?.[3]?.every(Number.isFinite)) return [{ name, area }];
    const squad = squads.get(name);
    if (!squad) missingMembers.add(name);
    return list(squad?.props?.squad_members).flatMap(member => points(member, new Set([...path, name])));
  }
  const spawns = [...selected.values()].flatMap(({ target, team }) => {
    const members = [...new Map(points(target).map(p => [p.name, p])).values()];
    if (!members.length) return [];
    // The point marks the actual spawn slots' centre, not the arbitrary editor squad pivot.
    // Keep the member count for audits; this is a representative centre of a spawn region.
    const x = members.reduce((n, { area }) => n + area.tm[3][0], 0) / members.length;
    const z = members.reduce((n, { area }) => n + area.tm[3][2], 0) / members.length;
    const ax = members[0].area.tm[0];
    return [{ x: round(x), z: round(z), team, angle: round(Math.atan2(ax[2], ax[0]) * 180 / Math.PI),
      source: target, slots: members.length }];
  });
  return { complete: !unresolvedSpawns.size && !missingMembers.size && [1, 2].every(team => spawns.some(s => s.team === team)),
    spawns, battleArea: areas.has(activeBattleArea) ? { name: activeBattleArea, area: areas.get(activeBattleArea) } : undefined,
    unsupported: [...unsupported], unresolvedSpawns: [...unresolvedSpawns], missingMembers: [...missingMembers], executed: [...executed] };
}
