import {initYouTubePlayer} from './music-youtube.mjs';
import {fillSpotifyTrack} from './spotify-web.mjs';
const call=(api,name,args={})=>api.authenticated('/rest/v1/rpc/afinzer_music_'+name,{method:'POST',body:JSON.stringify(args)});
const KEY='afinzer_music_pair_v1';
export const musicLabel=t=>({vlc:'VLC',windows:'Media Player',spotify:'Spotify',youtube:t?.kind==='music'?'YouTube Music':'YouTube'})[t?.source]||'';
export function validMedia(t,now=Date.now()){return !!(t&&typeof t.usuario_id==='string'&&musicLabel(t)&&typeof t.title==='string'&&t.title.length>0&&t.title.length<=160&&['music','video','media'].includes(t.kind)&&Number.isFinite(Date.parse(t.expires_at))&&Date.parse(t.expires_at)>now);}
export async function getMusicTracks(api,ids){if(!ids.length)return new Map();try{const data=await call(api,'visible',{p_ids:[...new Set(ids)].slice(0,100)});return new Map((Array.isArray(data)?data:[]).filter(t=>validMedia(t)).map(t=>[t.usuario_id,t]));}catch{return new Map();}}
export function renderMusicTrack(target,t,{compact=false}={}){
 target.replaceChildren();target.hidden=true;if(!validMedia(t))return;
 const line=document.createElement('span');line.className='afinzer-music-track';
 if(target.id==='profile-current-media'){
  for(const [cls,value] of [['soundtrack-live-label',t.kind==='video'?'▶ Assistindo agora':'♫ Reproduzindo agora'],['soundtrack-title',t.title],['soundtrack-artist',t.artist||''],['soundtrack-source',musicLabel(t)]]){
   if(!value)continue;const el=document.createElement('span');el.className=cls;el.textContent=value;line.append(el);
  }
 }else{line.textContent=(compact?'♫ ':t.kind==='video'?'▶ Assistindo agora: ':'♫ Reproduzindo agora: ')+t.title+(t.artist?' — '+t.artist:'')+' · '+musicLabel(t);}
 target.append(line);target.hidden=false;
 setTimeout(()=>{if(line.parentNode===target){target.replaceChildren();target.hidden=true;}},Math.max(0,Date.parse(t.expires_at)-Date.now()));
}
export async function fillMusicTrack(api,target,id,compact=false){const track=(await getMusicTracks(api,[id])).get(id);if(track)renderMusicTrack(target,track,{compact});else await fillSpotifyTrack(api,target,id,compact);}
const read=()=>{try{return JSON.parse(sessionStorage.getItem(KEY)||'null')}catch{return null}};
const save=p=>{try{p?sessionStorage.setItem(KEY,JSON.stringify(p)):sessionStorage.removeItem(KEY)}catch{}};
let stopDesktopMusic=null;
export async function stopMusicBeforeLogout(api){stopDesktopMusic?.();save(null);try{await call(api,'stop')}catch{}}
export function initLocalMusic(api){
 initYouTubePlayer();
 const $=id=>document.getElementById(id);
 const track=$('local-music-current'),header=$('profile-current-media'),status=$('local-music-status'),stop=$('local-music-stop');
 if(!track||!status||!stop)return;
 const bridge=globalThis.window?.chrome?.webview;
 if(bridge&&typeof bridge.postMessage==='function'&&typeof bridge.addEventListener==='function'&&$('desktop-music-enabled')){initDesktopMusic(api,bridge,track,header);return;}
 // A extensão fornece somente metadados, sem receber o token da conta.
 const ext={
  postMessage:m=>window.postMessage({type:'afinzer-browser-read',id:m.id,consent:true},location.origin),
  addEventListener:(_,fn)=>window.addEventListener('message',e=>{
   if(e.source===window&&e.origin===location.origin&&e.data?.type==='afinzer-browser-result')fn({data:{...e.data,type:'afinzer-media-result',version:'0.1.0'}});
  })
 };
 if($('browser-music-enabled')){initDesktopMusic(api,ext,track,header,true);return;}

}

