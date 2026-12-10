import {SPOTIFY_ENABLED} from './spotify-config.mjs';
import {callbackResult} from './spotify-utils.mjs';
const params=new URLSearchParams(location.search);
history.replaceState(null,'',location.pathname);
try{
 const pending=JSON.parse(sessionStorage.getItem('afinzer_spotify_pending')||'null');
 const result=SPOTIFY_ENABLED?callbackResult(params,pending):null;
 sessionStorage.removeItem('afinzer_spotify_callback');
 if(result)sessionStorage.setItem('afinzer_spotify_callback',JSON.stringify(result));
 else sessionStorage.removeItem('afinzer_spotify_pending');
}catch{sessionStorage.removeItem('afinzer_spotify_pending');sessionStorage.removeItem('afinzer_spotify_callback');}
location.replace('/app.html#perfil');
