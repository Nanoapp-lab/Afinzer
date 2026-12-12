// No API key, no remote script in the authenticated page. Official iframe only.
export function youtubeId(value){
 if(typeof value!=='string'||value.length>500)return null;
 try{
  const u=new URL(value.trim());if(u.protocol!=='https:'||u.port||u.username||u.password)return null;
  let id=null;
  if(u.hostname==='youtu.be')id=u.pathname.slice(1);
  else if(['www.youtube.com','youtube.com','m.youtube.com','music.youtube.com'].includes(u.hostname)){
   if(u.pathname==='/watch')id=u.searchParams.get('v');
   else if(/^\/(shorts|live|embed)\//.test(u.pathname))id=u.pathname.split('/')[2];
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:null;
 }catch{return null;}
}
export function initYouTubePlayer(){
 const $=id=>document.getElementById(id),panel=$('afinzer-youtube-panel'),field=$('afinzer-youtube-url'),load=$('afinzer-youtube-load'),close=$('afinzer-youtube-close'),frame=$('afinzer-youtube-frame'),status=$('afinzer-youtube-status');
 if(!panel||!field||!load||!close||!frame||!status)return;
 let active=false;
 function reset(message='Player fechado.'){active=false;frame.replaceChildren();frame.hidden=true;close.hidden=true;status.textContent=message;}
 load.addEventListener('click',()=>{
  const id=youtubeId(field.value);
  if(!id){reset('Cole um link HTTPS válido do YouTube.');return;}
  reset();const iframe=document.createElement('iframe');
  iframe.title='Player oficial do YouTube';iframe.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=0&playsinline=1';
  iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.allow='encrypted-media; picture-in-picture; fullscreen';iframe.allowFullscreen=true;
  iframe.style.cssText='width:100%;height:auto;aspect-ratio:16/9;min-height:200px;min-width:200px;border:0;display:block';
  frame.append(iframe);frame.hidden=false;close.hidden=false;active=true;
  status.textContent='Player aberto. Pressione Play no próprio YouTube. Esta opção ainda não publica a faixa automaticamente.';
 });
 close.addEventListener('click',()=>reset());
 // Do not let the embedded player keep playing in hidden panels or tabs.
 const visible=()=>document.visibilityState==='visible'&&panel.getClientRects().length>0&&panel.getBoundingClientRect().width>=200;
 document.addEventListener('visibilitychange',()=>{if(active&&!visible())reset('Player fechado ao sair da aba.');});
 const observer=new MutationObserver(()=>{if(active&&!visible())reset('Player fechado ao sair do perfil.');});
 observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','class','style']});
 window.addEventListener('pagehide',()=>reset());
}
