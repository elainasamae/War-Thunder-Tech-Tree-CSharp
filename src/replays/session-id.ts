// Official JSON can omit leading zeroes; WRPL paths use the full 64-bit width.
// Accept only a hex string for exactly the expected session, not other spellings.
export function matchesSessionHex(value: unknown, paddedHex: string): boolean {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{1,16}$/.test(value) &&
    value.padStart(16, '0') === paddedHex
  );
}
