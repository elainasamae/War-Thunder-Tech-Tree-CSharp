import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import worker from '../src/replays/worker';
test('compressed datamine JSON preserves bytes and plain assets retain precedence without external reads',async()=>{
  const path='/datamine/vehicles/277035c4005078f5d142ec6717e416bbb2300fd4/25680582e3c79e3025ce38de.json';
  const bytes=gzipSync(Buffer.from('{"mass":123,"zero":0,"array":[false,2]}'));
  const seen:string[]=[];
  const env={ASSETS:{fetch:async(request:Request)=>{seen.push(new URL(request.url).pathname);return new URL(request.url).pathname===path+'.gz'?new Response(bytes):new Response('Not found',{status:404});}}};
  const original=globalThis.fetch;
  globalThis.fetch=async()=>{throw Error('External fetch must not be used');};
  try {
    const response=await worker.fetch(new Request('https://example.test'+path),env);
    assert.equal(response.status,200);assert.equal(response.headers.get('content-encoding'),null);
    assert.equal(await response.text(),'{"mass":123,"zero":0,"array":[false,2]}');
    assert.deepEqual(seen,[path,path+'.gz']);
    for(const request of [new Request('https://example.test'+path,{method:'POST'}),new Request('https://example.test/datamine/vehicles/index.json'),new Request('https://example.test/datamine/vehicles/invalid/25680582e3c79e3025ce38de.json')]){
      seen.length=0;assert.equal((await worker.fetch(request,env)).status,404);assert.equal(seen.length,1);
    }
    const plain=await worker.fetch(new Request('https://example.test'+path),{ASSETS:{fetch:async()=>Response.json({mass:456})}});
    assert.deepEqual(await plain.json(),{mass:456});
  }finally{globalThis.fetch=original;}
});
