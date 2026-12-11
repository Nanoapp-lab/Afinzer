import {readPlaying,origins,trustedPage,mediaOrigin,validResult} from './reader.mjs';
let busy=false,lastRead=0;
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 if(sender.id!==chrome.runtime.id||sender.frameId!==0||sender.tab?.incognito||!trustedPage(sender.url)||!trustedPage(sender.tab?.url)||m?.type!=='read-current'||m.consent!==true)return false;
 if(busy||Date.now()-lastRead<1500){reply({media:null,diagnostic:'web-busy'});return false;}
 busy=true;lastRead=Date.now();
 (async()=>{
  try{
   const granted=(await chrome.permissions.getAll()).origins||[];
   const allowed=origins.filter(o=>granted.includes(o));
   if(!allowed.length)return {media:null,diagnostic:'web-permission'};
   const tabs=(await chrome.tabs.query({audible:true})).filter(t=>Number.isInteger(t.id)&&!t.incognito&&!t.mutedInfo?.muted&&allowed.includes(mediaOrigin(t.url)+'/*'));
   if(!tabs.length)return {media:null,diagnostic:'web-no-playing'};
   if(tabs.length>4)return {media:null,diagnostic:'web-multiple'};
   const reads=await Promise.all(tabs.map(async t=>{
    try{
     const origin=mediaOrigin(t.url);
     const [result]=await chrome.scripting.executeScript({target:{tabId:t.id,frameIds:[0]},world:'MAIN',func:readPlaying});
     const current=await chrome.tabs.get(t.id);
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
