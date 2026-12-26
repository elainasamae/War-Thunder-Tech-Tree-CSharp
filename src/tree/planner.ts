import { silverTotal } from './sales';
import type { TreeData, Vehicle, VehicleType } from './types';

/** Vehicles of a rank needed to open the next one: the tree's own game rule, else the usual rule. */
export const unlockRequirement = (
  type: VehicleType,
  rank: number,
  requirements?: Record<string, number>,
) =>
  requirements?.[rank] ??
  (type === 'helicopter' ? 1 : type === 'aviation' && rank === 8 ? 3 : rank >= 5 ? 5 : 6);

/** Some vehicles stand in the research tree without a price: only their owners still see them there (A7V, R2Y2). */
export const canResearch = (vehicle: Pick<Vehicle, 'tree_section' | 'purchase_sl'>) =>
  vehicle.tree_section === 'researchable' && vehicle.purchase_sl != null;

// Preserve the native planner's greedy RP strategy and tier unlock rules.
// This is an estimate, not a proof of global optimality. Vehicles already chosen (`keep`) stay in
// the plan and count toward each rank's unlock requirement, so only what is missing is added.
// Several targets are planned together (one target's line can fill the rank another one needs) and
// one after another; the plan needing less RP wins, so adding targets never costs more than
// planning them in turn.
export function planResearch(
  tree: TreeData,
  target: Vehicle | Vehicle[],
  keep: Iterable<string> = [],
) {
  const targets = Array.isArray(target) ? target : [target];
  const chosen = [...keep];
  const joint = planTogether(tree, targets, chosen);
  if (targets.length < 2) return joint;
  let have = chosen;
  let extraCount = 0;
  let last = joint;
  for (const goal of targets) {
    last = planTogether(tree, [goal], have);
    have = last.vehicles.map((vehicle) => vehicle.unit_id);
    extraCount += last.extraCount;
  }
  const before = new Set(chosen);
  const inTurn = {
    ...last,
    extraCount,
    addedCount: last.vehicles.filter((vehicle) => !before.has(vehicle.unit_id)).length,
  };
  return inTurn.totalRp < joint.totalRp ? inTurn : joint;
}

