// Executed only in top-level, explicitly permitted media sites.
export function readPlaying(){
 const host=location.hostname, path=location.pathname;
 if(location.protocol!=='https:'||!['www.youtube.com','music.youtube.com','open.spotify.com'].includes(host))return null;
 const spotify=host==='open.spotify.com',music=host==='music.youtube.com';
 if(!spotify&&!music&&path!=='/watch'&&!path.startsWith('/shorts/'))return null;
 if(!spotify&&document.querySelector('.ad-showing,.ad-interrupting'))return null;
 const player=[...document.querySelectorAll('audio,video')].some(v=>!v.paused&&!v.ended&&v.readyState>=2);
 const state=navigator.mediaSession?.playbackState;
 if(state==='paused'||(!player&&state!=='playing'))return null;
 const meta=navigator.mediaSession?.metadata;
 const get=s=>document.querySelector(s)?.textContent?.trim()||'';
 let title='',artist='';
 if(spotify){
  title=get('[data-testid="now-playing-widget"] [data-testid="context-item-link"], [data-testid="now-playing-widget"] [data-testid="context-item-info-title"]');
  artist=get('[data-testid="now-playing-widget"] [data-testid="context-item-info-artist"]');
 }else if(music){title=get('ytmusic-player-bar .title');artist=get('ytmusic-player-bar .byline');}
 else{title=get('ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1, #title h1');artist=get('ytd-watch-metadata ytd-channel-name #text');}
 title=title||meta?.title||'';artist=artist||meta?.artist||'';
 const clean=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,160):'';
 title=clean(title);artist=clean(artist);
 if(!title||/[\\/]|:\/\//.test(title)||/[\\/]|:\/\//.test(artist))return null;
 return {source:spotify?'spotify':'youtube',kind:spotify||music?'music':'video',title,artist};
}
export const origins=['https://www.youtube.com/*','https://music.youtube.com/*','https://open.spotify.com/*'];
export function trustedPage(value){try{const u=new URL(value);return u.protocol==='https:'&&['afinzer.com.br','www.afinzer.com.br'].includes(u.hostname)&&!u.port&&!u.username&&!u.password&&u.pathname==='/app.html'}catch{return false;}}
export function mediaOrigin(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&['www.youtube.com','music.youtube.com','open.spotify.com'].includes(u.hostname)?u.origin:null;}catch{return null;}}
export function validResult(value,origin){return !!value&&value.source===(origin==='https://open.spotify.com'?'spotify':'youtube')&&['music','video'].includes(value.kind)&&typeof value.title==='string'&&value.title.length>0&&value.title.length<=160&&typeof value.artist==='string'&&value.artist.length<=160&&!/[\\/\u0000-\u001f\u007f]/.test(value.title+value.artist);}
