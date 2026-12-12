import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {trustedPage,mediaOrigin} from './connectors/music-store/reader.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),m=JSON.parse(read('./connectors/music-store/manifest.json'));
assert.equal(m.version,'0.2.0');assert.deepEqual(m.permissions,['scripting']);assert.deepEqual(m.optional_permissions,['nativeMessaging']);assert.equal(m.optional_host_permissions.length,3);assert.equal(m.incognito,'not_allowed');
assert.equal(trustedPage('https://afinzer.com.br/app.html#perfil'),true);assert.equal(trustedPage('https://evil.example/app.html'),false);assert.equal(mediaOrigin('https://open.spotify.com.evil.example'),null);
const bg=read('./connectors/music-store/background.mjs');assert.match(bg,/sendNativeMessage\('br.com.afinzer.music'/);assert.match(bg,/m.consent!==true/);assert.match(bg,/sender.frameId!==0/);assert.match(bg,/data_collection/);assert.doesNotMatch(bg,/fetch\(|WebSocket\(|eval\(/);
const native=read('./connectors/music-native/Program.cs');assert.match(native,/size>1024/);assert.match(native,/consent/);assert.doesNotMatch(native,/HttpClient|Process\.Start|WasapiLoopbackCapture/);
assert.match(read('./music-privacidade.html'),/Zetriv Technologies LTDA/);
