import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';
const source = new URL('../extensions/replay-sync/', import.meta.url);
const local = [],
  central = [];
let offset = 0;
for (const file of readdirSync(source).sort()) {
  const name = Buffer.from(file),
    bytes = readFileSync(new URL(file, source)),
    crc = crc32(bytes);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0x800, 6);
  header.writeUInt16LE(33, 12);
  header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(bytes.length, 18);
  header.writeUInt32LE(bytes.length, 22);
  header.writeUInt16LE(name.length, 26);
  const directory = Buffer.alloc(46);
  directory.writeUInt32LE(0x02014b50);
  directory.writeUInt16LE(20, 4);
  directory.writeUInt16LE(20, 6);
  directory.writeUInt16LE(0x800, 8);
  directory.writeUInt16LE(33, 14);
  directory.writeUInt32LE(crc, 16);
  directory.writeUInt32LE(bytes.length, 20);
  directory.writeUInt32LE(bytes.length, 24);
  directory.writeUInt16LE(name.length, 28);
  directory.writeUInt32LE(offset, 42);
  local.push(header, name, bytes);
  central.push(directory, name);
  offset += header.length + name.length + bytes.length;
}
const end = Buffer.alloc(22),
  directory = Buffer.concat(central);
end.writeUInt32LE(0x06054b50);
end.writeUInt16LE(central.length / 2, 8);
end.writeUInt16LE(central.length / 2, 10);
end.writeUInt32LE(directory.length, 12);
end.writeUInt32LE(offset, 16);
mkdirSync(new URL('../Data/downloads/', import.meta.url), { recursive: true });
writeFileSync(
  new URL('../Data/downloads/replay-sync.zip', import.meta.url),
  Buffer.concat([...local, directory, end]),
);
