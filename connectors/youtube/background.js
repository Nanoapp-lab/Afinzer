const STORE='afinzer_media_pair';
const allowed=url=>{try{const u=new URL(url);return u.protocol==='https:'&&['www.youtube.com','music.youtube.com'].includes(u.hostname);}catch{return false}};
const get=async()=>(await chrome.storage.session.get(STORE))[STORE];
async function publish(p,title='',artist='',kind='video'){
 const r=await fetch('https://bzjwgvnyfunlwxfzbbbc.supabase.co/rest/v1/rpc/afinzer_music_push',{method:'POST',headers:{apikey:'sb_publishable_RX499hxGk3MI_WRF33POng_HcbiCl1O','Content-Type':'application/json'},body:JSON.stringify({p_key:p.key,p_source:'youtube',p_title:title,p_artist:artist,p_kind:kind}),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(8000)});
 return r.ok&&(await r.text()).trim()==='true';
}
async function stop(){const p=await get();await chrome.storage.session.remove(STORE);if(p){try{await publish(p)}catch{}}return true;}
let queue=Promise.resolve();
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 const task=async()=>{
  if(sender.url===chrome.runtime.getURL('popup.html')&&m.type==='stop')return stop();
  if(sender.url===chrome.runtime.getURL('popup.html')&&m.type==='pair'&&Number.isInteger(m.tab)&&/^[a-f0-9]{64}$/.test(m.key||'')){
   const tab=await chrome.tabs.get(m.tab);if(tab.incognito||!allowed(tab.url))return false;
   await stop();await chrome.storage.session.set({[STORE]:{key:m.key,tab:m.tab,run:m.run}});return true;
  }
  if(m.type!=='update'||!allowed(sender.url)||sender.frameId!==0||sender.tab?.incognito)return false;
  const p=await get();if(!p||p.tab!==sender.tab?.id||p.run!==m.run||typeof m.title!=='string'||typeof m.artist!=='string'||!['music','video'].includes(m.kind))return false;
  try{const ok=await publish(p,m.title.slice(0,160),m.artist.slice(0,160),m.kind);if(!ok)await chrome.storage.session.remove(STORE);return ok;}catch{return true;}
 };
 queue=queue.then(task,task).then(reply,()=>reply(false));return true;
});
chrome.tabs.onRemoved.addListener(id=>{queue=queue.then(async()=>{const p=await get();if(p?.tab===id)await stop();});});