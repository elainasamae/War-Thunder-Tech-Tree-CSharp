import type { CustomLoadoutData, CustomLoadoutOption, CustomLoadoutSlot } from './customLoadoutTypes';
import type { JsonObject } from './types';

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Reference rows use physical slot IDs; release limits use the displayed tier.
 * Never borrow parameters by a similar name, another slot or an older snapshot.
 */
export function customLoadoutDetail(data: CustomLoadoutData, slot: CustomLoadoutSlot,
  option: CustomLoadoutOption, reference: unknown): JsonObject | null {
  if (!record(reference) || reference.loadout_commit !== data.commit || !Array.isArray(reference.weapons)) return null;
  const matches = reference.weapons.filter((row): row is Record<string, unknown> => record(row)
    && Array.isArray(row.game_options) && row.game_options.some(ref => record(ref)
      && ref.slot === slot.id && ref.option === option.id));
  if (matches.length !== 1) return null;
  const row = matches[0];
  if (row.loadout_commit !== undefined && row.loadout_commit !== data.commit) return null;
  if (record(row.game_parameter_source) && row.game_parameter_source.commit !== undefined
    && row.game_parameter_source.commit !== data.commit) return null;
  const refs = (row.game_options as unknown[]).filter(ref => record(ref) && ref.slot === slot.id && ref.option === option.id);
  if (refs.length !== 1 || !record(refs[0]) || refs[0].display_slot !== slot.tier + 1) return null;
  return row as JsonObject;
}
