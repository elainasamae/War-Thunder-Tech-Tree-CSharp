// Wire-format facts checked against WrplReplayParser bbebbe7e (BSD-3-Clause).
// See docs/replay-timeline.md. Unknown fields are skipped by their declared bit length.
export class Bits {
  at = 0;
  constructor(public data: Uint8Array) {}
  bits(count: number) {
    if (count < 0 || count > 32 || this.at + count > this.data.length * 8)
      throw Error('INVALID_TIMELINE');
    let value = 0;
    for (let i = 0; i < count; i++, this.at++)
      value = value * 2 + ((this.data[this.at >> 3] >> (7 - (this.at & 7))) & 1);
    return value;
  }
  bytes(count: number) {
    if (count < 0 || count > 1048576 || this.at + count > this.data.length * 8)
      throw Error('INVALID_TIMELINE');
    const bytes = new Uint8Array(Math.ceil(count / 8));
    // Whole bytes at once (a plain copy when aligned, two shifts otherwise); only a trailing partial
    // byte goes bit by bit. Same values as reading every byte with bits(8).
    const whole = count >> 3,
      base = this.at >> 3,
      shift = this.at & 7;
    if (shift === 0) bytes.set(this.data.subarray(base, base + whole));
    else
      for (let i = 0; i < whole; i++)
        bytes[i] = ((this.data[base + i] << shift) | (this.data[base + i + 1] >> (8 - shift))) & 255;
    this.at += whole * 8;
    if (count & 7) bytes[whole] = this.bits(count & 7);
    return bytes;
  }
  uint(size: number) {
    // Aligned little-endian integers straight from the buffer (the common case), without a temporary copy.
    if ((this.at & 7) === 0 && size >= 0 && size <= 8 && this.at + size * 8 <= this.data.length * 8) {
      const base = this.at >> 3;
      let value = 0;
      for (let i = size - 1; i >= 0; i--) value = value * 256 + this.data[base + i];
      this.at += size * 8;
      return value;
    }
    const b = this.bytes(size * 8);
    let value = 0;
    for (let i = size - 1; i >= 0; i--) value = value * 256 + b[i];
    return value;
  }
  leb() {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      const b = this.uint(1);
      value += (b & 127) * 2 ** (7 * i);
      if (!(b & 128)) return value;
    }
    throw Error('INVALID_TIMELINE');
  }
}
export function wireFields(data: Uint8Array, wide = false) {
  const b = new Bits(data),
    offset = b.uint(2),
    flag = wide ? b.uint(2) : b.leb(),
    start = b.at;
  const count = wide
    ? flag & 4095
    : Array.from({ length: 32 }, (_, i) => (flag >>> i) & 1).reduce((a, n) => a + n, 0);
  const idBits = wide ? flag >>> 12 : 0;
  if (!count || count > 255 || offset * 8 < start || (wide && (!idBits || idBits > 8)))
    throw Error('INVALID_TIMELINE');
  b.at = offset * 8;
  const sizes = Array.from({ length: count }, () => {
    const code = b.bits(3);
    return code ? [0, 1, 8, 16, 32, 64, 96, 128][code] : b.leb();
  });
  if (sizes.some((n) => !n || n > 1048576)) throw Error('INVALID_TIMELINE');
  let ids: number[];
  if (wide) {
    b.at = offset * 8 - Math.ceil((count * idBits) / 8) * 8;
    ids = Array.from({ length: count }, () => b.bits(idBits));
  } else ids = Array.from({ length: 32 }, (_, i) => i).filter((i) => (flag >>> i) & 1);
  b.at = start;
  const fields = new Map<number, Uint8Array>();
  ids.forEach((id, i) => {
    if (fields.has(id)) throw Error('INVALID_TIMELINE');
    fields.set(id, b.bytes(sizes[i]));
  });
  const bodyEnd = wide ? offset * 8 - Math.ceil((count * idBits) / 8) * 8 : offset * 8;
  if (b.at > bodyEnd) throw Error('INVALID_TIMELINE');
  return fields;
}
