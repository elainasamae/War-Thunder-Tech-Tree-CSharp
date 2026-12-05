import { isNaval, type TreeData, type Vehicle } from './types';

export const CARD_WIDTH = 144;
export const CARD_HEIGHT = 98;
const GAP = 18;
const ROW_GAP = 32;
const LEFT = 72;
const RIGHT = 24;
const SECTION_GAP = 24;
// A full tree has five research columns and two for special vehicles.
const RESEARCH_SLOTS = 5;
const SPECIAL_SLOTS = 2;
// Trees with few columns (helicopters, ships) on a screen too narrow for the full grid: columns side
// by side, spread a little as far as the screen allows.
const COMPACT_GAP = 44;
const TOP = 0;
/** Cards of a rank start this far below its band's top (room for the unlock rule line). */
export const RANK_CARDS_TOP = 40;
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
  members: Vehicle[];
}
export interface RankLayout {
  rank: string;
  number: number;
  y: number;
  height: number;
}
export function buildLayout(tree: TreeData, availableWidth = 0) {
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
  const sectionGap = researchColumns && specialColumns ? SECTION_GAP : 0;
  // A full tree's grid spreads over the width: five research slots, two special ones. A compact tree
  // takes that grid once the screen has room for it, its columns centred within their part, so a
  // few vehicles still spread over the page; on a narrow screen its columns sit side by side, centred.
  const researchSlots = Math.max(specialColumns ? RESEARCH_SLOTS : RESEARCH_SLOTS + SPECIAL_SLOTS, researchColumns);
  const specialSlots = specialColumns ? Math.max(SPECIAL_SLOTS, specialColumns) : 0;
  const gridSlots = researchSlots + specialSlots;
  const gridWidth = LEFT + gridSlots * CARD_WIDTH + (gridSlots - 1) * GAP + sectionGap + RIGHT;
  const grid = !compact || availableWidth >= gridWidth;
  const cardsWidth = columns * CARD_WIDTH + sectionGap;
  const room = (availableWidth - LEFT - RIGHT - cardsWidth) / Math.max(1, columns - 1);
  const tightGap = Math.max(GAP, Math.min(COMPACT_GAP, room));
  const tightWidth = cardsWidth + (columns - 1) * tightGap;
  const width = Math.max(grid ? gridWidth : LEFT + tightWidth + RIGHT, availableWidth);
  const pitch = grid ? CARD_WIDTH + GAP + (width - gridWidth) / Math.max(1, gridSlots - 1) : CARD_WIDTH + tightGap;
  const startX = grid ? LEFT : Math.max(LEFT, (width - tightWidth) / 2);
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
    ? startX + (lastResearch * pitch + CARD_WIDTH + (lastResearch + 1) * pitch + sectionGap) / 2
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
    let bottom = y + RANK_CARDS_TOP;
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
        const cardY = y + RANK_CARDS_TOP + (row - 1) * (CARD_HEIGHT + ROW_GAP);
        for (const [index, vehicle] of shown.entries()) {
          const cy = cardY + index * (CARD_HEIGHT + ROW_GAP);
          cards.push({
            vehicle,
            x,
            y: cy,
            groupId: first.group_id,
            groupCount: members.length,
            groupLead: index === 0,
            members,
          });
          nodes.set(vehicle.unit_id, { x, y: cy, height: CARD_HEIGHT });
        }
        for (const member of members) {
          if (!nodes.has(member.unit_id))
            nodes.set(member.unit_id, { x, y: cardY, height: CARD_HEIGHT });
        }
        if (first.group_id) nodes.set(first.group_id, { x, y: cardY, height: CARD_HEIGHT });
        bottom = Math.max(bottom, cardY + shown.length * (CARD_HEIGHT + ROW_GAP) - ROW_GAP);
        nextFreeRow = row + shown.length;
      }
    }
    ranks.push({ rank: vehicles[0].rank, number: rank, y, height: bottom - y + RANK_BOTTOM });
    y = bottom + RANK_BOTTOM + RANK_SPACING;
  }
  const edges = cards.flatMap((card) => {
    const from = card.vehicle.requirement_id ? nodes.get(card.vehicle.requirement_id) : null;
    if (!from || (from.x === card.x && from.y === card.y)) return [];
    const sx = from.x + CARD_WIDTH / 2,
      sy = from.y + from.height + 2;
    const ex = card.x + CARD_WIDTH / 2,
      ey = card.y - 3,
      mid = (sy + ey) / 2;
    return [{ id: card.vehicle.unit_id, path: `M ${sx} ${sy} V ${mid} H ${ex} V ${ey}` }];
  });
  return { cards, ranks, edges, width, height: y + 20, dividerX, specialStart };
}
