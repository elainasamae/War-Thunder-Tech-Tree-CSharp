// Pure-JS decoder for Oodle Leviathan streams (the 0x8C/0x0C blocks inside Dagor DxP2 texture
// packs). Follows the open structure of the ooz project (powzix/ooz): 256 KiB blocks, quanta with
// 128 KiB LZ chunks, entropy-coded byte arrays (memcpy, Huffman, tANS, RLE, recursive and
// multi-array) and Leviathan's LZ command/offset/length streams with literal modes 0–5.
//   import { decompress } from './oodle.mjs'; decompress(packedBytes, rawSize) → Uint8Array

const fail = (what) => { throw Error(`oodle: ${what}`); };
const clz = Math.clz32;

// MSB-first bit reader (ooz BitReader): `bits` holds the next bits at the top, `bitpos` is
// 24 minus the number of valid bits. Backward readers consume bytes from the end towards p_end.
class BitReader {
  constructor(buf, p, pEnd, backward = false) {
    this.buf = buf; this.p = p; this.pEnd = pEnd; this.back = backward;
    this.bits = 0; this.bitpos = 24;
    this.refill();
  }
  refill() {
    const { buf } = this;
    if (this.back) {
      while (this.bitpos > 0) {
        this.p--;
        this.bits = (this.bits | ((this.p >= this.pEnd ? buf[this.p] : 0) << this.bitpos)) >>> 0;
        this.bitpos -= 8;
      }
    } else {
      while (this.bitpos > 0) {
        this.bits = (this.bits | ((this.p < this.pEnd ? buf[this.p] : 0) << this.bitpos)) >>> 0;
        this.bitpos -= 8;
        this.p++;
      }
    }
  }
  bitNoRefill() { const r = this.bits >>> 31; this.bits = (this.bits << 1) >>> 0; this.bitpos++; return r; }
  bit() { this.refill(); return this.bitNoRefill(); }
  // n may be 0..32.
  bitsNoRefill(n) {
    if (n === 0) return 0;
    const r = this.bits >>> (32 - n);
    this.bits = n === 32 ? 0 : (this.bits << n) >>> 0;
    this.bitpos += n;
    return r;
  }
  moreThan24(n) {
    let r;
    if (n <= 24) r = this.bitsNoRefill(n);
    else { r = this.bitsNoRefill(24) * 2 ** (n - 24); this.refill(); r += this.bitsNoRefill(n - 24); }
    this.refill();
    return r;
  }
  distance(v) {
    let rv;
    if (v < 0xf0) {
      const n = (v >> 4) + 4;
      rv = ((((1 << n) | this.bitsNoRefill(n)) << 4) + (v & 15) - 248);
    } else {
      const n = v - 0xf0 + 4;
      rv = 8322816 + ((1 << n) | this.bitsNoRefill(n)) * 4096;
      this.refill();
      rv += this.bitsNoRefill(12);
    }
    this.refill();
    return rv;
  }
  length() {
    if (this.bits === 0) fail('length: no bits');
    let n = clz(this.bits);
    if (n > 12) fail('length: too long');
    this.bitsNoRefill(n);
    this.refill();
    const v = this.bitsNoRefill(n + 7) - 64;
    this.refill();
    return v;
  }
  // Byte position just after the last (partially) consumed byte.
  get pos() { return this.back ? this.p + ((24 - this.bitpos) >> 3) : this.p - ((24 - this.bitpos) >> 3); }
}

// MSB-first reader with a byte pointer and a bit offset into that byte (ooz BitReader2).
class BitReader2 {
  constructor(buf, p, pEnd, bitpos) { this.buf = buf; this.p = p; this.pEnd = pEnd; this.bitpos = bitpos; }
  bit() {
    if (this.p >= this.pEnd) fail('bitreader2 overrun');
    const r = (this.buf[this.p] >> (7 - this.bitpos)) & 1;
    if (++this.bitpos === 8) { this.bitpos = 0; this.p++; }
    return r;
  }
  static from(br) { return new BitReader2(br.buf, br.p - ((24 - br.bitpos + 7) >> 3), br.pEnd, (br.bitpos - 24) & 7); }
  // Hands the position back to a fresh BitReader.
  into(br) {
    br.bitpos = 24; br.p = this.p; br.bits = 0; br.refill();
    br.bits = (br.bits << this.bitpos) >>> 0; br.bitpos += this.bitpos;
  }
}

// Each value is the count of 0 bits before the next 1 bit.
function golombRiceLengths(out, count, br2) {
  for (let i = 0, run = 0; i < count;) {
    if (br2.bit()) { out[i++] = run; run = 0; } else run++;
  }
}
function golombRiceBits(out, count, bitcount, br2) {
  if (!bitcount) return;
  for (let i = 0; i < count; i++) {
    let v = out[i];
    for (let b = 0; b < bitcount; b++) v = (v << 1) | br2.bit();
    out[i] = v;
  }
}

function readFluff(br, numSymbols) {
  if (numSymbols === 256) return 0;
  let x = 257 - numSymbols;
  if (x > numSymbols) x = numSymbols;
  x *= 2;
  const y = 32 - clz(x - 1);
  const v = br.bits >>> (32 - y);
  const z = (1 << y) - x;
  if ((v >>> 1) >= z) { br.bitsNoRefill(y); return v - z; }
  br.bitsNoRefill(y - 1);
  return v >>> 1;
}

