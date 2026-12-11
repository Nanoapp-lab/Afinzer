import {origins} from './reader.mjs';
const status=document.getElementById('status');
async function refresh(){const ok=await chrome.permissions.contains({origins});status.textContent=ok?'Acesso autorizado. Ative o compartilhamento no perfil.':'Permissões opcionais ainda não concedidas para todos os players.';}
document.getElementById('grant').onclick=async()=>{try{await chrome.permissions.request({origins});await refresh();}catch{status.textContent='Não foi possível autorizar.';}};
document.getElementById('revoke').onclick=async()=>{try{await chrome.permissions.remove({origins});status.textContent='Acesso revogado. A publicação anterior expira automaticamente.';}catch{status.textContent='Não foi possível revogar.';}};
void refresh();
