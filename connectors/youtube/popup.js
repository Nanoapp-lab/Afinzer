const status=document.getElementById('status');
document.getElementById('read').addEventListener('click',async()=>{
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  const u=new URL(tab.url);
  if(u.protocol!=='https:'||!['www.youtube.com','music.youtube.com'].includes(u.hostname)){status.textContent='Abra uma aba do YouTube ou YouTube Music.';return;}
  const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
    const v=document.querySelector('video');
    if(!v||v.paused||v.ended||v.readyState<2)return null;
    if(document.querySelector('.ad-showing'))return null;
    const isMusic=location.hostname==='music.youtube.com';
    if(!isMusic&&!location.pathname.startsWith('/watch')&&!location.pathname.startsWith('/shorts/'))return null;
    const title=(isMusic?document.querySelector('ytmusic-player-bar .title')?.textContent:document.querySelector('ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1, #title h1')?.textContent)?.trim();
    const artist=(isMusic?document.querySelector('ytmusic-player-bar .byline')?.textContent:document.querySelector('ytd-watch-metadata ytd-channel-name #text')?.textContent)?.trim();
    return title?{title:title.slice(0,160),artist:(artist||'').slice(0,160),source:isMusic?'YouTube Music':'YouTube'}:null;
  }});
  status.textContent=result?result.source+' — '+result.title+(result.artist?' · '+result.artist:''):'Nenhuma mídia identificada em reprodução.';
 }catch{status.textContent='Não foi possível ler esta aba. Reabra a extensão na página do vídeo.';}
});