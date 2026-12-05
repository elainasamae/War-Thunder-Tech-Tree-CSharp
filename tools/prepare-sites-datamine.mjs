// Store complete JSON as gzip assets to fit Sites' 256 MiB expanded bundle limit.
import fs from 'node:fs/promises';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
const hosting = JSON.parse(await fs.readFile('.openai/hosting.json', 'utf8'));
if (hosting.project_id !== 'appgprj_6abe3a91a010819198ea928f11122812') throw Error('Wrong Sites checkout');
let count=0,total=0;
for (const kind of ['ammunition','vehicles','era']) {
  const root = path.resolve(`dist/client/datamine/${kind}`);
  const index = JSON.parse(await fs.readFile(path.join(root, 'index.json'), 'utf8'));
  if (!/^[a-f0-9]{40}$/.test(index.commit)) throw Error('Invalid snapshot path');
  const target = path.resolve(root, index.commit);
  if (!target.startsWith(root + path.sep)) throw Error('Unsafe output path');
  const source=path.resolve(`Data/datamine/${kind}/${index.commit}`);
  await fs.mkdir(target,{recursive:true});
  for (const file of await fs.readdir(source)) {
    if (!/^[a-f0-9]{24}\.json$/.test(file)) throw Error('Unexpected snapshot file');
    const original=await fs.readFile(path.join(source,file));
    const compressed=gzipSync(original,{level:9});
    if (!gunzipSync(compressed).equals(original)) throw Error('Compression changed source');
    await fs.writeFile(path.join(target,file+'.gz'),compressed);
    await fs.rm(path.join(target,file),{force:true});
    count++; total+=compressed.length;
  }
}
console.log(`Compressed ${count} JSON files, ${total} bytes; source originals and indexes retained.`);
