// Reads the damage-model collision meshes from a War Thunder vehicle resource pack
// (content/base/res/tanks/<id>.grp). Read-only, pure Node.js. The format follows the
// open-source Dagor Engine (BSD-3, github.com/GaijinEntertainment/DagorEngine):
//   gameRes/grpData.h            GRP2 pack: header, name map, resource table
//   collisionGameResLoad.cpp     collision stream v3 (label 0xACE50003, zstd block)
//   sharedInclude/gameRes/collResStream.h  header / node records
//   daBVH/bvhIO.cpp, dag_swBLAS_leaf.h     per-node quad-BLAS: vert21 verts + quad leaves
import fs from 'node:fs';
import zlib from 'node:zlib';

const COLLRES_LABEL = 0xace50000, COLLRES_VERSION = 3, ARRAYS = 11;
const A = { NODES: 0, AUTHORED_TM: 1, AUTHORED_ITM: 2, REL_GEOM_TMS: 3, NODE_BLAS: 4, TLAS: 5, PHYS_MAT_POOL: 6, CAPSULES: 7, CONVEX_PLANES: 8, NAMES: 9, MAT_NAMES: 10 };
// Element sizes on the wire for the arrays read verbatim (TMatrix = 4x3 floats, Capsule = 3 vec3 + r? see below).
const QUAD_LEAF_FLAG = 0x80000000, QUAD_O_BITS = 13, QUAD_BASE_MASK = 0xffffff, QUAD_FLIPA = 1 << 29, QUAD_FLIPB = 1 << 30;
const RAW_LEAF = 0xff, SHORT_LEAF = 0xfe, SHORT_LEAF_FLIP = 0xfd;
const BVH_IO_MAGIC = 0x694c4264; // 'dBLi' as a little-endian int32
export const NODE_TYPES = ['mesh', 'points', 'box', 'sphere', 'capsule', 'convex'];

class Reader {
  constructor(buf, pos = 0) { this.b = buf; this.p = pos; }
  u8() { return this.b[this.p++]; }
  u16() { const v = this.b.readUInt16LE(this.p); this.p += 2; return v; }
  i16() { const v = this.b.readInt16LE(this.p); this.p += 2; return v; }
  u32() { const v = this.b.readUInt32LE(this.p); this.p += 4; return v; }
  f32() { const v = this.b.readFloatLE(this.p); this.p += 4; return v; }
  f32s(n) { return Array.from({ length: n }, () => this.f32()); }
  bytes(n) { const v = this.b.subarray(this.p, this.p + n); this.p += n; return v; }
}
const sx13 = (v) => ((v << (32 - QUAD_O_BITS)) >> (32 - QUAD_O_BITS));

/** GRP2 pack directory: resource names with their class ids and file offsets. */
export function readGrp(buf) {
  if (buf.toString('latin1', 0, 4) !== 'GRP2') throw Error('not a GRP2 pack');
  const tab = (at) => ({ ofs: buf.readUInt32LE(at), count: buf.readUInt32LE(at + 4) }); // PatchableTab: offset, count, 8 pad bytes
  const names = tab(16), table = tab(32);
  const nameAt = (i) => { const o = buf.readInt32LE(names.ofs + i * 4); return o < 0 ? '' : buf.toString('latin1', o, buf.indexOf(0, o)); };
  const resources = [];
  for (let i = 0; i < table.count; i++) {
    const at = table.ofs + i * 12;
    resources.push({ classId: buf.readUInt32LE(at), offset: buf.readUInt32LE(at + 4), name: nameAt(buf.readUInt16LE(at + 8)) });
  }
  return resources;
}

/** Decodes one per-node quad-BLAS stream into triangles (resource space, metres). */
function readNodeMesh(r, frame) {
  const magic = r.b.readInt32LE(r.p);
  if (magic !== BVH_IO_MAGIC) throw Error(`bad BLAS magic 0x${(magic >>> 0).toString(16)}`);
  r.p += 4;
  const version = r.u16(); const vertStride = r.u8(); r.u8(); // leafSize
  r.u32(); // treeBytes (runtime size; the wire tree is variable-length)
  const vertCount = r.u32();
  r.f32s(6); // whole-BLAS box
  if (version >= 2) r.u32(); // io flags (edge flags follow the tree when set)
  const ioFlagsEdge = version >= 2 ? r.b.readUInt32LE(r.p - 4) & 1 : 0;
  const verts = r.bytes(vertCount * vertStride);
  const vertex = (i) => {
    const lo = verts.readUInt32LE(i * vertStride), hi = verts.readUInt32LE(i * vertStride + 4);
    const raw = (BigInt(hi) << 32n) | BigInt(lo);
    const q = [Number(raw & 0x1fffffn), Number((raw >> 21n) & 0x1fffffn), Number(raw >> 42n)];
    return q.map((v, k) => (v / 32) * frame.invScale[k] + frame.bmin[k]);
  };
  const tris = [];
  let leaves = 0;
  const emit = (a, b, c) => tris.push(...vertex(a), ...vertex(b), ...vertex(c));
  const leaf = (cc) => {
    let w0, w1, w2, w3;
    if (cc === SHORT_LEAF || cc === SHORT_LEAF_FLIP) { w0 = r.u32(); w1 = r.u32(); w2 = cc === SHORT_LEAF_FLIP ? QUAD_FLIPA : 0; w3 = 0; }
    else { w0 = r.u32(); w1 = r.u32(); w2 = r.u32(); w3 = r.u32(); }
    leaves++;
    if (cc === RAW_LEAF) return; // degenerate no-hit leaf
    const base = w1 & QUAD_BASE_MASK; // vertex index on the wire
    const o1 = sx13(w0), o2 = sx13(w0 >>> 13), o3 = sx13(((w0 >>> 26) & 0x1f) | ((w1 >>> 24) << 5));
    const deltaB = w2 & 0xffff, o1b = sx13(w2 >>> 16), o2b = sx13(w3), o3b = sx13(w3 >>> 13);
    const flipA = (w2 & QUAD_FLIPA) !== 0, flipB = (w2 & QUAD_FLIPB) !== 0;
    emit(base, base + o1, base + o2);
    if (o3 !== o2) emit(base + (flipA ? o2 : o1), base + (flipA ? o1 : o2), base + o3);
    if (o1b !== o2b) {
      const bb = base + deltaB;
      emit(bb, bb + o1b, bb + o2b);
      if (o3b !== o2b) emit(bb + (flipB ? o2b : o1b), bb + (flipB ? o1b : o2b), bb + o3b);
    }
  };
  // Pre-order forest; each record starts with a child count (1..252) or a leaf marker.
  const subtree = (depth) => {
    if (depth > 64) throw Error('BLAS too deep');
    const cc = r.u8();
    if (cc === 0 || cc === RAW_LEAF || cc === SHORT_LEAF || cc === SHORT_LEAF_FLIP) return leaf(cc);
    for (let i = 0; i < cc; i++) subtree(depth + 1);
  };
  // The forest has as many top-level subtrees as fit the face count; read until all faces are found.
  return { tris, vertCount, subtree, leavesRef: () => leaves, edgeFlags: ioFlagsEdge };
}