function convertToRanges(numSymbols, P, lens, at, br) {
  const ranges = [];
  let symIdx = 0;
  if (P & 1) {
    br.refill();
    const v = lens[at++];
    if (v >= 8) fail('range: bad space');
    symIdx = br.bitsNoRefill(v + 1) + (1 << (v + 1)) - 1;
  }
  let used = 0;
  for (let i = 0; i < P >> 1; i++) {
    br.refill();
    let v = lens[at];
    if (v >= 9) fail('range: bad count');
    const num = br.bitsNoRefill(v) + (1 << v);
    v = lens[at + 1];
    if (v >= 8) fail('range: bad space');
    const space = br.bitsNoRefill(v + 1) + (1 << (v + 1)) - 1;
    ranges.push([symIdx, num]);
    used += num;
    symIdx += num + space;
    at += 2;
  }
  if (symIdx >= 256 || used >= numSymbols || symIdx + numSymbols - used > 256) fail('range: overflow');
  ranges.push([symIdx, numSymbols - used]);
  return ranges;
}

// ---- Huffman ------------------------------------------------------------------------------------

const PREFIX_ORG = [0x0, 0x0, 0x2, 0x6, 0xe, 0x1e, 0x3e, 0x7e, 0xfe, 0x1fe, 0x2fe, 0x3fe];

function codeLengthsOld(br, syms, prefix) {
  if (br.bitNoRefill()) {
    let sym = 0, numSymbols = 0, avg = 32;
    const forced = br.bitsNoRefill(2);
    const thres = 2 ** (31 - (20 >>> forced));
    let skipZeros = br.bit();
    do {
      if (!skipZeros) {
        if (!(br.bits & 0xff000000)) fail('huff: zero run');
        sym += br.bitsNoRefill(2 * (clz(br.bits) + 1)) - 1;
        if (sym >= 256) break;
      }
      skipZeros = 0;
      br.refill();
      if (!(br.bits & 0xff000000)) fail('huff: run');
      let n = br.bitsNoRefill(2 * (clz(br.bits) + 1)) - 1;
      if (sym + n > 256) fail('huff: too many symbols');
      br.refill();
      numSymbols += n;
      do {
        if (br.bits < thres) fail('huff: gamma');
        const lz = clz(br.bits);
        const v = br.bitsNoRefill(lz + forced + 1) + ((lz - 1) * (1 << forced));
        const len = (-(v & 1) ^ (v >>> 1)) + ((avg + 2) >> 2);
        if (len < 1 || len > 11) fail('huff: code length');
        avg = len + ((3 * avg + 2) >> 2);
        br.refill();
        syms[prefix[len]++] = sym++;
      } while (--n);
    } while (sym !== 256);
    return numSymbols;
  }
  const numSymbols = br.bitsNoRefill(8);
  if (numSymbols === 0) fail('huff: no symbols');
  if (numSymbols === 1) { syms[0] = br.bitsNoRefill(8); return 1; }
  const lenBits = br.bitsNoRefill(3);
  if (lenBits > 4) fail('huff: sparse length bits');
  for (let i = 0; i < numSymbols; i++) {
    br.refill();
    const sym = br.bitsNoRefill(8);
    const len = br.bitsNoRefill(lenBits) + 1;
    if (len > 11) fail('huff: sparse code length');
    syms[prefix[len]++] = sym;
  }
  return numSymbols;
}

function codeLengthsNew(br, syms, prefix) {
  const forced = br.bitsNoRefill(2);
  const numSymbols = br.bitsNoRefill(8) + 1;
  const fluff = readFluff(br, numSymbols);
  const lens = new Uint8Array(512 + 16);
  const br2 = BitReader2.from(br);
  golombRiceLengths(lens, numSymbols + fluff, br2);
  golombRiceBits(lens, numSymbols, forced, br2);
  br2.into(br);
  let sum = 0x1e;
  for (let i = 0; i < numSymbols; i++) {
    let v = lens[i];
    v = -(v & 1) ^ (v >>> 1);
    const len = v + (sum >> 2) + 1;
    if (len < 1 || len > 11) fail('huff: new code length');
    lens[i] = len;
    sum += v;
  }
  const ranges = convertToRanges(numSymbols, fluff, lens, numSymbols, br);
  let k = 0;
  for (const [start, num] of ranges)
    for (let s = start; s < start + num; s++) syms[prefix[lens[k++]]++] = s;
  return numSymbols;
}

const REV11 = new Uint16Array(2048);
for (let i = 0; i < 2048; i++) {
  let r = 0;
  for (let b = 0; b < 11; b++) if (i & (1 << b)) r |= 1 << (10 - b);
  REV11[i] = r;
}

// LSB-first lookup: index = next 11 stream bits, first bit lowest.
function makeLut(prefix, syms) {
  const lens = new Uint8Array(2048), out = new Uint8Array(2048);
  let slot = 0;
  for (let len = 1; len <= 11; len++) {
    const start = PREFIX_ORG[len], count = prefix[len] - start, step = 1 << (11 - len);
    if (slot + count * step > 2048) fail('huff: oversubscribed');
    for (let j = 0; j < count; j++)
      for (let s = 0; s < step; s++, slot++) { lens[REV11[slot]] = len; out[REV11[slot]] = syms[start + j]; }
  }
  if (slot !== 2048) fail('huff: incomplete code');
  return { lens, syms: out };
}

