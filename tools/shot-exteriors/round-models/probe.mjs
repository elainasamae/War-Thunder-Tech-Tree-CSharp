// Reads only the headers of YUP .grp / .dxp.bin packs and writes name -> pack indexes.
import fs from 'node:fs';
import { parseYup } from '/opt/wt-datamine-update/tools/sync-map-texture-pack.mjs';
const m = parseYup(fs.readFileSync('/var/lib/wt-datamine-update/map-textures/warthunder-2.61.0.64.yup'));
const version = String(m.info.version), folder = String(m.info.name);
const all = m.info.files.filter(r => r.sha1).map(r => ({ file: Array.isArray(r.path) ? r.path.map(String).join('/') : String(r.path), size: r.length, sha1: Buffer.from(r.sha1).toString('hex') }));
const conf = JSON.parse(await (await fetch('https://yupmaster.gaijinent.com/launcher/cdn_conf.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'proj=warthunder' })).text());
const seeds = [...new Set(conf.seeds.filter(s => s.https === 1).map(s => { const u = new URL(s.url); u.protocol = 'https:'; return u.href.replace(/\/?$/, '/'); }))].slice(0, 4);
const cached = JSON.parse(fs.readFileSync('/var/lib/wt-datamine-update/shot-models/grp-headers.json'));
async function range(file, from, to) {
  for (let i = 0; i < 8; i++) {
    const seed = seeds[i % seeds.length];
    try {
      const r = await fetch(`${seed}warthunder/${version}/${folder}/${file}`, { headers: { Range: `bytes=${from}-${to}` }, signal: AbortSignal.timeout(30000) });
      if (r.status === 206 || r.status === 200) return Buffer.from(await r.arrayBuffer()).subarray(0, to - from + 1);
    } catch {}
  }
  throw Error('range failed ' + file);
}
const names = (buf) => [...buf.toString('latin1').matchAll(/[A-Za-z0-9_\-$]{3,}(?=\0)/g)].map(x => x[0]);
const grps = all.filter(f => /\.grp$/.test(f.file));
const dxps = all.filter(f => /^(patch\/)?content\/base\/res\/(tanks|aircrafts|equipment)?\/?[^/]*\.dxp\.bin$/.test(f.file) || /^(patch\/)?content\/base\/res\/[^/]+\.dxp\.bin$/.test(f.file));
const out = { grp: {}, dxp: {} };
let todo = [];
for (const f of grps) { if (cached[f.sha1]) out.grp[f.file] = cached[f.sha1]; else todo.push(['grp', f]); }
for (const f of dxps) todo.push(['dxp', f]);
console.log('grp', grps.length, 'uncached', todo.filter(t => t[0] === 'grp').length, 'dxp', dxps.length);
let done = 0;
async function worker() {
  while (todo.length) {
    const [kind, f] = todo.shift();
    try {
      const head = await range(f.file, 0, 15);
      const size = kind === 'grp' ? head.readUInt32LE(8) : head.readUInt32LE(12);
      if (size > 16e6) continue;
      const body = await range(f.file, 16, 16 + size - 1);
      out[kind][f.file] = kind === 'grp' ? names(body) : [...body.toString('latin1').matchAll(/[\x21-\x7e]{3,}(?=\0)/g)].map(x => x[0].split('*')[0]);
    } catch (e) { console.log('fail', f.file, e.message); }
    if (++done % 200 === 0) console.log('probed', done);
  }
}
await Promise.all(Array.from({ length: 12 }, worker));
fs.writeFileSync('index.json', JSON.stringify(out));
console.log('grp packs', Object.keys(out.grp).length, 'dxp packs', Object.keys(out.dxp).length);
