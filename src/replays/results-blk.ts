// Standalone FAT BLK format: https://docs-wt-blk.flareflo.dev/wt_blk/blk/index.html
// Only scalar values needed for the scoreboard are decoded. Unsupported formats fail explicitly.
export type ResultBlock = {
  name: string;
  fields: Map<string, string | number | boolean>;
  children: ResultBlock[];
};
export function decodeResultsBlk(bytes: Uint8Array): ResultBlock {
  if (bytes.length > 524288 || bytes[0] !== 1) throw new Error('UNSUPPORTED_RESULTS');
  let cursor = 1;
  const take = (length: number) => {
    if (!Number.isSafeInteger(length) || length < 0 || cursor + length > bytes.length)
      throw new Error('INVALID_RESULTS');
    const part = bytes.subarray(cursor, cursor + length);
    cursor += length;
    return part;
  };
  const leb = () => {
    let value = 0;
    for (let shift = 0; shift <= 28; shift += 7) {
      const byte = take(1)[0];
      value += (byte & 127) * 2 ** shift;
      if (!(byte & 128)) return value;
    }
    throw new Error('INVALID_RESULTS');
  };
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const nameCount = leb();
  const nameBytes = take(leb());
  if (!nameCount || nameCount > 8192 || nameBytes.at(-1) !== 0) throw new Error('INVALID_RESULTS');
  const names = decoder.decode(nameBytes).split('\0');
  names.pop();
  if (names.length !== nameCount) throw new Error('INVALID_RESULTS');
  const blockCount = leb();
  const fieldCount = leb();
  if (!blockCount || blockCount > 8192 || fieldCount > 32768) throw new Error('INVALID_RESULTS');
  const payload = take(leb());
  const definitions = take(fieldCount * 8);
  const fields = new DataView(definitions.buffer, definitions.byteOffset, definitions.byteLength);
  const values = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const blocks: ResultBlock[] = [];
  const edges: { first: number; count: number }[] = [];
  let field = 0;
  for (let block = 0; block < blockCount; block++) {
    const name = leb();
    const count = leb();
    const childCount = leb();
    const first = childCount ? leb() : 0;
    if (
      (block && (!name || name > names.length)) ||
      field + count > fieldCount ||
      (childCount && (first <= block || first + childCount > blockCount))
    )
      throw new Error('INVALID_RESULTS');
    const result: ResultBlock = {
      name: block ? names[name - 1] : '',
      fields: new Map(),
      children: [],
    };
    for (let end = field + count; field < end; field++) {
      const at = field * 8;
      const nameId = fields.getUint32(at, true) & 0xffffff;
      const type = fields.getUint8(at + 3);
      const data = fields.getUint32(at + 4, true);
      if (nameId >= names.length || result.fields.has(names[nameId]))
        throw new Error('INVALID_RESULTS');
      let value: string | number | boolean | undefined;
      if (type === 1) {
        if (data >= 0x80000000) {
          value = names[data & 0x7fffffff];
          if (value === undefined) throw new Error('INVALID_RESULTS');
        } else {
          if (data >= payload.length) throw new Error('INVALID_RESULTS');
          const end = payload.indexOf(0, data);
          if (end < 0) throw new Error('INVALID_RESULTS');
          value = decoder.decode(payload.subarray(data, end));
        }
      } else if (type === 2) value = fields.getInt32(at + 4, true);
      else if (type === 3) value = fields.getFloat32(at + 4, true);
      else if (type === 9) value = data !== 0;
      else if (type === 12) {
        if (data + 8 > payload.length) throw new Error('INVALID_RESULTS');
        value = values.getBigInt64(data, true).toString();
      } else if (type < 4 || type > 11) throw new Error('INVALID_RESULTS');
      if (value !== undefined) result.fields.set(names[nameId], value);
    }
    blocks.push(result);
    edges.push({ first, count: childCount });
  }
  if (field !== fieldCount || cursor !== bytes.length) throw new Error('INVALID_RESULTS');
  const parents = new Uint8Array(blockCount);
  edges.forEach(({ first, count }, index) => {
    for (let child = first; child < first + count; child++) {
      if (parents[child]++) throw new Error('INVALID_RESULTS');
      blocks[index].children.push(blocks[child]);
    }
  });
  if (parents.subarray(1).some((n) => n !== 1)) throw new Error('INVALID_RESULTS');
  return blocks[0];
}
