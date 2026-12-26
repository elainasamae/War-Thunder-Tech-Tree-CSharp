import { chineseWeapon } from './displayNames';
import { chineseSite } from '../shared/site-language';
import type {
  CustomLoadoutData, CustomLoadoutIssue, CustomLoadoutIssueCode, CustomLoadoutOption,
  CustomLoadoutReference, CustomLoadoutSelection, CustomLoadoutSlot, CustomLoadoutValidation,
} from './customLoadoutTypes';

type Choice = { slot: CustomLoadoutSlot; option: CustomLoadoutOption };
const refOf = ({ slot, option }: Choice): CustomLoadoutReference => ({ slot: slot.id, option: option.id });
const same = (a: CustomLoadoutReference, b: CustomLoadoutReference) => a.slot === b.slot && a.option === b.option;
const nameOf = (option: CustomLoadoutOption) => (chineseSite ? chineseWeapon(option.name_zh || option.name) : option.name);
const slotName = (slot: CustomLoadoutSlot) => `挂点 ${slot.tier + 1}`;
const kg = (mass: number) => `${Number(mass.toFixed(2))} kg`;
const lookup = (data: CustomLoadoutData, ref: CustomLoadoutReference): Choice | null => {
  const slot = data.slots.find((slot) => slot.id === ref.slot);
  const option = slot?.options.find((option) => option.id === ref.option);
  return slot && option ? { slot, option } : null;
};
const selected = (data: CustomLoadoutData, selection: CustomLoadoutSelection): Choice[] =>
  data.slots.flatMap((slot) => {
    const option = slot.options.find((option) => option.id === selection[slot.id]);
    return option ? [{ slot, option }] : [];
  });

/** Validate exact game slot/preset references, never the Wiki's weapon availability grid.
 * Weight sides follow weaponryPresetsParams.nut: tiers before floor(slot_count / 2) are left;
 * notUseforDisbalanceCalculation slots count only toward total carried mass. */