function planTogether(tree: TreeData, targets: Vehicle[], keep: Iterable<string>) {
  const topRank = Math.max(0, ...targets.map((vehicle) => vehicle.rank_number));
  const vehicles = [...tree.vehicles].sort(
    (a, b) => a.rank_number - b.rank_number || a.tree_order - b.tree_order,
  );
  const byId = new Map(vehicles.map((vehicle) => [vehicle.unit_id, vehicle]));
  const groups = new Map<string, Vehicle[]>();
  for (const vehicle of vehicles) {
    if (vehicle.group_id)
      groups.set(vehicle.group_id, [...(groups.get(vehicle.group_id) ?? []), vehicle]);
  }
  const kept = new Map(
    [...keep].flatMap((id) => (byId.has(id) ? [[id, byId.get(id)!] as const] : [])),
  );
  const selected = new Map(kept);
  // Every vehicle of a rank counts toward opening the next one in the game: the researchable ones the
  // plan adds and also the premium, squadron and event vehicles the user has chosen (owns).
  const counted = (vehicle: Vehicle) => canResearch(vehicle) || kept.has(vehicle.unit_id);
  /** RP still to spend on a line: vehicles already in the plan cost nothing. */
  const cost = (line: Vehicle[]) =>
    line.reduce((sum, item) => sum + (selected.has(item.unit_id) ? 0 : (item.research_rp ?? 0)), 0);
  const chain = (vehicle: Vehicle, visiting = new Set<string>()): Vehicle[] => {
    if (visiting.has(vehicle.unit_id)) return [];
    const next = new Set(visiting).add(vehicle.unit_id);
    const direct = vehicle.requirement_id ? byId.get(vehicle.requirement_id) : undefined;
    if (direct || !vehicle.requirement_id) return [...(direct ? chain(direct, next) : []), vehicle];
    // A folder as prerequisite: one of its vehicles is enough. Compare whole lines, since a folder
    // vehicle can itself need another one of the folder (IPM1 needs M1A1), and prefer a line the
    // plan already has.
    const line = (groups.get(vehicle.requirement_id) ?? [])
      .filter(counted)
      .map((member) => chain(member, next))
      .sort((a, b) => cost(a) - cost(b) || a.length - b.length)[0];
    return [...(line ?? []), vehicle];
  };
  // Targets one after another, so a later target can reuse the line of an earlier one.
  for (const goal of targets) for (const vehicle of chain(goal)) selected.set(vehicle.unit_id, vehicle);
  const ranks = [...new Set(vehicles.map((vehicle) => vehicle.rank_number))]
    .filter((rank) => rank < topRank)
    .sort((a, b) => a - b);
  const requiredAt = (rank: number) =>
    Math.min(
      unlockRequirement(tree.vehicle_type, rank, tree.unlock_requirements),
      vehicles.filter((vehicle) => vehicle.rank_number === rank && counted(vehicle)).length,
    );
  const extras = new Set<string>();
  // Filling higher ranks can introduce prerequisites in earlier ranks. Revisit
  // those ranks until the plan satisfies every tier used by the target route.
  let changed = true;
  while (changed) {
    changed = false;
    for (const rank of ranks) {
      const available = vehicles.filter(
        (vehicle) => vehicle.rank_number === rank && counted(vehicle),
      );
      const required = requiredAt(rank);
      while (
        [...selected.values()].filter((vehicle) => vehicle.rank_number === rank && counted(vehicle))
          .length < required
      ) {
        const candidates = available
          .filter((vehicle) => !selected.has(vehicle.unit_id))
          .map((vehicle) => {
            const fresh = chain(vehicle).filter((item) => !selected.has(item.unit_id));
            return {
              vehicle,
              fresh,
              cost: fresh.reduce((sum, item) => sum + (item.research_rp ?? 0), 0),
            };
          })
          .sort(
            (a, b) =>
              a.cost - b.cost ||
              a.fresh.length - b.fresh.length ||
              a.vehicle.tree_order - b.vehicle.tree_order,
          );
        const candidate = candidates[0];
        if (!candidate) break;
        for (const vehicle of candidate.fresh) {
          selected.set(vehicle.unit_id, vehicle);
          extras.add(vehicle.unit_id);
          changed = true;
        }
      }
    }
  }
  // Vehicles added for a rank that a later addition filled anyway are dropped again, dearest first,
  // as long as no other planned vehicle needs them on its line and every rank stays unlocked.
  for (const id of [...extras].sort(
    (a, b) => (byId.get(b)!.research_rp ?? 0) - (byId.get(a)!.research_rp ?? 0),
  )) {
    const vehicle = byId.get(id)!;
    const needed = [...selected.values()].some(
      (other) => other.unit_id !== id && chain(other).some((item) => item.unit_id === id),
    );
    const rankFull =
      !ranks.includes(vehicle.rank_number) ||
      !counted(vehicle) ||
      [...selected.values()].filter(
        (other) => other.rank_number === vehicle.rank_number && counted(other),
      ).length > requiredAt(vehicle.rank_number);
    if (!needed && rankFull) {
      selected.delete(id);
      extras.delete(id);
    }
  }
  const route = [...selected.values()].sort(
    (a, b) => a.rank_number - b.rank_number || a.tree_order - b.tree_order,
  );
  return {
    vehicles: route,
    totalRp: route.reduce((sum, vehicle) => sum + (vehicle.research_rp ?? 0), 0),
    totalSl: silverTotal(route),
    extraCount: extras.size,
    /** Vehicles the plan adds to those already chosen. */
    addedCount: route.filter((vehicle) => !kept.has(vehicle.unit_id)).length,
  };
}