// LSB-first stream over bytes, forward or backward.
class LsbStream {
  constructor(buf, p, step) { this.buf = buf; this.p = p; this.step = step; this.bits = 0; this.n = 0; this.used = 0; }
  peek() {
    while (this.n < 11) {
      const at = this.step > 0 ? this.p : this.p - 1;
      this.bits |= (this.buf[at] ?? 0) << this.n;
      this.n += 8; this.p += this.step;
    }
    return this.bits & 0x7ff;
  }
  skip(n) { this.bits >>>= n; this.n -= n; this.used += n; }
}

// Three interleaved streams: forward from src, backward from srcEnd, forward from srcMid.
function huffCore(buf, src, srcMid, srcEnd, out, o, oEnd, lut) {
  if (src > srcMid || srcMid > srcEnd) fail('huff: split');
  const streams = [new LsbStream(buf, src, 1), new LsbStream(buf, srcEnd, -1), new LsbStream(buf, srcMid, 1)];
  for (let i = 0; o < oEnd; o++, i = i === 2 ? 0 : i + 1) {
    const s = streams[i], k = s.peek();
    out[o] = lut.syms[k];
    s.skip(lut.lens[k]);
  }
  const bytes = (s) => (s.used + 7) >> 3;
  if (bytes(streams[0]) !== srcMid - src) fail('huff: stream 1 length');
  if (bytes(streams[1]) + bytes(streams[2]) !== srcEnd - srcMid) fail('huff: stream 2/3 length');
}

function decodeHuff(buf, src, srcSize, out, type) {
  const srcEnd = src + srcSize;
  const br = new BitReader(buf, src, srcEnd);
  const prefix = PREFIX_ORG.slice();
  const syms = new Uint8Array(1280);
  let numSyms;
  if (!br.bitNoRefill()) numSyms = codeLengthsOld(br, syms, prefix);
  else if (!br.bitNoRefill()) numSyms = codeLengthsNew(br, syms, prefix);
  else fail('huff: unknown code length format');
  if (numSyms < 1) fail('huff: no symbols');
  src = br.p - ((24 - br.bitpos) >> 3);
  if (numSyms === 1) { out.fill(syms[0]); return src - (srcEnd - srcSize); }
  const lut = makeLut(prefix, syms);
  const u16 = (p) => buf[p] | (buf[p + 1] << 8);
  if (type === 1) {
    if (src + 3 > srcEnd) fail('huff: short');
    const mid = u16(src);
    src += 2;
    huffCore(buf, src, src + mid, srcEnd, out, 0, out.length, lut);
  } else {
    if (src + 6 > srcEnd) fail('huff: short');
    const half = (out.length + 1) >> 1;
    const splitMid = buf[src] | (buf[src + 1] << 8) | (buf[src + 2] << 16);
    src += 3;
    if (splitMid > srcEnd - src) fail('huff: split');
    const srcMid = src + splitMid;
    const splitLeft = u16(src);
    src += 2;
    if (srcMid - src < splitLeft + 2 || srcEnd - srcMid < 3) fail('huff: split');
    const splitRight = u16(srcMid);
    if (srcEnd - (srcMid + 2) < splitRight + 2) fail('huff: split');
    huffCore(buf, src, src + splitLeft, srcMid, out, 0, half, lut);
    huffCore(buf, srcMid + 2, srcMid + 2 + splitRight, srcEnd, out, half, out.length, lut);
  }
  return srcSize;
}

// ---- tANS ---------------------------------------------------------------------------------------

function tansTable(br, lBits) {
  br.refill();
  const A = [], B = [];
  const L = 1 << lBits;
  if (br.bitNoRefill()) {
    const Q = br.bitsNoRefill(3);
    let numSymbols = br.bitsNoRefill(8) + 1;
    if (numSymbols < 2) fail('tans: symbols');
    const fluff = readFluff(br, numSymbols);
    const total = fluff + numSymbols;
    const rice = new Uint8Array(512 + 16);
    const br2 = BitReader2.from(br);
    golombRiceLengths(rice, total, br2);
    br2.into(br);
    const ranges = convertToRanges(numSymbols, fluff, rice, numSymbols, br);
    br.refill();
    let k = 0, average = 6, sum = 0;
    for (const [start, num] of ranges) {
      for (let symbol = start; symbol < start + num; symbol++) {
        br.refill();
        const extra = Q + rice[k++];
        if (extra > 15) fail('tans: extra bits');
        let v = br.bitsNoRefill(extra) + (1 << extra) - (1 << Q);
        const avgDiv4 = average >> 2;
        let limit = 2 * avgDiv4;
        if (v <= limit) v = avgDiv4 + (-(v & 1) ^ (v >>> 1));
        if (limit > v) limit = v;
        v += 1;
        average += limit - avgDiv4;
        if (v === 1) A.push(symbol); else B.push(symbol * 65536 + v);
        sum += v;
      }
    }
    if (sum !== L) fail('tans: weights');
  } else {
    const seen = new Uint8Array(256);
    let count = br.bitsNoRefill(3) + 1;
    const bitsPerSym = 32 - clz(lBits);
    const maxDeltaBits = br.bitsNoRefill(bitsPerSym);
    if (maxDeltaBits === 0 || maxDeltaBits > lBits) fail('tans: delta bits');
    let weight = 0, total = 0;
    do {
      br.refill();
      const sym = br.bitsNoRefill(8);
      if (seen[sym]) fail('tans: duplicate');
      weight += br.bitsNoRefill(maxDeltaBits);
      if (weight === 0) fail('tans: zero weight');
      seen[sym] = 1;
      if (weight === 1) A.push(sym); else B.push(sym * 65536 + weight);
      total += weight;
    } while (--count);
    br.refill();
    const sym = br.bitsNoRefill(8);
    if (seen[sym]) fail('tans: duplicate');
    if (L - total < weight || L - total <= 1) fail('tans: weights');
    B.push(sym * 65536 + (L - total));
    A.sort((a, b) => a - b);
    B.sort((a, b) => a - b);
  }
  return { A, B };
}

