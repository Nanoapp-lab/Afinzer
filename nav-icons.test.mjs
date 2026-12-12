import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url));const html=read('./app.html').toString('utf8'),style=read('./app.css').toString('utf8');
const pages=["deck","conexoes","conversas","mundial","comunidade","responde","salas","perfil"];
for(const view of pages){const img=read('./assets/nav-'+view+'.webp');assert.equal(img.toString('ascii',0,4),'RIFF');assert.equal(img.toString('ascii',8,12),'WEBP');assert.ok(img.length>500);assert.ok(html.includes('src="assets/nav-'+view+'.webp"'));}
assert.match(html,/data-view="nacional"[^\n]*src="assets\/nav-nacional\.svg"/);
assert.equal((html.match(/class="nav-item"/g)||[]).length,9);
assert.match(html,/data-panel="responde"/);assert.match(html,/data-panel="mundial"/);
assert.doesNotMatch(html,/id="rooms-global"/);assert.equal((html.match(/id="open-global"/g)||[]).length,1);assert.doesNotMatch(html,/class="header-profile"/);assert.match(html,/id="community-question-form"/);assert.match(style,/\.nav-icon-wrap img\{/);
console.log('OK: oito ilustrações aprovadas e ícone nacional, menu integrado.');
