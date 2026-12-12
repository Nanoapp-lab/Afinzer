import {origins} from './reader.mjs';
const api=globalThis.browser||globalThis.chrome;
const gecko=typeof globalThis.browser!=='undefined'&&typeof globalThis.browser.runtime.getBrowserInfo==='function';
const data=gecko?{data_collection:['websiteActivity','websiteContent']}:{};
const status=document.getElementById('status');
async function refresh(){const web=await api.permissions.contains({origins,...data}),native=await api.permissions.contains({permissions:['nativeMessaging'],...data});status.textContent=(web?'Players web autorizados.':'Players web não autorizados.')+' '+(native?'Leitor Windows autorizado (instalação separada).':'Leitor Windows não autorizado.');}
document.getElementById('grant').onclick=async()=>{try{await api.permissions.request({origins,...data});await refresh();}catch{status.textContent='Não foi possível autorizar.';}};
document.getElementById('native').onclick=async()=>{try{await api.permissions.request({permissions:['nativeMessaging'],...data});await refresh();}catch{status.textContent='Não foi possível autorizar o leitor.';}};
document.getElementById('revoke').onclick=async()=>{try{await api.permissions.remove({origins,permissions:['nativeMessaging'],...data});await refresh();}catch{status.textContent='Confira as permissões nas configurações da extensão.';}};
void refresh();
