import assert from 'node:assert/strict';import {youtubeId} from './music-youtube.mjs';import {readFileSync} from 'node:fs';
const id='dQw4w9WgXcQ';
for(const url of ['https://www.youtube.com/watch?v='+id,'https://youtu.be/'+id,'https://music.youtube.com/watch?v='+id,'https://www.youtube.com/shorts/'+id])assert.equal(youtubeId(url),id);
for(const url of ['http://youtube.com/watch?v='+id,'https://youtube.com.evil.test/watch?v='+id,'https://evil.test@youtube.com/watch?v='+id,'https://youtube.com:444/watch?v='+id,'https://youtube.com/watch?v=bad','javascript:alert(1)'])assert.equal(youtubeId(url),null);
const code=readFileSync(new URL('./music-youtube.mjs',import.meta.url),'utf8');assert.match(code,/youtube-nocookie\.com\/embed\//);assert.match(code,/autoplay=0/);assert.match(code,/min-height:200px/);assert.doesNotMatch(code,/innerHTML|fetch\(|eval\(/);