// Lookup entry per state: emit `symbol`, then next state = w + next `bits` stream bits.
function tansLut({ A, B }, lBits) {
  const L = 1 << lBits;
  const symbol = new Uint8Array(L), bits = new Uint8Array(L), w = new Uint32Array(L);
  const slotsLeft = L - A.length;
  const sa = slotsLeft >> 2;
  const ptr = [0, 0, 0, 0];
  let sb = sa + ((slotsLeft & 3) > 0 ? 1 : 0);
  ptr[1] = sb;
  sb += sa + ((slotsLeft & 3) > 1 ? 1 : 0);
  ptr[2] = sb;
  sb += sa + ((slotsLeft & 3) > 2 ? 1 : 0);
  ptr[3] = sb;
  for (let i = 0; i < A.length; i++) { symbol[slotsLeft + i] = A[i]; bits[slotsLeft + i] = lBits; }
  // A symbol of weight n owns states n..2n-1, spread over four interleaved runs of the table.
  const put = (slot, sym, state) => {
    const nb = lBits - (31 - clz(state));
    symbol[slot] = sym; bits[slot] = nb; w[slot] = (state << nb) & (L - 1);
  };
  let weightsSum = 0;
  for (const entry of B) {
    const weight = entry & 0xffff, sym = entry >>> 16;
    let state = weight;
    if (weight > 4) {
      for (let j = 0; j < 4; j++) {
        const Y = (weight + ((weightsSum - j - 1) & 3)) >> 2;
        for (let n = 0; n < Y; n++) put(ptr[j]++, sym, state++);
      }
    } else {
      let mask = ((1 << weight) - 1) << (weightsSum & 3);
      mask |= mask >> 4;
      for (let n = 0; n < weight; n++) {
        const idx = 31 - clz(mask & -mask);
        mask &= mask - 1;
        put(ptr[idx]++, sym, state++);
      }
    }
    weightsSum += weight;
  }
  return { symbol, bits, w };
}

class LsbBits {
  constructor(buf, p, step) { this.buf = buf; this.p = p; this.step = step; this.n = 0; this.cur = 0; this.used = 0; }
  read(n) {
    let v = 0, got = 0;
    while (got < n) {
      if (this.n === 0) { this.cur = this.buf[this.step > 0 ? this.p : this.p - 1] ?? 0; this.p += this.step; this.n = 8; }
      const take = Math.min(n - got, this.n);
      v |= ((this.cur >> (8 - this.n)) & ((1 << take) - 1)) << got;
      this.n -= take; got += take;
    }
    this.used += n;
    return v;
  }
}

function decodeTans(buf, src, srcSize, out) {
  if (srcSize < 8 || out.length < 5) fail('tans: short');
  const srcEnd = src + srcSize;
  const br = new BitReader(buf, src, srcEnd);
  if (br.bitNoRefill()) fail('tans: reserved bit');
  const lBits = br.bitsNoRefill(2) + 8;
  const table = tansTable(br, lBits);
  src = br.p - ((24 - br.bitpos) >> 3);
  if (src >= srcEnd) fail('tans: short');
  const lut = tansLut(table, lBits);
  // Five states; symbols alternate five at a time between the front and back bit streams.
  const f = new LsbBits(buf, src, 1), b = new LsbBits(buf, srcEnd, -1);
  const st = [f.read(lBits), b.read(lBits), f.read(lBits), b.read(lBits), f.read(lBits)];
  const n = out.length - 5;
  for (let k = 0; k < n; k++) {
    const i = k % 5, r = Math.floor(k / 5) & 1 ? b : f, s = st[i];
    out[k] = lut.symbol[s];
    st[i] = lut.w[s] + r.read(lut.bits[s]);
  }
  for (let i = 0; i < 5; i++) {
    if (st[i] > 255) fail('tans: final state');
    out[n + i] = st[i];
  }
  if (((f.used + 7) >> 3) + ((b.used + 7) >> 3) !== srcEnd - src) fail('tans: streams do not meet');
  return srcSize;
}

