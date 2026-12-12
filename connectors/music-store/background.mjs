import {readPlaying,origins,trustedPage,mediaOrigin,validResult} from './reader.mjs';
const api=globalThis.browser||globalThis.chrome;
const gecko=typeof globalThis.browser!=='undefined'&&typeof globalThis.browser.runtime.getBrowserInfo==='function';
async function nativeRead(){
 if(!await api.permissions.contains({permissions:['nativeMessaging']}))return {media:null,diagnostic:'web-no-playing'};
 try{
  const result=await api.runtime.sendNativeMessage('br.com.afinzer.music',{type:'read-current',consent:true});
  const t=result?.media;
  if(t&&['vlc','windows','spotify'].includes(t.source)&&['music','media','video'].includes(t.kind)&&typeof t.title==='string'&&t.title.length>0&&t.title.length<=160&&typeof t.artist==='string'&&t.artist.length<=160&&!/[\\/\u0000-\u001f\u007f]/.test(t.title+t.artist))return {media:{source:t.source,kind:t.kind,title:t.title,artist:t.artist},diagnostic:'captured-native'};
  return {media:null,diagnostic:typeof result?.diagnostic==='string'?result.diagnostic:'web-no-playing'};
 }catch{return {media:null,diagnostic:'native-unavailable'};}
}
let busy=false,lastRead=0;
api.runtime.onMessage.addListener((m,sender,reply)=>{
 if(sender.id!==api.runtime.id||sender.frameId!==0||sender.tab?.incognito||!trustedPage(sender.url)||!trustedPage(sender.tab?.url)||!['read-current','ping'].includes(m?.type))return false;
 if(m.type==='ping'){reply({installed:true,version:api.runtime.getManifest().version});return false;}
 if(m.consent!==true)return false;
 if(busy||Date.now()-lastRead<1500){reply({media:null,diagnostic:'web-busy'});return false;}
 busy=true;lastRead=Date.now();
 (async()=>{
  try{
   const perms=await api.permissions.getAll();
   if(gecko&&(!perms.data_collection?.includes('websiteContent')||!perms.data_collection?.includes('websiteActivity')))return {media:null,diagnostic:'web-permission'};
   const granted=perms.origins||[];
   const allowed=origins.filter(o=>granted.includes(o));
   if(!allowed.length){if(await api.permissions.contains({permissions:['nativeMessaging']}))return nativeRead();return {media:null,diagnostic:'web-permission'};}
   const tabs=(await api.tabs.query({audible:true})).filter(t=>Number.isInteger(t.id)&&!t.incognito&&!t.mutedInfo?.muted&&allowed.includes(mediaOrigin(t.url)+'/*'));
   if(!tabs.length)return nativeRead();
   if(tabs.length>4)return {media:null,diagnostic:'web-multiple'};
   const reads=await Promise.all(tabs.map(async t=>{
    try{
     const origin=mediaOrigin(t.url);
     const [result]=await api.scripting.executeScript({target:{tabId:t.id,frameIds:[0]},world:'MAIN',func:readPlaying});
     const current=await api.tabs.get(t.id);
     if(!current.audible||current.mutedInfo?.muted||mediaOrigin(current.url)!==origin||current.url!==t.url)return null;
     return validResult(result?.result,origin)?result.result:null;
    }catch{return null;}
   }));
   const media=reads.filter(Boolean);
   return media.length===1?{media:media[0],diagnostic:'captured-web'}:{media:null,diagnostic:media.length>1?'web-multiple':'web-no-metadata'};
  }catch{return {media:null,diagnostic:'web-error'};}
 })().then(reply,()=>reply({media:null,diagnostic:'web-error'})).finally(()=>{busy=false;});
 return true;
});
