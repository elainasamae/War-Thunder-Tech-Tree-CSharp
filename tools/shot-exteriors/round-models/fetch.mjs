// Usage: node fetch.mjs <outdir> <logical file>...   downloads YUP files (patch/ preferred), verifying SHA-1.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { parseYup } from '/opt/wt-datamine-update/tools/sync-map-texture-pack.mjs';
const m = parseYup(fs.readFileSync('/var/lib/wt-datamine-update/map-textures/warthunder-2.61.0.64.yup'));
const files = new Map(m.info.files.filter(r => r.sha1).map(r => [(Array.isArray(r.path) ? r.path.map(String).join('/') : String(r.path)), r]));
const version = String(m.info.version), folder = String(m.info.name);
const MASTER = 'https://yupmaster.gaijinent.com';
const conf = JSON.parse(await (await fetch(MASTER + '/launcher/cdn_conf.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'proj=warthunder' })).text());
const seeds = [...new Set(conf.seeds.filter(s => s.https === 1).map(s => { const u = new URL(s.url); u.protocol = 'https:'; return u.href.replace(/\/?$/, '/'); }))];
const [out, ...want] = process.argv.slice(2);
for (const logical of want) {
  for (const file of [ 'patch/' + logical, logical ]) {
    const r = files.get(file); if (!r) continue;
    let ok = false;
    for (const seed of seeds.slice(0, 6)) {
      try {
        const res = await fetch(`${seed}warthunder/${version}/${folder}/${file}`, { signal: AbortSignal.timeout(300000) });
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length !== r.length || crypto.createHash('sha1').update(buf).digest('hex') !== Buffer.from(r.sha1).toString('hex')) continue;
        fs.mkdirSync(path.join(out, path.dirname(file)), { recursive: true });
        fs.writeFileSync(path.join(out, file), buf); ok = true; console.log('ok', file, buf.length); break;
      } catch (e) { }
    }
    if (!ok) console.log('FAIL', file);
  }
}
