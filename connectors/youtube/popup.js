const status=document.getElementById('status'),key=document.getElementById('key');
document.getElementById('share').addEventListener('click',async()=>{
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});const u=new URL(tab.url);
  if(u.protocol!=='https:'||!['www.youtube.com','music.youtube.com'].includes(u.hostname)||tab.incognito){status.textContent='Abra uma aba normal do YouTube ou YouTube Music.';return;}
  if(!/^[a-f0-9]{64}$/.test(key.value.trim())){status.textContent='Informe o código temporário do perfil.';return;}
  const run=crypto.randomUUID();
  if(!await chrome.runtime.sendMessage({type:'pair',tab:tab.id,key:key.value.trim(),run})){throw Error('pair');}
  key.value='';
  await chrome.scripting.executeScript({target:{tabId:tab.id},func:(run)=>{
    let prev='',last=0,busy=false;
    const read=async()=>{
      if(busy)return;busy=true;
      try{
        const v=document.querySelector('video'),music=location.hostname==='music.youtube.com';
        let t='',a='';
        if(v&&!v.paused&&!v.ended&&v.readyState>=2&&!document.querySelector('.ad-showing')&&(music||location.pathname==='/watch'||location.pathname.startsWith('/shorts/'))){
          t=(music?document.querySelector('ytmusic-player-bar .title')?.textContent:document.querySelector('ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1, #title h1')?.textContent)||'';
          a=(music?document.querySelector('ytmusic-player-bar .byline')?.textContent:document.querySelector('ytd-watch-metadata ytd-channel-name #text')?.textContent)||'';
        }
        const clean=s=>s.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,160);
        const payload={type:'update',run,title:clean(t),artist:clean(a),kind:music?'music':'video'};
        const sig=JSON.stringify(payload);
        if(sig!==prev||Date.now()-last>15000){
          const ok=await chrome.runtime.sendMessage(payload);if(ok===false){clearInterval(timer);return;}
          prev=sig;last=Date.now();
        }
      }catch{clearInterval(timer);}finally{busy=false;}
    };
    const timer=setInterval(read,4000);void read();
  },args:[run]});
  status.textContent='Compartilhamento iniciado nesta aba. Mantenha o Afinzer aberto. Reautorize se recarregar o YouTube.';
 }catch{await chrome.runtime.sendMessage({type:'stop'}).catch(()=>{});status.textContent='Não foi possível iniciar o compartilhamento.';}
});
document.getElementById('stop').addEventListener('click',async()=>{await chrome.runtime.sendMessage({type:'stop'}).catch(()=>{});status.textContent='Compartilhamento desligado.';});