// ---- RLE ----------------------------------------------------------------------------------------

function decodeRle(buf, src, srcSize, out) {
  if (srcSize <= 1) {
    if (srcSize !== 1) fail('rle: empty');
    out.fill(buf[src]);
    return 1;
  }
  let cmds = buf, cp = src + 1, ce = src + srcSize;
  if (buf[src]) {
    const head = decodeBytes(buf, src, src + srcSize, 1 << 20);
    const tail = buf.subarray(src + head.used, src + srcSize);
    cmds = new Uint8Array(head.data.length + tail.length);
    cmds.set(head.data); cmds.set(tail, head.data.length);
    cp = 0; ce = cmds.length;
  }
  let o = 0, rleByte = 0;
  const end = out.length;
  const u16 = (p) => cmds[p] | (cmds[p + 1] << 8);
  while (cp < ce) {
    const cmd = cmds[ce - 1];
    if (cmd - 1 >= 0x2f || cmd === 0) {
      ce--;
      const copy = (-1 - cmd) & 0xf, rle = cmd >> 4;
      if (end - o < copy + rle || ce - cp < copy) fail('rle: overrun');
      out.set(cmds.subarray(cp, cp + copy), o); cp += copy; o += copy;
      out.fill(rleByte, o, o + rle); o += rle;
    } else if (cmd >= 0x10) {
      const data = u16(ce - 2) - 4096;
      ce -= 2;
      const copy = data & 0x3f, rle = data >> 6;
      if (end - o < copy + rle || ce - cp < copy) fail('rle: overrun');
      out.set(cmds.subarray(cp, cp + copy), o); cp += copy; o += copy;
      out.fill(rleByte, o, o + rle); o += rle;
    } else if (cmd === 1) {
      rleByte = cmds[cp++];
      ce--;
    } else if (cmd >= 9) {
      const rle = (u16(ce - 2) - 0x8ff) * 128;
      ce -= 2;
      if (end - o < rle) fail('rle: overrun');
      out.fill(rleByte, o, o + rle); o += rle;
    } else {
      const copy = (u16(ce - 2) - 511) * 64;
      ce -= 2;
      if (ce - cp < copy || end - o < copy) fail('rle: overrun');
      out.set(cmds.subarray(cp, cp + copy), o); cp += copy; o += copy;
    }
  }
  if (cp !== ce || o !== end) fail('rle: size');
  return srcSize;
}

// ---- Entropy-coded byte arrays ------------------------------------------------------------------

// Returns { data, used }.
function decodeBytes(buf, p, end, maxOut) {
  const start = p;
  if (end - p < 2) fail('bytes: short');
  const type = (buf[p] >> 4) & 7;
  if (type === 0) {
    let n;
    if (buf[p] >= 0x80) { n = ((buf[p] << 8) | buf[p + 1]) & 0xfff; p += 2; }
    else {
      if (end - p < 3) fail('bytes: short');
      n = (buf[p] << 16) | (buf[p + 1] << 8) | buf[p + 2];
      if (n & ~0x3ffff) fail('bytes: reserved bits');
      p += 3;
    }
    if (n > maxOut || end - p < n) fail('bytes: stored size');
    return { data: buf.subarray(p, p + n), used: p + n - start };
  }
  let srcSize, dstSize;
  if (buf[p] >= 0x80) {
    if (end - p < 3) fail('bytes: short');
    const bits = (buf[p] << 16) | (buf[p + 1] << 8) | buf[p + 2];
    srcSize = bits & 0x3ff;
    dstSize = srcSize + ((bits >> 10) & 0x3ff) + 1;
    p += 3;
  } else {
    if (end - p < 5) fail('bytes: short');
    const bits = ((buf[p + 1] << 24) | (buf[p + 2] << 16) | (buf[p + 3] << 8) | buf[p + 4]) >>> 0;
    srcSize = bits & 0x3ffff;
    dstSize = (((bits >>> 18) | (buf[p] << 14)) & 0x3ffff) + 1;
    if (srcSize >= dstSize) fail('bytes: sizes');
    p += 5;
  }
  if (end - p < srcSize || dstSize > maxOut) fail(`bytes: type ${type} size ${dstSize} > ${maxOut} or src ${srcSize} > ${end - p}`);
  const out = new Uint8Array(dstSize);
  let used;
  switch (type) {
    case 2: case 4: used = decodeHuff(buf, p, srcSize, out, type >> 1); break;
    case 5: used = decodeRecursive(buf, p, srcSize, out); break;
    case 3: used = decodeRle(buf, p, srcSize, out); break;
    case 1: used = decodeTans(buf, p, srcSize, out); break;
    default: fail(`bytes: unknown type ${type}`);
  }
  if (used !== srcSize) fail(`bytes: type ${type} used ${used} of ${srcSize}`);
  return { data: out, used: p + srcSize - start };
}

function decodeRecursive(buf, src, srcSize, out) {
  const end = src + srcSize;
  if (srcSize < 6) fail('recursive: short');
  let n = buf[src] & 0x7f;
  if (n < 2) fail('recursive: count');
  if (!(buf[src] & 0x80)) {
    let p = src + 1, o = 0;
    do {
      const r = decodeBytes(buf, p, end, out.length - o);
      out.set(r.data, o);
      o += r.data.length;
      p += r.used;
    } while (--n);
    if (o !== out.length) fail('recursive: size');
    return p - src;
  }
  const r = decodeMultiArray(buf, src, end, 1, out.length);
  if (r.total !== out.length) fail('recursive: multi size');
  out.set(r.arrays[0]);
  return r.used;
}

