export function initBillingSandbox({authenticated,user}){
 const $=id=>document.getElementById(id);
 const key='afinzer_billing_test_'+user.id;
 let record={attempt:crypto.randomUUID(),id:null},ready=false,busy=false;
 try{const prior=JSON.parse(sessionStorage.getItem(key)||'null');if(prior?.attempt)record=prior;}catch{}
 const save=()=>sessionStorage.setItem(key,JSON.stringify(record));
 const call=(action,extra={})=>authenticated('/functions/v1/afinzer-pagamentos-teste',{method:'POST',body:JSON.stringify({action,...extra})});
 const sync=()=>{$('billing-create').disabled=busy||!ready||!!record.id;$('billing-check').disabled=busy||!ready||!record.id;$('billing-reset').disabled=busy||!record.id;$('billing-diagnostic').disabled=busy;};
 const run=async fn=>{if(busy)return;busy=true;sync();try{await fn();}catch{$('billing-status').textContent='Operação não confirmada. Nenhum plano foi alterado. Verifique a configuração ou tente consultar novamente.';}finally{busy=false;sync();}};
 $('billing-diagnostic').addEventListener('click',()=>void run(async()=>{const r=await call('diagnostico');ready=r?.sandbox_enabled===true;$('billing-status').textContent=ready?'Vendedor de teste confirmado. Sandbox liberado somente para simulações.':r?.credential_responded?'Credencial respondeu. Sandbox bloqueado até conferir o ID do vendedor de teste e habilitar o teste.':'Credencial ainda não confirmada.';}));
 function display(r){if(r?.environment!=='test'||r?.premium_activated!==false||!/^ORDTST[A-Z0-9]{10,80}$/.test(r.id||''))throw Error('Ambiente divergente');record.id=r.id;save();$('billing-status').textContent='Resultado simulado: '+r.state+'. Nenhum plano alterado.';const a=$('billing-checkout');a.hidden=true;a.removeAttribute('href');if(r.checkout){const u=new URL(r.checkout);if(u.origin!=='https://www.mercadopago.com.br'||u.pathname!=='/checkout/v1/redirect'||u.searchParams.get('order_id')!==r.id)throw Error('URL inválida');a.href=u.href;a.hidden=false;}}
 $('billing-create').addEventListener('click',()=>void run(async()=>{if(!ready||record.id)return;save();display(await call('criar',{attempt:record.attempt}));}));
 $('billing-check').addEventListener('click',()=>void run(async()=>{if(!ready||!record.id)return;display(await call('consultar',record));}));
 $('billing-reset').addEventListener('click',()=>{if(busy)return;record={attempt:crypto.randomUUID(),id:null};save();$('billing-checkout').hidden=true;$('billing-checkout').removeAttribute('href');$('billing-status').textContent='Nova tentativa preparada.';sync();});
 sync();
}
