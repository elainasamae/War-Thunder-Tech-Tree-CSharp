import { useEffect, useRef, useState } from 'react';
import { canResearch } from './planner';
import type { TreeData } from './types';

/** The last quick research route: its targets, the vehicles it added and how many of those only open a rank. */
export interface PlannedRoute {
  targets: string[];
  added: number;
  extra: number;
}
/** The research plan of one tree (nation and branch), by vehicle id. */
export interface Plan {
  selected: ReadonlySet<string>;
  route: PlannedRoute | null;
  /** Targets on the quick research list. */
  goals: string[];
}

const KEY = 'wt-tree-plans';
/** More vehicles than the game has; beyond it the trees planned longest ago are dropped. */
const MAX_VEHICLES = 4000;
const EMPTY: Plan = { selected: new Set(), route: null, goals: [] };

const ids = (value: unknown) =>
  Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];

/** Plans kept in this browser, the tree changed last at the end. */
function readPlans() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Partial<Plan>>;
    return new Map(
      Object.entries(saved).map(([tree, plan]): [string, Plan] => [
        tree,
        {
          selected: new Set(ids(plan?.selected)),
          route: plan?.route
            ? {
                targets: ids(plan.route.targets),
                added: Number(plan.route.added) || 0,
                extra: Number(plan.route.extra) || 0,
              }
            : null,
          goals: ids(plan?.goals),
        },
      ]),
    );
  } catch {
    return new Map<string, Plan>();
  }
}

/** Writes one tree's plan; the others stay as they are stored, since another tab may have changed them. */
function savePlan(tree: string, plan: Plan) {
  try {
    const plans = readPlans();
    plans.delete(tree);
    if (plan.selected.size || plan.goals.length) plans.set(tree, plan);
    let room = MAX_VEHICLES;
    const kept = [...plans]
      .reverse()
      .filter(([, { selected }]) => (room -= selected.size) >= 0)
      .reverse()
      .map(([key, value]) => [key, { ...value, selected: [...value.selected] }]);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    /* Blocked or full storage: the plan lasts as long as the page. */
  }
}

/** Leaves out vehicles the tree no longer has. */
function currentPlan(plan: Plan, tree: TreeData): Plan {
  const known = new Map(tree.vehicles.map((vehicle) => [vehicle.unit_id, vehicle]));
  const selected = [...plan.selected].filter((id) => known.has(id));
  const goals = plan.goals.filter((id) => known.has(id) && canResearch(known.get(id)!));
  if (selected.length === plan.selected.size && goals.length === plan.goals.length) return plan;
  return { ...plan, selected: new Set(selected), goals };
}

/** The plan of the shown tree. Every tree keeps its own, over reloads and in every tab of this browser. */
export function usePlan(key: string, tree: TreeData | null) {
  const [plans, setPlans] = useState(readPlans);
  const saved = useRef(plans);
  const update = (change: (plan: Plan) => Plan) =>
    setPlans((previous) => {
      const plan = previous.get(key) ?? EMPTY;
      const next = change(plan);
      return next === plan ? previous : new Map(previous).set(key, next);
    });
  useEffect(() => {
    const before = saved.current;
    saved.current = plans;
    for (const [name, plan] of plans) if (before.get(name) !== plan) savePlan(name, plan);
  }, [plans]);
  useEffect(() => {
    const changedElsewhere = (event: StorageEvent) => {
      if (event.key !== KEY) return;
      saved.current = readPlans();
      setPlans(saved.current);
    };
    window.addEventListener('storage', changedElsewhere);
    return () => window.removeEventListener('storage', changedElsewhere);
  }, []);
  useEffect(() => {
    if (tree) update((plan) => currentPlan(plan, tree));
  }, [tree]);
  return [plans.get(key) ?? EMPTY, update] as const;
}
