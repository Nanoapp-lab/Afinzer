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

const ico=await readFile(resolve(out,'assets','afinzer-desktop.ico'));
assert.equal(ico.readUInt16LE(0),0);assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),7);
for(let i=0;i<7;i++){const p=6+16*i,n=[16,24,32,48,64,128,256][i],start=ico.readUInt32LE(p+12),length=ico.readUInt32LE(p+8);assert.equal(ico[p]||256,n);assert.equal(ico[p+1]||256,n);assert.ok(start>=118&&start+length<=ico.length);assert.deepEqual([...ico.subarray(start,start+8)],[137,80,78,71,13,10,26,10]);assert.equal(ico.readUInt32BE(start+16),n);assert.equal(ico.readUInt32BE(start+20),n);}
console.log('ICO Windows: sete tamanhos validados.');
