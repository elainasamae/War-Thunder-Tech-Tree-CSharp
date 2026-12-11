import http from 'node:http';
import net from 'node:net';
import { pathToFileURL } from 'node:url';
import { SOURCE_HOSTS, publicAddresses } from './policy.mjs';

export function createConnectProxy({hosts=SOURCE_HOSTS, resolve=publicAddresses, connect=net.connect,
  maxConnections=96, connectTimeout=8000, idleTimeout=60000, maxLifetime=600000, log=()=>{}}={}) {
  const counters={accepted:0,denied:0,failed:0,active:0,bytesUp:0,bytesDown:0};
  const sockets=new Set();
  const server=http.createServer({headersTimeout:10000,requestTimeout:10000,maxHeaderSize:8192},
    (_req,res)=>{res.writeHead(405,{'Connection':'close'});res.end();});
  server.maxConnections=maxConnections+16;
  server.on('connection',s=>{sockets.add(s);s.setTimeout(10000,()=>s.destroy());s.on('close',()=>sockets.delete(s));});
  server.on('clientError',(_e,s)=>s.destroy());
  server.on('connect',async (req,client,head)=>{
    const match=/^([a-z0-9.-]+):443$/i.exec(req.url || '');
    const host=match?.[1].toLowerCase();
    const fail=(status)=>{if(!client.destroyed) client.end('HTTP/1.1 '+status+'\r\nConnection: close\r\n\r\n');};
    if(!host || !hosts.has(host) || net.isIP(host) || counters.active>=maxConnections){
      counters.denied++;fail('403 Forbidden');return;
    }
    counters.active++;let upstream;let finished=false;let established=false;
    const finish=()=>{if(finished)return;finished=true;clearTimeout(deadline);clearTimeout(lifetime);
      counters.active--;upstream?.destroy();client.destroy();
      log({event:'tunnel_closed',host,bytesUp:upstream?.bytesWritten||0,bytesDown:upstream?.bytesRead||0});};
    const deadline=setTimeout(()=>{counters.failed++;fail('504 Gateway Timeout');finish();},connectTimeout);
    const lifetime=setTimeout(finish,maxLifetime);
    client.on('error',finish);client.on('close',finish);
    try {
      const rows=await resolve(host);
      if(finished)return;
      // Resolve once, validate all answers, then connect the numeric address: no second DNS lookup.
      upstream=connect({host:rows[0].address,port:443,family:4});
      upstream.on('error',()=>{counters.failed++;if(!established)fail('502 Bad Gateway');finish();});
      upstream.on('close',finish);
      upstream.on('connect',()=>{
        if(finished)return;
        clearTimeout(deadline);established=true;counters.accepted++;
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        client.setTimeout(idleTimeout,finish);upstream.setTimeout(idleTimeout,finish);
        client.on('data',b=>{counters.bytesUp+=b.length;});upstream.on('data',b=>{counters.bytesDown+=b.length;});
        if(head.length){counters.bytesUp+=head.length;upstream.write(head);}
        client.pipe(upstream);upstream.pipe(client);
      });
    } catch {counters.failed++;fail('502 Bad Gateway');finish();}
  });
  return {server,counters,close:()=>{for(const s of sockets)s.destroy();return new Promise(r=>server.close(r));}};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const proxy=createConnectProxy({log:row=>console.log(JSON.stringify(row))});
  proxy.server.listen(3121,'127.0.0.1',()=>console.log(JSON.stringify({event:'download_proxy_ready',port:3121})));
  const timer=setInterval(()=>console.log(JSON.stringify({event:'download_proxy_status',...proxy.counters})),60000);timer.unref();
  for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{clearInterval(timer);void proxy.close();});
}
