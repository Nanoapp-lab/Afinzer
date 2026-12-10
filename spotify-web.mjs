import {SPOTIFY_ENABLED,SPOTIFY_REDIRECT,SPOTIFY_SCOPE,SPOTIFY_LOGO} from './spotify-config.mjs';
import {validPublishedTrack} from './spotify-utils.mjs';
const KEY='afinzer_spotify_session', PENDING='afinzer_spotify_pending', CALLBACK='afinzer_spotify_callback';
const read=key=>{try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}};
const erase=()=>[KEY,PENDING,CALLBACK].forEach(k=>sessionStorage.removeItem(k));
const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
export function renderSpotifyTrack(target,t,{compact=false}={}){
 target.replaceChildren(); target.hidden=true;
 if(!SPOTIFY_ENABLED || !SPOTIFY_LOGO || !validPublishedTrack(t))return;
 const box=document.createElement('a');box.className='spotify-now-link';box.href=t.url;box.target='_blank';box.rel='noopener noreferrer';
 if(!compact && /^https:\/\/i\.scdn\.co\/image\/[a-fA-F0-9]+$/.test(t.art||'')){
   const cover=document.createElement('img');cover.src=t.art;cover.alt='Capa original do álbum';cover.className='spotify-cover';cover.referrerPolicy='no-referrer';box.append(cover);
 }
 const txt=document.createElement('span');txt.textContent=(compact?'♫ ':'Ouvindo agora: ')+t.title+' — '+t.artist;box.append(txt);
 const brand=document.createElement('img');brand.src=SPOTIFY_LOGO;brand.alt='Spotify';brand.className='spotify-attribution';box.append(brand);
 target.append(box);target.hidden=false;
 const expires=Date.parse(t.expires_at);setTimeout(()=>{if(box.parentNode===target){target.replaceChildren();target.hidden=true;}},Math.max(0,expires-Date.now()));
}
export async function getSpotifyTracks(api,ids){
 if(!SPOTIFY_ENABLED||!SPOTIFY_LOGO||!ids.length)return new Map();
 try{
   const rows=await api.authenticated('/rest/v1/rpc/afinzer_spotify_visiveis',{method:'POST',body:JSON.stringify({p_ids:[...new Set(ids)].slice(0,100)})});
   return new Map((Array.isArray(rows)?rows:[]).filter(t=>validPublishedTrack(t)).map(t=>[t.usuario_id,t]));
 }catch{return new Map()}
}
export async function fillSpotifyTrack(api,target,id,compact=false){
 if(!SPOTIFY_ENABLED||!SPOTIFY_LOGO)return;
 const rows=await getSpotifyTracks(api,[id]);renderSpotifyTrack(target,rows.get(id),{compact});
}
export async function stopSpotifyBeforeLogout(api){
 const s=read(KEY);erase();
 if(SPOTIFY_ENABLED&&s?.share){try{await api.authenticated('/functions/v1/afinzer-spotify',{method:'POST',body:JSON.stringify({action:'stop',share:s.share})});}catch{/* servidor expira a publicação */}}
}
export function initSpotify(api){
 const $=id=>document.getElementById(id);
 const status=$('profile-music'), connect=$('spotify-connect'), disconnect=$('spotify-disconnect'), consent=$('spotify-consent'), track=$('spotify-current');
 if(!status||!connect||!disconnect||!consent||!track)return;
 status.textContent='Integração com Spotify em preparação. Aguardando liberação e testes.';
 connect.disabled=true;disconnect.hidden=true;consent.disabled=true;
 if(!SPOTIFY_ENABLED||!SPOTIFY_LOGO)return;
 let s=read(KEY), cfg=null, busy=false, stopped=false, backoff=0;
 if(s && s.uid!==api.user.id){erase();s=null;}
 const call=(action,fields={})=>api.authenticated('/functions/v1/afinzer-spotify',{method:'POST',body:JSON.stringify({action,...fields})});
 const ui=()=>{connect.hidden=!!s;disconnect.hidden=!s;consent.hidden=!!s;consent.disabled=!!s||!cfg;connect.disabled=!cfg||!consent.checked||busy;};
 const clearTrack=()=>renderSpotifyTrack(track,null);
 async function stop(){
   const old=s;s=null;stopped=true;erase();clearTrack();ui();
   try{if(old?.share)await call('stop',{share:old.share});status.textContent='Spotify desconectado. Compartilhamento encerrado.';}
   catch{status.textContent='Conexão local encerrada. Não foi possível confirmar a exclusão no servidor; a publicação temporária expirará.';}
 }
 async function poll(){
   if(!s||busy||document.hidden||Date.now()<backoff)return;
   if(s.expires<=Date.now()){await stop();status.textContent='Sessão Spotify expirada. Conecte novamente se desejar.';return;}
   busy=true;const current=s;
   try{
     const result=await call('sync',{share:s.share,access_token:s.token});
     if(stopped||s!==current)return;
     if(result.reconnect){await stop();status.textContent='Conecte novamente para compartilhar.';return;}
     if(result.retry_after)backoff=Date.now()+Math.max(45,result.retry_after)*1000;
     renderSpotifyTrack(track,result.track);
     status.textContent=result.track?'Compartilhando sua música atual.':result.retry_after?'Aguardando nova consulta.':'Nenhuma faixa em reprodução compartilhável.';
   }catch{if(s===current){clearTrack();status.textContent='Não foi possível atualizar a música agora.';}}
   finally{busy=false;ui();}
 }
 consent.addEventListener('change',ui);
 disconnect.addEventListener('click',()=>void stop());
 connect.addEventListener('click',async()=>{
   if(!cfg||!consent.checked||busy||s)return;
   if(location.origin!==new URL(SPOTIFY_REDIRECT).origin){status.textContent='Use o domínio oficial para conectar o Spotify.';return;}
   busy=true;ui();
   try{
     const verifier=rand(),state=rand(),digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
     const challenge=btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
     sessionStorage.setItem(PENDING,JSON.stringify({state,verifier,uid:api.user.id,created:Date.now()}));
     const url=new URL('https://accounts.spotify.com/authorize');
     url.search=new URLSearchParams({client_id:cfg.client_id,response_type:'code',redirect_uri:SPOTIFY_REDIRECT,scope:SPOTIFY_SCOPE,state,code_challenge_method:'S256',code_challenge:challenge}).toString();
     location.assign(url.toString());
   }catch{status.textContent='Não foi possível iniciar a autorização.';busy=false;ui();}
 });
 void(async()=>{
   try{
     cfg=await call('config');if(!cfg?.enabled||!cfg.client_id)throw Error('disabled');
     const p=read(PENDING), c=read(CALLBACK);
     sessionStorage.removeItem(PENDING);sessionStorage.removeItem(CALLBACK);
     if(c&&p&&p.uid===api.user.id&&c.state===p.state&&Date.now()-p.created<600000&&Date.now()>=p.created){
       if(c.error){status.textContent='Autorização não concedida.';}
       else{
         const answer=await call('exchange',{code:c.code,verifier:p.verifier});
         if(!answer.access_token||!answer.share||!answer.expires_in)throw Error('bad token');
         s={uid:api.user.id,share:answer.share,token:answer.access_token,expires:Date.now()+answer.expires_in*1000};sessionStorage.setItem(KEY,JSON.stringify(s));stopped=false;
       }
     }
     if(!s)status.textContent='Conecte o Spotify para compartilhar a música que está ouvindo.';
     ui();void poll();setInterval(()=>void poll(),45000);
     document.addEventListener('visibilitychange',()=>{if(!document.hidden)void poll();});
   }catch{cfg=null;status.textContent='A integração ainda não está disponível.';ui();}
 })();
}
