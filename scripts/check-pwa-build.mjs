import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
const out=resolve(import.meta.dirname,'../dist');
for(const p of ['index.html','app.html','entrar.html','cadastro.html','conta.html','admin.html','baixar.html','offline.html','recuperar-senha.html','redefinir-senha.html','cidades_brasil.json','portal.js','app.js','service-worker.js','pwa.js','manifest.webmanifest'])await access(resolve(out,p));
const m=JSON.parse(await readFile(resolve(out,'manifest.webmanifest'),'utf8'));
assert.equal(m.display,'standalone');assert.equal(m.scope,'/');assert.equal(m.start_url,'/entrar.html');
for(const size of [180,192,512]){
 const b=await readFile(resolve(out,'assets','pwa-icon-'+size+'.png'));
 assert.deepEqual([...b.subarray(0,8)],[137,80,78,71,13,10,26,10]);
 assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);assert.ok(b.length>300);
}
console.log('PWA: manifest, rotas existentes e dimensões dos ícones verificados.');