// Peeks the decoded size of the next byte array.
function blockSize(buf, p, end) {
  const type = (buf[p] >> 4) & 7;
  if (type === 0) {
    if (buf[p] >= 0x80) return ((buf[p] << 8) | buf[p + 1]) & 0xfff;
    return (buf[p] << 16) | (buf[p + 1] << 8) | buf[p + 2];
  }
  if (type >= 6) fail('blocksize: type');
  if (buf[p] >= 0x80) {
    const bits = (buf[p] << 16) | (buf[p + 1] << 8) | buf[p + 2];
    return (bits & 0x3ff) + ((bits >> 10) & 0x3ff) + 1;
  }
  const bits = ((buf[p + 1] << 24) | (buf[p + 2] << 16) | (buf[p + 3] << 8) | buf[p + 4]) >>> 0;
  return (((bits >>> 18) | (buf[p] << 14)) & 0x3ffff) + 1;
}

// Returns { arrays, total, used }.
function decodeMultiArray(buf, src, end, arrayCount, maxTotal) {
  const start = src;
  if (end - src < 4) fail('multi: short');
  let numInFile = buf[src++];
  if (!(numInFile & 0x80)) fail('multi: flag');
  numInFile &= 0x3f;
  if (numInFile === 0) {
    const arrays = [];
    let total = 0;
    for (let i = 0; i < arrayCount; i++) {
      const r = decodeBytes(buf, src, end, maxTotal - total);
      arrays.push(r.data);
      total += r.data.length;
      src += r.used;
    }
    return { arrays, total, used: src - start };
  }
  const entropy = [];
  let total = 0;
  for (let i = 0; i < numInFile; i++) {
    const r = decodeBytes(buf, src, end, 1 << 20);
    entropy.push({ data: r.data, at: 0 });
    total += r.data.length;
    src += r.used;
  }
  if (end - src < 3) fail('multi: short');
  const Q = buf[src] | (buf[src + 1] << 8);
  src += 2;
  const numIndexes = blockSize(buf, src, end);
  let numLens = numIndexes - arrayCount;
  if (numLens < 1) fail('multi: lens');
  let indexes, lenlog2;
  if (Q & 0x8000) {
    const r = decodeBytes(buf, src, end, numIndexes);
    if (r.data.length !== numIndexes) fail('multi: index count');
    src += r.used;
    indexes = new Uint8Array(numIndexes); lenlog2 = new Uint8Array(numIndexes);
    for (let i = 0; i < numIndexes; i++) { lenlog2[i] = r.data[i] >> 4; indexes[i] = r.data[i] & 15; }
    numLens = numIndexes;
  } else {
    const r = decodeBytes(buf, src, end, numIndexes);
    if (r.data.length !== numIndexes) fail('multi: index count');
    src += r.used;
    indexes = r.data;
    const l = decodeBytes(buf, src, end, numLens);
    if (l.data.length !== numLens) fail('multi: len count');
    src += l.used;
    lenlog2 = l.data;
    for (let i = 0; i < numLens; i++) if (lenlog2[i] > 16) fail('multi: lenlog2');
  }
  const complen = Q & 0x3fff;
  if (end - src < complen) fail('multi: varbits');
  // Interval lengths: lenlog2 bits under an implicit leading 1, MSB-first; even ones read from
  // the front of the varbits block, odd ones from its back.
  const f = new BitReader2(buf, src, src + complen, 0);
  const b = { p: src + complen, n: 0, cur: 0 };
  const backBit = () => {
    if (b.n === 0) { b.cur = buf[--b.p]; b.n = 8; }
    return (b.cur >> --b.n) & 1;
  };
  const intervals = new Array(numLens);
  for (let i = 0; i < numLens; i++) {
    const n = lenlog2[i];
    let v = 1;
    for (let k = 0; k < n; k++) v = v * 2 + (i & 1 ? backBit() : f.bit());
    intervals[i] = v;
  }
  if (indexes[numIndexes - 1]) fail('multi: last index');
  const arrays = [];
  let indi = 0, leni = 0, out = 0;
  const outBuf = new Uint8Array(total);
  const inc = (Q & 0x8000) ? 1 : 0;
  for (let a = 0; a < arrayCount; a++) {
    const begin = out;
    if (indi >= numIndexes) fail('multi: indexes');
    let source;
    while ((source = indexes[indi++]) !== 0) {
      if (source > numInFile) fail('multi: source');
      if (leni >= numLens) fail('multi: lens');
      const len = intervals[leni++];
      const e = entropy[source - 1];
      if (len > e.data.length - e.at || len > total - out) fail(`multi: interval ${len} > ${e.data.length - e.at}`);
      outBuf.set(e.data.subarray(e.at, e.at + len), out);
      e.at += len; out += len;
    }
    leni += inc;
    arrays.push(outBuf.subarray(begin, out));
  }
  if (indi !== numIndexes || leni !== numLens) fail('multi: leftover');
  for (const e of entropy) if (e.at !== e.data.length) fail('multi: unused data');
  return { arrays, total: out, used: src + complen - start };
}

