import { isNaval, type TreeData, type Vehicle } from './types';

/** Sizes of the tree in CSS pixels. */
export interface TreeMetrics {
  width: number;
  height: number;
  gap: number;
  rowGap: number;
  left: number;
  right: number;
  sectionGap: number;
  compactGap: number;
  /** Cards of a rank start this far below its band's top (room for the unlock rule line). */
  rankTop: number;
}
export const CARD_WIDTH = 144;
export const CARD_HEIGHT = 98;
export const RANK_CARDS_TOP = 40;
/** The picture above the name, ranks in a column on the left: the tree image the server draws (tree-image.ts). */
export const TALL_CARDS: TreeMetrics = {
  width: CARD_WIDTH, height: CARD_HEIGHT, gap: 18, rowGap: 32, left: 72, right: 24, sectionGap: 24, compactGap: 44, rankTop: RANK_CARDS_TOP,
};
/** The page's flat cards: the picture beside the name, as wide as seven columns can be beside the sidebar. */
export function pageCards(): TreeMetrics {
  const sidebar = innerWidth >= 1280 ? 216 : 0;
  const width = innerWidth < 760 ? 158 : Math.max(sidebar ? 138 : 146, Math.min(172, Math.floor((innerWidth - sidebar - 126) / 7)));
  return { width, height: 76, gap: 8, rowGap: 24, left: 8, right: 8, sectionGap: 12, compactGap: 24, rankTop: 42 };
}
// A full tree has five research columns and two for special vehicles.
const RESEARCH_SLOTS = 5;
const SPECIAL_SLOTS = 2;
const TOP = 0;
// Below a rank's last row, before its band ends, and from there to the next band.
const RANK_BOTTOM = 14;
const RANK_SPACING = 2;
export interface CardLayout {
  vehicle: Vehicle;
  x: number;
  y: number;
  groupCount: number;
  groupId: string | null;
  groupLead: boolean;
  /** The group's tag hangs at the right: a connector turns left below the card. */
  tagRight?: boolean;
  members: Vehicle[];
}
export interface RankLayout {
  rank: string;
  number: number;
  y: number;
  height: number;
}
/** `compactGap`: trees with few columns (helicopters, ships) on a screen too narrow for the full grid stand side by
 *  side, spread a little as far as the screen allows. */
