/** Display total loadout mass as whole kilograms, truncating toward zero.
 * Only use for the loadout table and its matching total-weight detail row.
 * Raw weights, calculations, individual weapon parameters, BR and Mach stay unchanged.
 */
export function formatLoadoutWeight(value: string): string {
  const match = value.match(/^([+-]?(?:\d+|\d{1,3}(?:,\d{3})+))\.\d+(\s*kg)$/);
  if (!match) return value;
  const integer = /^-0+$/.test(match[1]) ? '0' : match[1];
  return integer + match[2];
}