export function validateCustomLoadout(
  data: CustomLoadoutData,
  selection: CustomLoadoutSelection,
): CustomLoadoutValidation {
  const issues: CustomLoadoutIssue[] = [];
  const choices = selected(data, selection);
  let invalidChoice = false;
  for (const [id, optionId] of Object.entries(selection)) {
    const slot = data.slots.find((slot) => String(slot.id) === id);
    if (!slot) {
      issues.push({ code: 'unknown-slot', message: `挂点 ${id} 不属于此载具。`, slots: Number.isFinite(Number(id)) ? [Number(id)] : [] });
      invalidChoice = true;
    } else if (!slot.options.some((option) => option.id === optionId)) {
      issues.push({ code: 'unknown-option', message: `${slotName(slot)} 没有此挂载选项。`, slots: [slot.id], source: { slot: slot.id, option: optionId } });
      invalidChoice = true;
    }
  }
  const byTier = new Map<number, Choice>();
  const bannedPairs = new Set<string>();
  for (const choice of choices) {
    const { slot, option } = choice;
    const source = refOf(choice);
    const occupant = byTier.get(slot.tier);
    if (occupant) issues.push({
      code: 'tier-conflict', message: `${slotName(slot)} 不能同时安装 ${nameOf(occupant.option)} 和 ${nameOf(option)}。`,
      slots: [occupant.slot.id, slot.id], source, target: refOf(occupant),
    });
    else byTier.set(slot.tier, choice);
    for (const required of option.requires) {
      if (selection[required.slot] === required.option) continue;
      const target = lookup(data, required);
      const existing = target && choices.find((c) => c.slot.tier === target.slot.tier);
      const targetLabel = target ? `${slotName(target.slot)} 的 ${nameOf(target.option)}` : `挂点 ${required.slot} 的所需挂载`;
      issues.push({
        code: existing ? 'dependency-conflict' : 'missing-dependency',
        message: `${slotName(slot)} 的 ${nameOf(option)} 需要 ${targetLabel}${existing ? `，当前装有 ${nameOf(existing.option)}` : ''}。`,
        slots: [...new Set([slot.id, required.slot, ...(existing ? [existing.slot.id] : [])])], source, target: required,
      });
    }
    for (const excluded of option.excludes) {
      if (selection[excluded.slot] !== excluded.option) continue;
      const pair = [JSON.stringify(source), JSON.stringify(excluded)].sort().join('|');
      if (bannedPairs.has(pair)) continue;
      bannedPairs.add(pair);
      const target = lookup(data, excluded);
      issues.push({
        code: 'excluded-option',
        message: `${slotName(slot)} 的 ${nameOf(option)} 与 ${target ? `${slotName(target.slot)} 的 ${nameOf(target.option)}` : `挂点 ${excluded.slot} 的挂载`} 不能同时安装。`,
        slots: [...new Set([slot.id, excluded.slot])], source, target: excluded,
      });
    }
  }

  const mass = { left: 0, right: 0, center: 0 };
  // The game applies this flag to a display tier even when another physical slot occupies it.
  const centerTiers = new Set(data.slots.filter((slot) => slot.not_for_imbalance).map((slot) => slot.tier));
  const complete = { left: !invalidChoice, right: !invalidChoice, center: !invalidChoice };
  const sideSlots = { left: [] as number[], right: [] as number[], center: [] as number[] };
  for (const choice of choices) {
    const { slot, option } = choice;
    const side = centerTiers.has(slot.tier) ? 'center' : slot.tier < Math.floor(data.slot_count / 2) ? 'left' : 'right';
    sideSlots[side].push(slot.id);
    if (!option.weight_complete || option.mass_kg == null || !Number.isFinite(option.mass_kg) || option.mass_kg < 0) {
      complete[side] = false;
      issues.push({ code: 'unknown-mass', message: `${slotName(slot)} 的 ${nameOf(option)} 重量数据不完整，暂时无法确认此方案是否满足重量限制。`, slots: [slot.id], source: refOf(choice) });
    } else mass[side] += option.mass_kg;
  }
  const weightComplete = complete.left && complete.right && complete.center;
  const knownMass = mass.left + mass.right + mass.center;
  const totals = {
    mass_kg: weightComplete ? knownMass : null,
    left_mass_kg: complete.left ? mass.left : null,
    right_mass_kg: complete.right ? mass.right : null,
    center_mass_kg: complete.center ? mass.center : null,
    imbalance_kg: complete.left && complete.right ? Math.abs(mass.left - mass.right) : null,
    known_mass_kg: knownMass,
    complete: weightComplete,
  };
  const check = (code: CustomLoadoutIssueCode, label: string, value: number | null, limit: number | null, slots: number[]) => {
    if (value == null || limit == null || !Number.isFinite(limit) || limit < 0 || value <= limit + 1e-6) return;
    issues.push({ code, message: `${label}为 ${kg(value)}，超过上限 ${kg(limit)}（超出 ${kg(value - limit)}）。`, slots, value, limit });
  };
  check('over-total-mass', '总挂载重量', totals.mass_kg, data.limits.max_mass_kg, choices.map((c) => c.slot.id));
  check('over-left-mass', '左侧机翼挂载重量', totals.left_mass_kg, data.limits.max_left_mass_kg, sideSlots.left);
  check('over-right-mass', '右侧机翼挂载重量', totals.right_mass_kg, data.limits.max_right_mass_kg, sideSlots.right);
  check('over-imbalance', '左右挂载重量差', totals.imbalance_kg, data.limits.max_imbalance_kg, [...sideSlots.left, ...sideSlots.right]);
  return { valid: issues.length === 0, issues, totals };
}

/** Plan the game's editSlotInPreset operation without mutating the current selection.
 * Source: gui.vromfs.bin_u/scripts/weaponry/weaponrypresetsparams.nut, commit
 * 6869f5d428002e65ea6bc4965177fd1508e114f6, lines 516–700. Confirmed plans are applied atomically
 * by the caller. Weight errors remain editable and are checked separately before saving. */
