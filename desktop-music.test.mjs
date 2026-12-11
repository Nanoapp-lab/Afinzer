import assert from 'node:assert/strict';import {desktopMediaValid} from './music-web.mjs';const t={source:'vlc',title:'Teste',artist:'Artista',kind:'music'};assert.equal(desktopMediaValid(t),true);assert.equal(desktopMediaValid({...t,source:'spotify'}),true);assert.equal(desktopMediaValid({...t,source:'youtube'}),true);assert.equal(desktopMediaValid({...t,source:'chrome'}),false);assert.equal(desktopMediaValid({...t,title:'C:/secret.mp3'}),false);assert.equal(desktopMediaValid({...t,title:'https://example.com'}),false);assert.equal(desktopMediaValid(null),false);
import {readFileSync} from 'node:fs';
const native=readFileSync(new URL('./desktop/windows/Program.cs',import.meta.url),'utf8');
const web=readFileSync(new URL('./music-web.mjs',import.meta.url),'utf8');
assert.match(native,/manager\.GetSessions\(\)\.OrderByDescending/);
assert.match(native,/foreach\(var session in sessions\)/);
assert.match(native,/media,diagnostic/);
assert.match(web,/bridge-timeout/);
assert.match(web,/no-metadata/);
assert.match(web,/servidor não aceitou a publicação/);

const fallback=readFileSync(new URL('./desktop/windows/VlcFallback.cs',import.meta.url),'utf8');
assert.match(native,/allowPlayerWindow/);
assert.match(web,/allowPlayerWindow:enabled.checked/);
assert.match(fallback,/AudioMeterInformation.MasterPeakValue/);
assert.match(fallback,/GetProcessesByName\(source=="vlc"\?"vlc":"wmplayer"\)/);
assert.doesNotMatch(fallback,/WasapiCapture|WasapiLoopbackCapture|File\.Read|Process\.Start/);

const yt=readFileSync(new URL('./desktop/windows/YouTubeWindow.cs',import.meta.url),'utf8');
assert.match(yt,/IsWebMessageEnabled=false/);
assert.match(yt,/AreHostObjectsAllowed=false/);
assert.match(yt,/if\(!Allowed\(e.Uri\)\)e.Cancel=true/);
assert.match(yt,/v.paused\|\|v.ended/);
assert.match(native,/allowYouTube/);
