import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parseYup,mapPackEntries,probeMapTexturePack,syncMapTexturePack} from '../tools/sync-map-texture-pack.mjs';
import {matchingMapTextureSource} from '../tools/datamine-auto-update.mjs';
const sha1=b=>createHash('sha1').update(b).digest('hex');
const bencode=v=>Buffer.isBuffer(v)?Buffer.concat([Buffer.from(v.length+':'),v]):typeof v==='string'?bencode(Buffer.from(v)):typeof v==='number'?Buffer.from('i'+v+'e'):Array.isArray(v)?Buffer.concat([Buffer.from('l'),...v.map(bencode),Buffer.from('e')]):Buffer.concat([Buffer.from('d'),...Object.entries(v).flatMap(([k,x])=>[bencode(k),bencode(x)]),Buffer.from('e')]);
const pack=Buffer.concat([Buffer.from('DxP2'),Buffer.alloc(60)]);
const base=['content','base','res','locations_maps.dxp.bin'];
const record=(parts=base)=>({length:pack.length,path:parts,sha1:Buffer.from(sha1(pack),'hex')});
const fixture=(files=[record()],version='2.61.0.17')=>bencode({info:{version,name:'a'.repeat(40),files}});

test('preflight waits for both the launcher and texture inventory before the build', async () => {
  const version = '2.61.0.17';
  const requested = [];
  let launcher = '2.61.0.16';
  let inventory = '2.61.0.16';
  const fetcher = async url => {
    const endpoint = new URL(url).pathname;
    requested.push(endpoint);
    if (endpoint.endsWith('get_version.php')) return new Response(launcher);
    assert.ok(endpoint.endsWith('get_yup.php'));
    return new Response(fixture([record()], inventory));
  };
  assert.equal(await matchingMapTextureSource(version, fetcher), null);
  assert.equal(requested.length, 1);
  launcher = version;
  assert.equal(await matchingMapTextureSource(version, fetcher), null);
  inventory = version;
  assert.equal((await matchingMapTextureSource(version, fetcher)).version, version);
});

test('YUP binary hashes round-trip and malformed or duplicate records fail closed',()=>{
  const parsed=parseYup(fixture());assert.equal(mapPackEntries(parsed,'2.61.0.17')[0].sha1,sha1(pack));
  assert.throws(()=>parseYup(Buffer.from('d1:ai1e1:ai2ee')),/Duplicate/);
  assert.throws(()=>parseYup(fixture().subarray(0,-1)),/Truncated/);
  assert.throws(()=>mapPackEntries(parsed,'2.61.0.18'),/versions differ/);
  assert.throws(()=>mapPackEntries(parseYup(fixture([record(),record()])), '2.61.0.17'),/exactly one/);
});
test('patch overrides follow base while unrelated high-res maps stay excluded',()=>{
  const parsed=parseYup(fixture([record(['patch',...base]),record(['content.hq','hq_tex','res','hq_tex_locations_maps.dxp.bin']),record()]));
  assert.deepEqual(mapPackEntries(parsed,'2.61.0.17').map(x=>x.file),[base.join('/'),'patch/'+base.join('/')]);
});
test('downloads use the manifest folder, validate SHA-1 and reuse verified cache',async()=>{
  const cacheDir=await fs.mkdtemp(path.join(os.tmpdir(),'wt-map-sync-'));let downloads=0,metadata=0;
  const fetcher=async(url,options)=>{
    if(url.endsWith('/get_yup.php')){metadata++;assert.equal(options.body,'proj=warthunder');return new Response(fixture());}
    if(url.endsWith('/cdn_conf.php'))return Response.json({status:'OK',project:'warthunder',tag:'production',seeds:[{url:'http://test.cdn.gaijin.net/content/',https:1}]});
    assert.equal(url,'https://test.cdn.gaijin.net/content/warthunder/2.61.0.17/'+ 'a'.repeat(40)+'/'+base.join('/'));
    // The seed ranking asks for one byte first; that is not a download of the pack.
    if(options?.headers?.Range==='bytes=0-0')return new Response('D',{status:206});
    downloads++;return new Response(pack);
  };
  try{
    const probe=await probeMapTexturePack({fetcher});
    const first=await syncMapTexturePack({version:'2.61.0.17',cacheDir,fetcher,probe});
    assert.equal(metadata,1);assert.equal(downloads,1);assert.equal(first.packs[0].sha1,sha1(pack));
    const second=await syncMapTexturePack({version:'2.61.0.17',cacheDir,fetcher,probe});
    assert.equal(downloads,1);assert.equal(second.fingerprint,first.fingerprint);
    await fs.writeFile(first.packs[0].path,Buffer.alloc(pack.length));
    await syncMapTexturePack({version:'2.61.0.17',cacheDir,fetcher,probe});assert.equal(downloads,2);
  }finally{await fs.rm(cacheDir,{recursive:true,force:true});}
});
test('failed integrity or mismatched versions never publish current metadata',async()=>{
  const cacheDir=await fs.mkdtemp(path.join(os.tmpdir(),'wt-map-sync-'));
  const fetcher=async url=>url.endsWith('/get_yup.php')?new Response(fixture()):url.endsWith('/cdn_conf.php')?Response.json({status:'OK',project:'warthunder',tag:'production',seeds:[{url:'https://test.cdn.gaijin.net/content/',https:1}]}):new Response(Buffer.alloc(64));
  try{
    await assert.rejects(syncMapTexturePack({version:'2.61.0.18',cacheDir,fetcher}),/versions differ/);
    await assert.rejects(syncMapTexturePack({version:'2.61.0.17',cacheDir,fetcher}),/integrity/);
    await assert.rejects(fs.stat(path.join(cacheDir,'current.json')),error=>error.code==='ENOENT');
    assert.equal((await fs.readdir(cacheDir)).length,0);
  }finally{await fs.rm(cacheDir,{recursive:true,force:true});}
});
