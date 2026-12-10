import {fillSpotifyTrack} from './spotify-web.mjs';
const call=(api,name,args={})=>api.authenticated('/rest/v1/rpc/afinzer_music_'+name,{method:'POST',body:JSON.stringify(args)});
const KEY='afinzer_music_pair_v1';
export const musicLabel=t=>({vlc:'VLC',windows:'Media Player',youtube:t?.kind==='music'?'YouTube Music':'YouTube'})[t?.source]||'';
export function validMedia(t,now=Date.now()){return !!(t&&typeof t.usuario_id==='string'&&musicLabel(t)&&typeof t.title==='string'&&t.title.length>0&&t.title.length<=160&&['music','video','media'].includes(t.kind)&&Number.isFinite(Date.parse(t.expires_at))&&Date.parse(t.expires_at)>now);}
export async function getMusicTracks(api,ids){if(!ids.length)return new Map();try{const data=await call(api,'visible',{p_ids:[...new Set(ids)].slice(0,100)});return new Map((Array.isArray(data)?data:[]).filter(t=>validMedia(t)).map(t=>[t.usuario_id,t]));}catch{return new Map();}}
export function renderMusicTrack(target,t,{compact=false}={}){
 target.replaceChildren();target.hidden=true;if(!validMedia(t))return;
 const line=document.createElement('span');line.className='afinzer-music-track';
 line.textContent=(compact?'♫ ':t.kind==='video'?'▶ Assistindo agora: ':'♫ Reproduzindo agora: ')+t.title+(t.artist?' — '+t.artist:'')+' · '+musicLabel(t);
 target.append(line);target.hidden=false;
 setTimeout(()=>{if(line.parentNode===target){target.replaceChildren();target.hidden=true;}},Math.max(0,Date.parse(t.expires_at)-Date.now()));
}
export async function fillMusicTrack(api,target,id,compact=false){const track=(await getMusicTracks(api,[id])).get(id);if(track)renderMusicTrack(target,track,{compact});else await fillSpotifyTrack(api,target,id,compact);}
const read=()=>{try{return JSON.parse(sessionStorage.getItem(KEY)||'null')}catch{return null}};
const save=p=>{try{p?sessionStorage.setItem(KEY,JSON.stringify(p)):sessionStorage.removeItem(KEY)}catch{}};
let stopDesktopMusic=null;
export async function stopMusicBeforeLogout(api){stopDesktopMusic?.();save(null);try{await call(api,'stop')}catch{}}
export function initLocalMusic(api){
 const $=id=>document.getElementById(id);
 const consent=$('local-music-consent'),source=$('local-music-source'),start=$('local-music-start'),stop=$('local-music-stop'),key=$('local-music-key'),copy=$('local-music-copy'),status=$('local-music-status'),track=$('local-music-current');
 if(!consent||!source||!start||!stop||!key||!copy||!status||!track)return;
 const header=$('profile-current-media');
 const bridge=globalThis.window?.chrome?.webview;
 if(bridge&&typeof bridge.postMessage==='function'&&typeof bridge.addEventListener==='function'&&$('desktop-music-enabled')){initDesktopMusic(api,bridge,track,header);return;}
 const renderOwn=t=>{renderMusicTrack(track,t);if(header)renderMusicTrack(header,t);};
 let p=read(),busy=false,code='',lastRenew=0,closed=false,timer=null;
 if(p?.uid!==api.user.id||!/^[a-f0-9]{64}$/.test(p?.hash||''))p=null;
 const sync=()=>{if(p&&!timer)timer=setInterval(()=>void tick(),15000);if(!p&&timer){clearInterval(timer);timer=null;}start.disabled=busy||!consent.checked||!!p;source.disabled=!!p||busy;consent.disabled=!!p||busy;stop.disabled=busy||!p;key.hidden=!code;copy.hidden=!code;key.value=code;};
 async function end(){
   busy=true;sync();try{if(!await call(api,'stop'))throw Error('stop');status.textContent='Compartilhamento desativado.';}catch{status.textContent='Conector desativado nesta aba. A publicação expira automaticamente.';}
   finally{p=null;code='';save(null);consent.checked=false;renderOwn(null);busy=false;sync();}
 }
 async function tick(){
   if(!p||busy||closed)return;busy=true;const current=p;
   try{if(Date.now()-lastRenew>=25000){if(await call(api,'renew',{p_hash:current.hash})!==true){p=null;code='';save(null);consent.checked=false;status.textContent='Vínculo expirado. Gere um novo código.';renderOwn(null);return;}lastRenew=Date.now();}
   const rows=await call(api,'visible',{p_ids:[api.user.id]});if(!Array.isArray(rows))throw Error('visible');const t=rows.find(t=>t.usuario_id===api.user.id&&validMedia(t));if(p!==current)return;
   renderOwn(t);status.textContent=t?'Mídia recebida do conector. Compartilhamento ativo.':code?'Autorização criada. Abra o conector, cole o código e reproduza mídia nele.':'Autorização ativa, mas nenhuma mídia recebida. Se ainda não vinculou o programa, pare e gere um novo código.';}
   catch{renderOwn(null);status.textContent='Conexão não confirmada. A publicação expira se não for atualizada.';}finally{busy=false;sync();}
 }
 consent.addEventListener('change',sync);stop.addEventListener('click',()=>void end());
 copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(code);status.textContent='Código copiado. Cole somente no conector Afinzer Music.';}catch{key.focus();key.select();}});
 start.addEventListener('click',async()=>{
   if(busy||p||!consent.checked)return;busy=true;sync();
   try{code=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))),x=>x.toString(16).padStart(2,'0')).join('');
   if(await call(api,'pair',{p_hash:hash,p_source:source.value})!==true)throw Error('pair');
   p={uid:api.user.id,hash,source:source.value};save(p);lastRenew=Date.now();status.textContent='Código gerado. Abra o conector e cole o código. Não compartilhe com terceiros.';renderOwn(null);
   }catch{code='';status.textContent='Não foi possível autorizar o conector.';}finally{busy=false;sync();}
 });
 if(p){source.value=p.source;consent.checked=true;const settings=$('local-music-settings');if(settings)settings.open=true;}sync();if(p)void tick();
 // Lease requires the authenticated page to keep renewing; no account access token leaves it.
 window.addEventListener('pagehide',()=>{closed=true;if(timer){clearInterval(timer);timer=null;}});window.addEventListener('pageshow',()=>{closed=false;sync();if(p)void tick();});
}

