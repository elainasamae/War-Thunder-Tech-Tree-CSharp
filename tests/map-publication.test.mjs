import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {installSiteData} from '../tools/datamine-auto-update.mjs';
test('map publication keeps old open-page images and new hashed images, removes older unreferenced maps',async()=>{
const root=await fs.mkdtemp(path.join(os.tmpdir(),'wt-map-publish-'));const work=path.join(root,'work'),release=path.join(root,'release');
try{
for(const dir of [work+'/Data/maps/ground',work+'/Data/maps/air',release+'/maps/ground',release+'/maps/air'])await fs.mkdir(dir,{recursive:true});
for(const [name,value] of Object.entries({'maps/ground.json':{maps:[{image:'/maps/ground/old.webp'}]},'maps/air-sim.json':{maps:[{image:'/maps/air/retained.webp'}]},'maps/air-replay.json':{maps:[{image:'/maps/air/replay-only.webp'}]}}))await fs.writeFile(release+'/'+name,JSON.stringify(value));
for(const file of ['ground/old.webp','ground/obsolete.webp','air/retained.webp','air/replay-only.webp'])await fs.writeFile(release+'/maps/'+file,'old');
await fs.writeFile(work+'/Data/maps/ground.json',JSON.stringify({maps:[{image:'/maps/ground/new-1234567890abcdef.webp'}]}));await fs.writeFile(work+'/Data/maps/ground/new-1234567890abcdef.webp','new');
await installSiteData(work,release,{files:['maps/ground.json'],assets:['maps/ground']});
assert.equal(await fs.readFile(release+'/maps/ground/new-1234567890abcdef.webp','utf8'),'new');assert.equal(await fs.readFile(release+'/maps/ground/old.webp','utf8'),'old');assert.equal(await fs.readFile(release+'/maps/air/retained.webp','utf8'),'old');await assert.rejects(fs.access(release+'/maps/ground/obsolete.webp'));
assert.equal(await fs.readFile(release+'/maps/air/replay-only.webp','utf8'),'old');
}finally{await fs.rm(root,{recursive:true,force:true});}
});