// ---- Leviathan LZ -------------------------------------------------------------------------------

function unpackOffsets(buf, src, srcEnd, packedOffs, packedOffsExtra, scale, packedLens) {
  const a = new BitReader(buf, src, srcEnd);
  const b = new BitReader(buf, srcEnd, src, true);
  if (b.bits < 0x2000) fail('offsets: header');
  let n = clz(b.bits);
  b.bitsNoRefill(n);
  b.refill();
  n++;
  const u32Count = b.bitsNoRefill(n) - 1;
  b.refill();
  const offs = new Int32Array(packedOffs.length);
  if (scale === 0) {
    for (let i = 0; i < packedOffs.length; i++) offs[i] = -(i & 1 ? b : a).distance(packedOffs[i]);
  } else {
    for (let i = 0; i < packedOffs.length; i++) {
      const cmd = packedOffs[i];
      if ((cmd >> 3) > 26) fail('offsets: scaled');
      const v = ((8 + (cmd & 7)) * 2 ** (cmd >> 3)) + (i & 1 ? b : a).moreThan24(cmd >> 3);
      offs[i] = 8 - v;
    }
    if (scale !== 1) for (let i = 0; i < offs.length; i++) offs[i] = scale * offs[i] - packedOffsExtra[i];
  }
  if (u32Count > 512) fail('offsets: long lengths');
  const u32 = new Array(u32Count);
  for (let i = 0; i < u32Count; i++) u32[i] = (i & 1 ? b : a).length();
  if (a.pos !== b.pos) fail(`offsets: streams do not meet (${a.pos} vs ${b.pos})`);
  const lens = new Int32Array(packedLens.length);
  let k = 0;
  for (let i = 0; i < packedLens.length; i++) {
    let v = packedLens[i];
    if (v === 255) { if (k >= u32Count) fail('lengths: missing'); v = u32[k++] + 255; }
    lens[i] = v + 3;
  }
  if (k !== u32Count) fail('lengths: unused');
  return { offs, lens };
}

function readLzTable(mode, buf, src, srcEnd, dst, chunk, size, offset) {
  if (mode > 5) fail(`lz: mode ${mode}`);
  if (srcEnd - src < 13) fail('lz: short');
  if (offset === 0) { dst.set(buf.subarray(src, src + 8), chunk); src += 8; }
  let scale = 0, packedOffs, packedExtra = null;
  const offsLimit = Math.floor(size / 3);
  if (buf[src] & 0x80) { scale = buf[src] - 127; src++; }
  let r = decodeBytes(buf, src, srcEnd, offsLimit);
  packedOffs = r.data; src += r.used;
  if (scale && scale !== 1) {
    r = decodeBytes(buf, src, srcEnd, offsLimit);
    if (r.data.length !== packedOffs.length) fail('lz: extra offsets');
    packedExtra = r.data; src += r.used;
  }
  r = decodeBytes(buf, src, srcEnd, Math.floor(size / 5));
  const packedLens = r.data; src += r.used;
  let lits;
  if (mode <= 1) {
    r = decodeBytes(buf, src, srcEnd, size);
    lits = [r.data]; src += r.used;
  } else {
    const count = mode === 2 ? 2 : mode === 3 ? 4 : 16;
    const m = decodeMultiArray(buf, src, srcEnd, count, size);
    lits = m.arrays; src += m.used;
  }
  if (src >= srcEnd) fail('lz: no commands');
  let cmds, multiCmds = null;
  if (!(buf[src] & 0x80)) {
    r = decodeBytes(buf, src, srcEnd, size);
    cmds = r.data; src += r.used;
  } else {
    if (buf[src] !== 0x83) fail('lz: multi command flag');
    src++;
    const m = decodeMultiArray(buf, src, srcEnd, 8, size);
    multiCmds = m.arrays; src += m.used;
  }
  const { offs, lens } = unpackOffsets(buf, src, srcEnd, packedOffs, packedExtra, scale, packedLens);
  return { lits, cmds, multiCmds, offs, lens };
}

