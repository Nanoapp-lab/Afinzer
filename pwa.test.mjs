import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const read=path=>readFile(new URL(path,import.meta.url),'utf8');
const m=JSON.parse(await read('./manifest.webmanifest'));
assert.equal(m.name,'Afinzer');assert.equal(m.display,'standalone');assert.deepEqual(m.icons.map(x=>x.sizes),['192x192','512x512']);
for(const path of ['index.html','app.html','entrar.html','cadastro.html','conta.html','baixar.html','recuperar-senha.html','redefinir-senha.html']){
 const html=await read('./'+path);assert.ok(html.includes('href="/manifest.webmanifest"'),path);assert.ok(html.includes('src="/pwa.js"'),path);
}
const handlers={},cached=[],removed=[],network=[];
let fail=false,response;
const context={URL,Request,Response,fetch:async req=>{network.push(req.url);if(fail)throw Error('offline');return new Response('online');},self:{location:{origin:'https://afinzer.test'},addEventListener:(n,fn)=>handlers[n]=fn,clients:{claim:async()=>{}}},caches:{open:async()=>({add:async req=>cached.push(req.url),match:async()=>new Response('public offline')}),keys:async()=>['afinzer-offline-v0','other-cache'],delete:async key=>removed.push(key)}};
// Node Request requires an absolute URL; emulate the browser's relative URL resolution.
context.Request=class extends Request{constructor(url,init){super(new URL(url,'https://afinzer.test'),init);}};
vm.runInNewContext(await read('./service-worker.js'),context);
await new Promise((resolve,reject)=>handlers.install({waitUntil:p=>p.then(resolve,reject)}));
assert.deepEqual(cached,['https://afinzer.test/offline.html']);
await new Promise((resolve,reject)=>handlers.activate({waitUntil:p=>p.then(resolve,reject)}));
assert.deepEqual(removed,['afinzer-offline-v0']);
function event(url,method='GET',mode='navigate'){response=null;handlers.fetch({request:{url,method,mode},respondWith:p=>response=p});return response;}
assert.equal(event('https://supabase.example/rest/v1/mensagens'),null);
assert.equal(event('https://afinzer.test/api/private','POST'),null);
assert.equal(event('https://afinzer.test/app.js','GET','cors'),null);
assert.equal(await (await event('https://afinzer.test/app.html')).text(),'online');
fail=true;assert.equal(await (await event('https://afinzer.test/app.html')).text(),'public offline');
assert.equal(cached.length,1);
console.log('PWA: instalação, cache público isolado e exclusão de APIs confirmados.');
