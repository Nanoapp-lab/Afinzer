import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const hub=read('./central-privacidade.html');
for(const f of ['index.html','entrar.html','cadastro.html','conta.html','app.html']){const h=read('./'+f);assert.match(h,/href="central-privacidade\.html"/);assert.match(h,/href="central-privacidade\.css"/);assert.match(h,/href="privacidade-beta-2026-12-10-v1\.html"/);assert.match(h,/href="music-privacidade\.html"/);}
for(const m of hub.matchAll(/href="([a-z0-9-]+\.html)(?:#[^"]*)?"/g))assert.ok(read('./'+m[1]).length>0,m[1]);
assert.match(hub,/sem cadastro|não exige cadastro/);assert.match(hub,/ainda estão em revisão/);assert.match(hub,/suporte@zetriv\.com\.br/);assert.doesNotMatch(hub,/<script|<form/);assert.match(read('./app.html'),/id="app-frame" hidden/);assert.match(read('./aceite.html'),/id="legal-consent" required/);assert.match(read('./music-privacidade.html'),/href="\/central-privacidade\.html"/);
console.log('Central pública, links no acesso/perfil e aceite obrigatório preservado.');

// Keep the tab-scoped authentication session on the legal round trip.
const appLegalLinks=read('./app.html').match(/<a\b[^>]*href="central-privacidade\.html"[^>]*>/g)||[];
assert.ok(appLegalLinks.length>=4);for(const link of appLegalLinks)assert.doesNotMatch(link,/target\s*=|noopener|noreferrer/);
assert.match(hub,/<a href="app\.html">Voltar ao Afinzer<\/a>/);
