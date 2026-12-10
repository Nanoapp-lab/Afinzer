import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
for(const p of ['termos.html','privacidade.html','seguranca.html']){
 const html=read('./'+p);
 assert.match(html,/Minuta 1\.0/);
 assert.match(html,/pendentes de confirmação/);
 for(const m of html.matchAll(/href="([a-z-]+\.html)"/g))assert.ok(read('./'+m[1]).length>0);
}
assert.match(read('./termos.html'),/Não se excluem garantias/);
assert.match(read('./privacidade.html'),/Não utilizar legítimo interesse como base para dados sensíveis/);
assert.match(read('./baixar.html'),/href="termos\.html"/);
assert.match(read('./baixar.html'),/href="seguranca\.html"/);
