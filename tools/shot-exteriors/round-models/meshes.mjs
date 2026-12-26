import fs from 'node:fs';
const C='/var/www/war-thunder-tech-tree/current';
const att=JSON.parse(fs.readFileSync('attackers.json'));
const ai=JSON.parse(fs.readFileSync(C+'/datamine/ammunition/index.json'));
const loaded=new Set(fs.readFileSync('loaded.txt','utf8').trim().split('\n').map(f=>f.replace(/-[0-9a-f]{12}\.glb$/,'')));
const keys=new Map();for(const a of att.attackers)for(const s of a.shells)if(s.bullet)(keys.get(s.bullet)??keys.set(s.bullet,[]).get(s.bullet)).push(s.family+':'+s.type);
const docs=new Map();const out={};const fields={};
for(const e of ai.entries){
  let raw=docs.get(e.detailUrl)??docs.set(e.detailUrl,JSON.parse(fs.readFileSync(C+e.detailUrl))).get(e.detailUrl);
  for(const k of e.path)raw=raw?.[k];
  if(Array.isArray(raw))raw=raw.find(b=>b?.bulletName===e.bulletName)??raw[0];
  if(!raw||typeof raw!=='object')continue;
  const rocket=raw.rocket??{};const b={...raw,...rocket};
  const v=b.speed??b.endSpeed??b.startSpeed;const key=e.bulletName+'@'+v;
  if(!keys.has(key)||out[key])continue;
  const sab=(raw.sabot??{}).modelName??'';
  const m={mesh:rocket.mesh??raw.mesh,model:raw.modelName,gbuf:raw.gbufferModelName,sabot:sab||undefined,shell:raw.shellAnimation};
  out[key]=m;for(const[k,v]of Object.entries(m))if(v)fields[k]=(fields[k]??0)+1;
}
const missing=[...keys.keys()].filter(k=>!out[k]);
console.log('keys',keys.size,'resolved',Object.keys(out).length,'missing',missing.length,fields);
const name=m=>m.mesh??m.model??m.gbuf;
let hit=0,miss=[];for(const[k,m]of Object.entries(out)){const n=name(m);if(n&&loaded.has(n))hit++;else miss.push([k,n,keys.get(k)[0]])}
console.log('model in loaded',hit);const byFam={};for(const[k,n,f]of miss){const fam=f.split(':')[0];byFam[fam]=(byFam[fam]??0)+1}console.log('not loaded by family',byFam);
console.log(miss.filter(([,,f])=>/SAM|ATGM|^he:R/.test(f)).map(x=>x.join(' ')).join('\n'));
console.log('--- sample shells:',miss.filter(([,,f])=>!/SAM|ATGM/.test(f)).slice(0,15).map(x=>x.join(' ')).join('\n'));
fs.writeFileSync('meshes.json',JSON.stringify(out));