const DESKTOP_PUSH='https://bzjwgvnyfunlwxfzbbbc.supabase.co/rest/v1/rpc/afinzer_music_push';
export function desktopMediaValid(t){return !!t&&['vlc','windows'].includes(t.source)&&['music','video','media'].includes(t.kind)&&typeof t.title==='string'&&t.title.length>0&&t.title.length<=160&&typeof t.artist==='string'&&t.artist.length<=160&&!/[:][/][/]|[\\/]/.test(t.title)&&!/[:][/][/]|[\\/]/.test(t.artist);}
function initDesktopMusic(api,bridge,track,header){
 const $=id=>document.getElementById(id),enabled=$('desktop-music-enabled'),status=$('desktop-music-status');
 $('desktop-music-settings').hidden=false;$('local-music-settings').hidden=true;
 let pair=null,timer=null,busy=false,generation=0,pending=null,lastPush=0,lastMedia='',lastRenew=0;
 const render=t=>{renderMusicTrack(track,t);if(header)renderMusicTrack(header,t);};
 const read=()=>new Promise(resolve=>{
   const id=crypto.randomUUID(); const timeout=setTimeout(()=>{pending=null;resolve({media:null,diagnostic:'bridge-timeout'})},4500);
   pending={id,resolve:v=>{clearTimeout(timeout);pending=null;resolve(v)}};
   try{bridge.postMessage({type:'afinzer-media-read',id})}catch{pending.resolve({media:null,diagnostic:'bridge-timeout'})}
 });
 bridge.addEventListener('message',e=>{if(pending&&e.data?.type==='afinzer-media-result'&&e.data.id===pending.id)pending.resolve({media:desktopMediaValid(e.data.media)?e.data.media:null,diagnostic:e.data.diagnostic||'no-session'})});
 const push=async(p,t)=>{
   const r=await fetch(DESKTOP_PUSH,{method:'POST',headers:{apikey:'sb_publishable_RX499hxGk3MI_WRF33POng_HcbiCl1O','Content-Type':'application/json'},body:JSON.stringify({p_key:p.key,p_source:p.source,p_title:t?.title||'',p_artist:t?.artist||'',p_kind:t?.kind||'media'}),credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
   return r.ok&&(await r.text()).trim()==='true';
 };
 const cancel=()=>{generation++;enabled.checked=false;if(timer){clearInterval(timer);timer=null;}pair=null;lastMedia='';render(null);};
 stopDesktopMusic=cancel;
 async function stop(){cancel();status.textContent='Desativando…';try{await call(api,'stop');status.textContent='Compartilhamento desativado.';}catch{status.textContent='Desativado nesta janela; a mídia publicada expira automaticamente.';}}
 async function tick(){
  if(busy||!enabled.checked)return;busy=true;const gen=generation;
  try{
   const result=await read();const t=result.media;if(gen!==generation||!enabled.checked)return;
   if(!t){
    if(pair&&lastMedia){try{await push(pair,null)}catch{}lastMedia='';}
    if(pair&&Date.now()-lastRenew>25000){try{if(await call(api,'renew',{p_hash:pair.hash})===true)lastRenew=Date.now();else pair=null;}catch{pair=null;}}
    if(gen!==generation)return;
    render(null);status.textContent=({'bridge-timeout':'O aplicativo Windows não respondeu à consulta de música.','no-session':'O Windows não informou uma sessão de VLC ou Media Player compatível.','not-playing':'Player encontrado, mas não está reproduzindo.','no-metadata':'Player reproduzindo, mas o Windows não forneceu um título compartilhável.','metadata-error':'O Windows não conseguiu ler os dados da faixa.','windows-error':'Não foi possível acessar as sessões de mídia do Windows.'})[result.diagnostic]||'Nenhuma faixa compatível recebida.';return;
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
    if(await call(api,'renew',{p_hash:pair.hash})!==true){pair=null;lastMedia='';status.textContent='Autorização expirada; reconectando automaticamente.';return;}lastRenew=Date.now();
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
   render(confirmed);status.textContent=confirmed?'Compartilhamento ativo.':'Aguardando confirmação do servidor.';
  }catch(error){if(gen===generation){render(null);status.textContent=({'pair':'O servidor não confirmou a autorização musical.','push':'A música foi capturada, mas o servidor não aceitou a publicação.'})[error?.message]||'Não foi possível confirmar o compartilhamento com o servidor.';}}
  finally{busy=false;}
 }
 enabled.addEventListener('change',()=>{if(!enabled.checked){void stop();return;}generation++;status.textContent='Consultando mídia do Windows…';timer=setInterval(()=>void tick(),5000);void tick();});
 window.addEventListener('pagehide',cancel);
}
