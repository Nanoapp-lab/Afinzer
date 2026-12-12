// No session tokens, network calls or persistent metadata pass through this bridge.
let pending=false;
window.addEventListener('message',event=>{
 const m=event.data;
 if(event.source!==window||event.origin!==location.origin||location.pathname!=='/app.html'||m?.type!=='afinzer-browser-read'||m.consent!==true||typeof m.id!=='string'||!/^[a-f0-9-]{36}$/i.test(m.id)||pending)return;
 pending=true;
 chrome.runtime.sendMessage({type:'read-current',consent:true}).then(r=>{
  window.postMessage({type:'afinzer-browser-result',id:m.id,media:r?.media||null,diagnostic:r?.diagnostic||'web-error'},location.origin);
 }).catch(()=>window.postMessage({type:'afinzer-browser-result',id:m.id,media:null,diagnostic:'web-error'},location.origin)).finally(()=>{pending=false;});
});
