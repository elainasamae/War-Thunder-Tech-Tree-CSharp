const array = (value) => Array.isArray(value) ? value : value ? [value] : [];

// An icon is only a candidate selector. A value is accepted only when every
// matching game preset at this exact slot has the same explicit restriction.
export function releaseLimitsForWeapon(model, weapon) {
  const icon = String(weapon.icon_url ?? '').split('/').pop()?.replace(/^[a-f0-9]{16}-/, '').replace(/\.png$/, '');
  const slots = array(model.WeaponSlots?.WeaponSlot);
  const limits = {};
  for (const slot of weapon.available_slots ?? []) {
    // Supplemented grids retain exact game-slot/preset provenance when the
    // legacy table's display columns differ from WeaponSlot.index.
    const refs = Array.isArray(weapon.game_options)
      ? weapon.game_options.filter((ref) => ref.display_slot === slot) : null;
    const gameSlot = slots.find((entry) => entry.index === slot);
    const presets = refs ? refs.flatMap((ref) => array(slots.find((entry) => entry.index === ref.slot)?.WeaponPreset)
      .filter((preset) => preset.name === ref.option))
      : array(gameSlot?.WeaponPreset).filter((preset) => preset.iconType === icon);
    if (!presets.length) continue;
    const values = [];
    let verified = true;
    for (const preset of presets) {
      const armaments = array(preset.Weapon).filter((entry) =>
        !entry.dummy && entry.blk && entry.trigger !== 'fuel tanks');
      if (!armaments.length || armaments.some((entry) =>
        typeof entry.machLimit !== 'number' || !Number.isFinite(entry.machLimit) || entry.machLimit <= 0)) {
        verified = false;
        break;
      }
      values.push(...armaments.map((entry) => entry.machLimit));
    }
    if (verified && new Set(values).size === 1) {
      limits[slot] = { mach: values[0], presets: presets.map((preset) => preset.name) };
    }
  }
  return limits;
}
