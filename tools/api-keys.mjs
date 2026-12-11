// Manage the API keys of programs calling the site's /api/ endpoints (see src/self-host/api-keys.ts).
//   node tools/api-keys.mjs add <name> [--out FILE]   new key; shown once (or written to FILE, mode 600)
//   node tools/api-keys.mjs list                       ids, names, dates (never the keys)
//   node tools/api-keys.mjs disable <id>               stop a key
// Only the SHA-256 of a key is stored. File: API_KEYS_FILE (default /var/lib/wt-site/api-keys.json),
// which the site service re-reads when it changes.
import { createHash, randomBytes } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';

const file = process.env.API_KEYS_FILE || '/var/lib/wt-site/api-keys.json';
const load = async () => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return { keys: [] };
    throw error;
  }
};
const save = async (data) => {
  await writeFile(`${file}.tmp`, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  await rename(`${file}.tmp`, file);
};
const [command, ...args] = process.argv.slice(2);
const data = await load();
if (command === 'add') {
  const outAt = args.indexOf('--out');
  const out = outAt < 0 ? null : args.splice(outAt, 2)[1];
  const name = args.join(' ').trim();
  if (!name) throw new Error('usage: api-keys.mjs add <name> [--out FILE]');
  const key = `wtk_${randomBytes(24).toString('base64url')}`;
  const id = randomBytes(4).toString('hex');
  data.keys.push({ id, name, hash: createHash('sha256').update(key).digest('hex'), created: new Date().toISOString() });
  await save(data);
  if (out) {
    await writeFile(out, key + '\n', { mode: 0o600 });
    console.log(`added ${id} (${name}); key written to ${out}`);
  } else console.log(`added ${id} (${name}): ${key}\nThe key is not stored; keep it now.`);
} else if (command === 'list') {
  for (const k of data.keys) console.log(`${k.id}  ${k.disabled ? 'disabled' : 'active  '}  ${k.created ?? ''}  ${k.name}`);
} else if (command === 'disable') {
  const key = data.keys.find((k) => k.id === args[0]);
  if (!key) throw new Error(`no key ${args[0]}`);
  key.disabled = true;
  key.disabledAt = new Date().toISOString();
  await save(data);
  console.log(`disabled ${key.id} (${key.name})`);
} else throw new Error('usage: api-keys.mjs add <name> [--out FILE] | list | disable <id>');