export function previewCustomLoadoutSelection(
  data: CustomLoadoutData,
  selection: CustomLoadoutSelection,
  slotId: number,
  optionId: string | null,
) {
  const before = { ...selection };
  const after = { ...selection };
  const choices = selected(data, before);
  const targetSlot = data.slots.find((slot) => slot.id === slotId);
  const candidate = optionId == null ? null : lookup(data, { slot: slotId, option: optionId });
  const reasons: string[] = [];
  // Preserve actual game exclusion references for the visual confirmation; never infer pairs from text.
  const conflictReasons: string[] = [];
  const conflicts: { source: CustomLoadoutReference; target: CustomLoadoutReference; reason: string }[] = [];
  const addConflict = (source: Choice, target: Choice, reason: string) => {
    if (!conflictReasons.includes(reason)) conflictReasons.push(reason);
    if (!conflicts.some((entry) => (same(entry.source, refOf(source)) && same(entry.target, refOf(target)))
      || (same(entry.source, refOf(target)) && same(entry.target, refOf(source))))) {
      conflicts.push({ source: refOf(source), target: refOf(target), reason });
    }
  };
  const operations: { tier: number; reference: CustomLoadoutReference | null; reason?: string }[] = [];
  const addReason = (reason: string) => { if (!reasons.includes(reason)) reasons.push(reason); };
  const remove = (choice: Choice, reason: string) => {
    operations.push({ tier: choice.slot.tier, reference: null, reason });
    addReason(reason);
  };
  const dependentChoices = (ref: CustomLoadoutReference) =>
    choices.filter((choice) => choice.option.requires.some((required) => same(required, ref)));
  const isNoop = !!candidate && choices.some((choice) => same(refOf(choice), refOf(candidate)))
    && choices.filter((choice) => choice.slot.tier === candidate.slot.tier).length === 1;
  if (targetSlot && (candidate || optionId == null) && !isNoop) {
    if (candidate) {
      const candidateRef = refOf(candidate);
      // Forward bans also remove weapons that require the banned selection.
      for (const bannedRef of candidate.option.excludes) {
        const banned = choices.find((choice) => same(refOf(choice), bannedRef));
        if (!banned) continue;
        const reason = `${slotName(candidate.slot)} 的 ${nameOf(candidate.option)} 与 ${slotName(banned.slot)} 的 ${nameOf(banned.option)} 互斥，将卸下后者。`;
        remove(banned, reason);
        addConflict(candidate, banned, reason);
        for (const dependent of dependentChoices(bannedRef))
          remove(dependent, `${slotName(dependent.slot)} 的 ${nameOf(dependent.option)} 依赖将被卸下的 ${nameOf(banned.option)}，也将卸下。`);
      }
      // The current selection can ban the candidate even when the reverse rule is absent.
      for (const banning of choices.filter((choice) => choice.option.excludes.some((excluded) => same(excluded, candidateRef)))) {
        const reason = `${slotName(banning.slot)} 的 ${nameOf(banning.option)} 禁止安装 ${nameOf(candidate.option)}，将卸下前者。`;
        remove(banning, reason);
        addConflict(banning, candidate, reason);
      }
      for (const required of candidate.option.requires) {
        const dependency = lookup(data, required);
        if (!dependency) continue; // Validation reports an unresolved requirement; never invent an option.
        const existing = choices.find((choice) => choice.slot.tier === dependency.slot.tier);
        const reason = existing && !same(refOf(existing), required)
          ? `${nameOf(candidate.option)} 需要 ${slotName(dependency.slot)} 的 ${nameOf(dependency.option)}，将替换当前的 ${nameOf(existing.option)}。`
          : undefined;
        operations.push({ tier: dependency.slot.tier, reference: required, reason });
        if (reason) addReason(reason);
      }
      operations.push({ tier: candidate.slot.tier, reference: candidateRef });
    } else operations.push({ tier: targetSlot.tier, reference: null });

    // Replacing/clearing a display tier removes selections that depended on its old option.
    for (const old of choices.filter((choice) => choice.slot.tier === targetSlot.tier)) {
      for (const dependent of dependentChoices(refOf(old))) {
        if (operations.some((operation) => operation.tier === dependent.slot.tier)) continue;
        remove(dependent, `${slotName(dependent.slot)} 的 ${nameOf(dependent.option)} 依赖原来的 ${nameOf(old.option)}，将一起卸下。`);
      }
    }
    for (const operation of operations) {
      for (const slot of data.slots.filter((slot) => slot.tier === operation.tier)) delete after[slot.id];
      if (operation.reference) after[operation.reference.slot] = operation.reference.option;
    }
  } else if (!targetSlot || (optionId != null && !candidate)) {
    // Preserve the invalid request in the preview so validation can explain it to the caller.
    after[slotId] = optionId ?? '';
  }
  const changedSlots = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((id) => before[id] !== after[id]).map(Number);
  const changes = changedSlots.map((slot) => ({
    slot,
    before: before[slot] ?? null,
    after: after[slot] ?? null,
    reason: [...operations].reverse().find((operation) => operation.tier === data.slots.find((s) => s.id === slot)?.tier)?.reason,
  }));
  const requiresConfirmation = changes.some((change) => change.before != null
    && data.slots.find((slot) => slot.id === change.slot)?.tier !== targetSlot?.tier);
  return {
    before, after, selection: after, changedSlots, changes, reasons, conflicts, conflictReasons, requiresConfirmation,
    validation: validateCustomLoadout(data, after),
  };
}