const DESKTOP_PUSH='https://bzjwgvnyfunlwxfzbbbc.supabase.co/rest/v1/rpc/afinzer_music_push';
export function desktopMediaValid(t){return !!t&&['vlc','windows','spotify','youtube'].includes(t.source)&&['music','video','media'].includes(t.kind)&&typeof t.title==='string'&&t.title.length>0&&t.title.length<=160&&typeof t.artist==='string'&&t.artist.length<=160&&!/[:][/][/]|[\\/]/.test(t.title)&&!/[:][/][/]|[\\/]/.test(t.artist);}
function initDesktopMusic(api,bridge,track,header,webMode=false){
 const $=id=>document.getElementById(id),enabled=$(webMode?'browser-music-enabled':'desktop-music-enabled'),status=$(webMode?'local-music-status':'desktop-music-status');
 const yt=webMode?null:$('desktop-youtube-open'),version=webMode?null:$('desktop-music-version');let youtubeAvailable=false;
 if(yt){yt.hidden=true;yt.disabled=true;yt.addEventListener('click',()=>{if(enabled.checked)bridge.postMessage({type:'afinzer-youtube-open',consent:true})});}
 $('desktop-music-settings').hidden=webMode;$('local-music-settings').hidden=!webMode;
 let pair=null,timer=null,busy=false,generation=0,pending=null,lastPush=0,lastMedia='',lastRenew=0,stopping=false;
 const toggle=$('soundtrack-share-toggle'),quickStatus=$('soundtrack-share-status');
 const prefKey=`afinzer-music-consent-v1:${api.user.id}:${webMode?'web':'desktop'}`;
 const remember=value=>{try{window.localStorage.setItem(prefKey,value?'1':'0')}catch{}};
 const remembered=()=>{try{return window.localStorage.getItem(prefKey)==='1'}catch{return false}};
 const setStatus=text=>{status.textContent=text;if(quickStatus)quickStatus.textContent=text;};
 const syncToggle=()=>{if(toggle){toggle.checked=enabled.checked;toggle.disabled=stopping;}};
 const render=t=>{renderMusicTrack(track,t);if(header)renderMusicTrack(header,t);};
 const read=()=>new Promise(resolve=>{
   const id=crypto.randomUUID(); const timeout=setTimeout(()=>{pending=null;resolve({media:null,diagnostic:webMode?'web-missing':'bridge-timeout'})},7500);
   pending={id,resolve:v=>{clearTimeout(timeout);pending=null;resolve(v)}};
   try{bridge.postMessage({type:'afinzer-media-read',id,allowPlayerWindow:enabled.checked,allowYouTube:enabled.checked})}catch{pending.resolve({media:null,diagnostic:'bridge-timeout'})}
 });
 bridge.addEventListener('message',e=>{if(pending&&e.data?.type==='afinzer-media-result'&&e.data.id===pending.id){youtubeAvailable=e.data.youtubeWindow===true;if(yt){yt.hidden=!youtubeAvailable;yt.disabled=!youtubeAvailable||!enabled.checked;}if(version)version.textContent=typeof e.data.version==='string'&&/^\d+\.\d+\.\d+$/.test(e.data.version)?'Leitor Windows '+e.data.version:'Leitor Windows antigo: atualize para testar a nova detecção.';pending.resolve({media:desktopMediaValid(e.data.media)?e.data.media:null,diagnostic:e.data.diagnostic||'no-session'});}});
 const push=async(p,t)=>{
   const r=await fetch(DESKTOP_PUSH,{method:'POST',headers:{apikey:'sb_publishable_RX499hxGk3MI_WRF33POng_HcbiCl1O','Content-Type':'application/json'},body:JSON.stringify({p_key:p.key,p_source:p.source,p_title:t?.title||'',p_artist:t?.artist||'',p_kind:t?.kind||'media'}),credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
   return r.ok&&(await r.text()).trim()==='true';
 };
 const cancel=()=>{generation++;enabled.checked=false;syncToggle();if(yt)yt.disabled=true;if(timer){clearInterval(timer);timer=null;}pair=null;lastMedia='';render(null);};
 stopDesktopMusic=cancel;
 async function stop(){if(stopping)return;stopping=true;cancel();enabled.disabled=true;setStatus('Desativando…');try{await call(api,'stop');setStatus('Compartilhamento desativado.');}catch{setStatus('Desativado nesta janela; a mídia publicada expira automaticamente.');}finally{stopping=false;enabled.disabled=false;syncToggle();}}
 async function tick(){
  if(busy||stopping||!enabled.checked)return;busy=true;const gen=generation;
  try{
   const result=await read();const t=result.media;if(gen!==generation||!enabled.checked)return;
   if(!t){
    if(pair&&lastMedia){try{await push(pair,null)}catch{}lastMedia='';}
    if(pair&&Date.now()-lastRenew>25000){try{if(await call(api,'renew',{p_hash:pair.hash})===true)lastRenew=Date.now();else pair=null;}catch{pair=null;}}
    if(gen!==generation)return;
    render(null);setStatus(({'web-missing':'Extensão não respondeu. Instale a extensão de teste e recarregue o Afinzer.','web-permission':'Abra a extensão e autorize os sites de mídia.','web-no-playing':'Nenhuma aba compatível emitindo som.','web-no-metadata':'Reprodução detectada, mas sem título compatível.','web-multiple':'Mais de uma aba está reproduzindo. Pause as outras.','web-busy':'Aguardando a próxima leitura.','web-error':'Não foi possível consultar a extensão.','bridge-timeout':'O aplicativo Windows não respondeu à consulta de música.','no-session':'O Windows não informou uma sessão compatível. Confira se está usando a versão 0.1.4 ou mais recente.','vlc-no-title':'VLC sem título de faixa reconhecível.','vlc-no-sound':'VLC encontrado, mas sem atividade sonora detectada.','vlc-meter-error':'Não foi possível consultar a atividade sonora do VLC.','vlc-ambiguous':'Mais de um VLC está reproduzindo; nenhuma faixa foi compartilhada.','windows-no-title':'Media Player clássico não forneceu título de faixa reconhecível.','windows-no-sound':'Media Player encontrado, mas sem atividade sonora detectada.','windows-meter-error':'Não foi possível consultar a atividade sonora do Media Player.','windows-ambiguous':'Mais de um Media Player está reproduzindo; nenhuma faixa foi compartilhada.','not-playing':'Player encontrado, mas não está reproduzindo.','no-metadata':'Player reproduzindo, mas o Windows não forneceu um título compartilhável.','metadata-error':'O Windows não conseguiu ler os dados da faixa.','windows-error':'Não foi possível acessar as sessões de mídia do Windows.'})[result.diagnostic]||'Nenhuma faixa compatível recebida.');return;
   }
   if(!pair||pair.source!==t.source||Date.now()-pair.created>6900000){
    const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),x=>x.toString(16).padStart(2,'0')).join('');
    if(gen!==generation)return;
    if(await call(api,'pair',{p_hash:hash,p_source:t.source})!==true)throw Error('pair');
    if(gen!==generation){await call(api,'stop');return;}
    pair={key,hash,source:t.source,created:Date.now()};lastMedia='';lastPush=0;lastRenew=Date.now();
   }
   if(Date.now()-lastRenew>25000){
    if(await call(api,'renew',{p_hash:pair.hash})!==true){pair=null;lastMedia='';setStatus('Autorização expirada; reconectando automaticamente.');return;}lastRenew=Date.now();
   }
   if(gen!==generation||!pair)return;
   const sig=JSON.stringify(t);
   if(sig!==lastMedia||Date.now()-lastPush>15000){
    if(await push(pair,t)!==true){pair=null;lastMedia='';throw Error('push');}
    lastMedia=sig;lastPush=Date.now();
   }
   if(gen!==generation)return;
   const confirmed=(await getMusicTracks(api,[api.user.id])).get(api.user.id);
   if(gen!==generation)return;
   render(confirmed);setStatus(confirmed?'Compartilhamento ativo.':'Aguardando confirmação do servidor.');
  }catch(error){if(gen===generation){render(null);setStatus(({'pair':'O servidor não confirmou a autorização musical.','push':'A música foi capturada, mas o servidor não aceitou a publicação.'})[error?.message]||'Não foi possível confirmar o compartilhamento com o servidor.');}}
  finally{busy=false;}
 }
 function changeSharing(value,persist=true){
   if(stopping){syncToggle();return;}
   if(persist)remember(value);
   enabled.checked=value;syncToggle();
   if(yt)yt.disabled=!youtubeAvailable||!value;
   if(!value){void stop();return;}
   if(timer)return;
   generation++;setStatus(webMode?'Consultando extensão de mídia…':'Consultando mídia do Windows…');
   timer=setInterval(()=>void tick(),5000);void tick();
 }
 enabled.addEventListener('change',()=>changeSharing(enabled.checked));
 if(toggle){toggle.disabled=false;toggle.addEventListener('change',()=>changeSharing(toggle.checked));}
 if(remembered())changeSharing(true,false);else{enabled.checked=false;syncToggle();setStatus('Compartilhamento desativado.');}
 window.addEventListener('pagehide',cancel);
 window.addEventListener('pageshow',e=>{if(e.persisted&&remembered())changeSharing(true,false);});

}
