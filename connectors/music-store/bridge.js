// No session tokens, network calls or persistent metadata pass through this bridge.
const api=globalThis.browser||globalThis.chrome;
let pending=false;
window.addEventListener('message',e=>{if(e.source===window&&e.origin===location.origin&&location.pathname==='/app.html'&&e.data?.type==='afinzer-browser-ping'&&typeof e.data.id==='string'&&/^[a-f0-9-]{36}$/i.test(e.data.id)){api.runtime.sendMessage({type:'ping'}).then(r=>window.postMessage({type:'afinzer-browser-pong',id:e.data.id,installed:r?.installed===true,version:r?.version},location.origin)).catch(()=>{});}});
window.addEventListener('message',event=>{
 const m=event.data;
 if(event.source!==window||event.origin!==location.origin||location.pathname!=='/app.html'||m?.type!=='afinzer-browser-read'||m.consent!==true||typeof m.id!=='string'||!/^[a-f0-9-]{36}$/i.test(m.id)||pending)return;
 pending=true;
 api.runtime.sendMessage({type:'read-current',consent:true}).then(r=>{
  window.postMessage({type:'afinzer-browser-result',id:m.id,media:r?.media||null,diagnostic:r?.diagnostic||'web-error'},location.origin);
 }).catch(()=>window.postMessage({type:'afinzer-browser-result',id:m.id,media:null,diagnostic:'web-error'},location.origin)).finally(()=>{pending=false;});
});