function processLz(mode, t, dst, chunk, size, offset) {
  const end = chunk + size;
  let d = chunk + (offset === 0 ? 8 : 0);
  const recent = [-8, -8, -8, -8, -8, -8, -8];
  let last = -8;
  let offsAt = 0, lenAt = 0, lenEnd = t.lens.length;
  const lens = t.lens;
  // Literal streams with read cursors.
  const lit = t.lits.map((data) => ({ data, at: 0 }));
  const next = (s) => {
    if (s.at >= s.data.length) fail('lz: literal stream exhausted');
    return s.data[s.at++];
  };
  const copyLits = (n) => {
    switch (mode) {
      case 0: for (let i = 0; i < n; i++, d++) dst[d] = next(lit[0]) + dst[d + last]; break;
      case 1: for (let i = 0; i < n; i++, d++) dst[d] = next(lit[0]); break;
      case 2:
        if (n === 0) return;
        dst[d] = next(lit[1]) + dst[d + last]; d++;
        for (let i = 1; i < n; i++, d++) dst[d] = next(lit[0]) + dst[d + last];
        break;
      case 3: for (let i = 0; i < n; i++, d++) dst[d] = next(lit[(d - chunk) & 3]) + dst[d + last]; break;
      case 4: for (let i = 0; i < n; i++, d++) dst[d] = next(lit[dst[d - 1] >> 4]); break;
      case 5: for (let i = 0; i < n; i++, d++) dst[d] = next(lit[(d - chunk) & 15]) + dst[d + last]; break;
    }
  };
  // Commands: one stream, or eight chosen by output position & 7.
  let cmdLeft, cmdStreams;
  if (t.multiCmds) {
    cmdStreams = t.multiCmds.map((data) => ({ data, at: 0 }));
    cmdLeft = cmdStreams.reduce((s, c) => s + c.data.length, 0);
  } else {
    cmdStreams = [{ data: t.cmds, at: 0 }];
    cmdLeft = t.cmds.length;
  }
  while (cmdLeft-- > 0) {
    const cs = t.multiCmds ? cmdStreams[(d - chunk) & 7] : cmdStreams[0];
    const cmd = next(cs);
    const offsIndex = cmd >> 5;
    let matchlen = (cmd & 7) + 2;
    let litlen = (cmd >> 3) & 3;
    if (litlen === 3) {
      if (lenAt >= lenEnd) fail('lz: length stream empty');
      litlen = lens[lenAt++] & 0xffffff;
    }
    if (mode === 2 && litlen === 0 && (cmd & 0x18)) fail('lz: lamsub');
    if (d + litlen > end) fail('lz: literals overrun');
    copyLits(litlen);
    if (offsIndex === 7) {
      if (offsAt >= t.offs.length) fail('lz: offset stream empty');
      last = t.offs[offsAt++];
      recent.pop();
    } else {
      last = recent[offsIndex];
      recent.splice(offsIndex, 1);
    }
    recent.unshift(last);
    if (-last > d) fail('lz: offset out of range');
    if (matchlen === 9) {
      if (lenAt >= lenEnd) fail('lz: length stream empty');
      matchlen = lens[--lenEnd] + 6;
    }
    if (d + matchlen > end) fail('lz: match overrun');
    for (let i = 0; i < matchlen; i++, d++) dst[d] = dst[d + last];
  }
  if (offsAt !== t.offs.length || lenAt !== lenEnd) fail(`lz: unused streams (offs ${offsAt}/${t.offs.length}, lens ${lenAt}/${lenEnd})`);
  if (d < end) {
    copyLits(end - d);
  } else if (d !== end) fail('lz: overrun');
}

function leviathanQuantum(buf, src, srcEnd, dst, d, dEnd) {
  const start = src;
  while (d < dEnd) {
    const count = Math.min(dEnd - d, 0x20000);
    if (srcEnd - src < 4) fail('quantum: short');
    const hdr = (buf[src] << 16) | (buf[src + 1] << 8) | buf[src + 2];
    if (!(hdr & 0x800000)) {
      const r = decodeBytes(buf, src, srcEnd, count);
      if (r.data.length !== count) fail('quantum: stored size');
      dst.set(r.data, d);
      src += r.used;
    } else {
      src += 3;
      const used = hdr & 0x7ffff, mode = (hdr >> 19) & 15;
      if (srcEnd - src < used) fail('quantum: chunk size');
      if (used < count) {
        const t = readLzTable(mode, buf, src, src + used, dst, d, count, d);
        processLz(mode, t, dst, d, count, d);
      } else if (used > count || mode !== 0) fail('quantum: raw chunk');
      else dst.set(buf.subarray(src, src + count), d);
      src += used;
    }
    d += count;
  }
  return src - start;
}

export function decompress(src, size) {
  const dst = new Uint8Array(size);
  let s = 0, d = 0, type = -1, uncompressed = false, checksums = false;
  while (d < size) {
    if ((d & 0x3ffff) === 0) {
      const b0 = src[s], b1 = src[s + 1];
      if ((b0 & 15) !== 12 || ((b0 >> 4) & 3) !== 0) fail('block header');
      uncompressed = !!((b0 >> 6) & 1);
      type = b1 & 0x7f;
      checksums = !!(b1 >> 7);
      s += 2;
    }
    if (type !== 12) fail(`decoder type ${type} not supported`);
    const count = Math.min(0x40000, size - d);
    if (uncompressed) { dst.set(src.subarray(s, s + count), d); s += count; d += count; continue; }
    const v = (src[s] << 16) | (src[s + 1] << 8) | src[s + 2];
    const qsize = v & 0x3ffff;
    if (qsize === 0x3ffff) {
      if ((v >> 18) !== 1) fail('quantum header');
      dst.fill(src[s + 3], d, d + count);
      s += 4; d += count;
      continue;
    }
    const csize = qsize + 1;
    s += checksums ? 6 : 3;
    if (csize > count) fail('quantum size');
    if (csize === count) dst.set(src.subarray(s, s + count), d);
    else {
      const n = leviathanQuantum(src, s, s + csize, dst, d, d + count);
      if (n !== csize) fail(`quantum used ${n} of ${csize}`);
    }
    s += csize; d += count;
  }
  return dst;
}