/**
 * Parses the `<model>_collision` resource of a pack (path or Buffer) into named nodes with triangle meshes.
 * Shared packs (tanks.grp) hold many models, so the vehicle's own resource is taken when the model is given;
 * otherwise the first collision resource, as in a one-vehicle pack.
 */
export function readCollision(file, model) {
  const buf = Buffer.isBuffer(file) ? file : fs.readFileSync(file);
  const all = readGrp(buf).filter((r) => r.name.endsWith('_collision'));
  const res = (model && all.find((r) => r.name === `${model}_collision`)) ?? all[0];
  if (!res) throw Error('no collision resource');
  const label = buf.readUInt32LE(res.offset);
  if ((label & 0xffff0000) >>> 0 !== COLLRES_LABEL || (label & 0xffff) !== COLLRES_VERSION) throw Error(`unsupported collision label 0x${label.toString(16)}`);
  // Block header: size in the low 30 bits, packing in the top two (1 zstd; small resources of shared packs are stored, 0).
  // The zstd frame magic decides, so a zstd block is read whatever its flag says.
  const block = buf.readUInt32LE(res.offset + 4), size = block & 0x3fffffff, packing = block >>> 30;
  const raw = buf.subarray(res.offset + 8, res.offset + 8 + size);
  const zstd = raw.length >= 4 && raw.readUInt32LE(0) === 0xfd2fb528;
  if (!zstd && packing !== 0) throw Error(`unsupported collision packing ${packing}`);
  const body = zstd ? zlib.zstdDecompressSync(raw) : raw;
  const r = new Reader(body);
  r.f32s(8); // bounding / bind spheres
  const bbox = r.f32s(6); r.f32(); r.u32();
  const counts = Array.from({ length: ARRAYS }, () => r.u32());
  const N = counts[A.NODES];
  r.bytes(N * 8); // bind records
  const nodes = [];
  for (let i = 0; i < N; i++) {
    const n = { nameOfs: r.u32(), indicesCount: r.u32(), behaviorFlags: r.u16(), physMatId: r.i16(), insideOfNode: r.u16(),
      capsuleOrPlanesOfs: r.u16(), planesCount: r.u16(), flags: r.u8(), type: r.u8(), bbox: r.f32s(6), radius: r.f32() };
    nodes.push(n);
  }
  const tm = [];
  for (let i = 0; i < counts[A.AUTHORED_TM]; i++) tm.push(r.f32s(12));
  r.bytes(counts[A.AUTHORED_ITM] * 48);
  r.bytes(counts[A.REL_GEOM_TMS] * 48);
  for (const n of nodes) {
    if (!n.indicesCount) continue;
    const frame = { scale: r.f32s(3), invScale: r.f32s(3), bmin: r.f32s(3) };
    const mesh = readNodeMesh(r, frame);
    // Top-level subtrees follow until the node's faces are complete.
    while (mesh.tris.length / 9 < n.indicesCount / 3) mesh.subtree(0);
    if (mesh.edgeFlags) r.bytes(mesh.leavesRef() * 2);
    if (mesh.tris.length / 9 !== n.indicesCount / 3) throw Error(`face count mismatch on node ${nodes.indexOf(n)}`);
    n.tris = mesh.tris;
  }
  // TLAS is never on the wire; the remaining arrays follow in order.
  r.bytes(counts[A.PHYS_MAT_POOL] * 2);
  r.bytes(counts[A.CAPSULES] * 28);
  r.bytes(counts[A.CONVEX_PLANES] * 16);
  const names = r.bytes(counts[A.NAMES]);
  const nameAt = (o) => (o ? names.toString('latin1', o, names.indexOf(0, o)) : '');
  return { bbox, nodes: nodes.map((n, i) => ({ name: nameAt(n.nameOfs), type: NODE_TYPES[n.type] ?? n.type, flags: n.flags, bbox: n.bbox, tm: tm[i], tris: n.tris ?? [] })) };
}