export function buildLayout(tree: TreeData, availableWidth = 0, metrics: TreeMetrics = TALL_CARDS) {
  const cards: CardLayout[] = [];
  const ranks: RankLayout[] = [];
  const nodes = new Map<string, { x: number; y: number; height: number }>();
  // Helicopter and naval trees use few columns: keep only those.
  const compact = tree.vehicle_type === 'helicopter' || isNaval(tree.vehicle_type);
  const usedColumns = (special: boolean) =>
    [...new Set(tree.vehicles
      .filter((vehicle) => (vehicle.tree_section === 'premium') === special)
      .map((vehicle) => Math.max(1, vehicle.tree_column ?? 1)))]
      .sort((a, b) => a - b);
  const researchColumnIds = compact ? usedColumns(false) : [1, 2, 3, 4, 5];
  const specialColumnIds = compact ? usedColumns(true) : [1, 2];
  const researchColumns = researchColumnIds.length;
  const specialColumns = specialColumnIds.length;
  const columns = Math.max(1, researchColumns + specialColumns);
  const sectionGap = researchColumns && specialColumns ? metrics.sectionGap : 0;
  // A full tree's grid spreads over the width: five research slots, two special ones. A compact tree
  // takes that grid once the screen has room for it, its columns centred within their part, so a
  // few vehicles still spread over the page; on a narrow screen its columns sit side by side, centred.
  const researchSlots = Math.max(specialColumns ? RESEARCH_SLOTS : RESEARCH_SLOTS + SPECIAL_SLOTS, researchColumns);
  const specialSlots = specialColumns ? Math.max(SPECIAL_SLOTS, specialColumns) : 0;
  const gridSlots = researchSlots + specialSlots;
  const gridWidth = metrics.left + gridSlots * metrics.width + (gridSlots - 1) * metrics.gap + sectionGap + metrics.right;
  const grid = !compact || availableWidth >= gridWidth;
  const cardsWidth = columns * metrics.width + sectionGap;
  const room = (availableWidth - metrics.left - metrics.right - cardsWidth) / Math.max(1, columns - 1);
  const tightGap = Math.max(metrics.gap, Math.min(metrics.compactGap, room));
  const tightWidth = cardsWidth + (columns - 1) * tightGap;
  const width = Math.max(grid ? gridWidth : metrics.left + tightWidth + metrics.right, availableWidth);
  const pitch = grid ? metrics.width + metrics.gap + (width - gridWidth) / Math.max(1, gridSlots - 1) : metrics.width + tightGap;
  const startX = grid ? metrics.left : Math.max(metrics.left, (width - tightWidth) / 2);
  const slotOf = (column: number) =>
    !grid
      ? column
      : column < researchColumns
        ? (researchSlots - researchColumns) / 2 + column
        : researchSlots + (specialSlots - specialColumns) / 2 + column - researchColumns;
  const columnX = (column: number) =>
    startX + slotOf(column) * pitch + (column >= researchColumns ? sectionGap : 0);
  const specialStart = columnX(researchColumns);
  // Between the research part and the special part (of the grid, or of the columns side by side).
  const lastResearch = grid ? researchSlots - 1 : researchColumns - 1;
  const dividerX = sectionGap
    ? startX + (lastResearch * pitch + metrics.width + (lastResearch + 1) * pitch + sectionGap) / 2
    : null;
  let y = TOP;
  for (const rank of [...new Set(tree.vehicles.map((vehicle) => vehicle.rank_number))].sort(
    (a, b) => a - b,
  )) {
    const vehicles = tree.vehicles.filter((vehicle) => vehicle.rank_number === rank);
    const slots = new Map<string, Vehicle[]>();
    for (const vehicle of vehicles) {
      const key = vehicle.group_id || vehicle.unit_id;
      slots.set(key, [...(slots.get(key) ?? []), vehicle]);
    }
    const lanes = new Map<string, Vehicle[][]>();
    for (const members of slots.values()) {
      members.sort(
        (a, b) =>
          (a.group_position ?? 999) - (b.group_position ?? 999) || a.tree_order - b.tree_order,
      );
      const first = members[0];
      const key = `${first.tree_section}-${first.tree_column}`;
      lanes.set(key, [...(lanes.get(key) ?? []), members]);
    }
    let bottom = y + metrics.rankTop;
    for (const lane of lanes.values()) {
      let nextFreeRow = 1;
      lane.sort(
        (a, b) => (a[0].tree_row ?? 1) - (b[0].tree_row ?? 1) || a[0].tree_order - b[0].tree_order,
      );
      for (const members of lane) {
        const first = members[0];
        const shown = [first];
        const special = first.tree_section === 'premium';
        const column = (special ? specialColumnIds : researchColumnIds)
          .indexOf(Math.max(1, first.tree_column ?? 1)) + (special ? researchColumns : 0);
        const x = columnX(column);
        // Some source trees assign two independent vehicles to the same slot.
        // Folder members belong to a floating panel, so they never reserve rows.
        const row = Math.max(Math.max(1, first.tree_row ?? 1), nextFreeRow);
        const cardY = y + metrics.rankTop + (row - 1) * (metrics.height + metrics.rowGap);
        for (const [index, vehicle] of shown.entries()) {
          const cy = cardY + index * (metrics.height + metrics.rowGap);
          cards.push({
            vehicle,
            x,
            y: cy,
            groupId: first.group_id,
            groupCount: members.length,
            groupLead: index === 0,
            members,
          });
          nodes.set(vehicle.unit_id, { x, y: cy, height: metrics.height });
        }
        for (const member of members) {
          if (!nodes.has(member.unit_id))
            nodes.set(member.unit_id, { x, y: cardY, height: metrics.height });
        }
        if (first.group_id) nodes.set(first.group_id, { x, y: cardY, height: metrics.height });
        bottom = Math.max(bottom, cardY + shown.length * (metrics.height + metrics.rowGap) - metrics.rowGap);
        nextFreeRow = row + shown.length;
      }
    }
    ranks.push({ rank: vehicles[0].rank, number: rank, y, height: bottom - y + RANK_BOTTOM });
    y = bottom + RANK_BOTTOM + RANK_SPACING;
  }
  const turns: { y: number; left: number; right: number }[] = [];
  const edges = cards.flatMap((card) => {
    const from = card.vehicle.requirement_id ? nodes.get(card.vehicle.requirement_id) : null;
    if (!from || (from.x === card.x && from.y === card.y)) return [];
    const sx = from.x + metrics.width / 2,
      sy = from.y + from.height + 2;
    const ex = card.x + metrics.width / 2,
      ey = card.y - 3,
      mid = (sy + ey) / 2;
    if (sx !== ex) turns.push({ y: mid, left: Math.min(sx, ex), right: Math.max(sx, ex) });
    return [{ id: card.vehicle.unit_id, path: `M ${sx} ${sy} V ${mid} H ${ex} V ${ey}` }];
  });
  for (const card of cards) {
    if (!card.groupLead || card.groupCount < 2) continue;
    const bottom = card.y + metrics.height, middle = card.x + metrics.width / 2;
    const near = turns.filter((turn) => turn.y > bottom && turn.y < bottom + 18
      && turn.left < card.x + metrics.width && turn.right > card.x);
    card.tagRight = near.some((turn) => turn.left < middle) && !near.some((turn) => turn.right > middle);
  }
  return { cards, ranks, edges, width, height: y + 20, dividerX, specialStart, metrics };
}
