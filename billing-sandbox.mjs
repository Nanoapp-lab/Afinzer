// Diagnóstico sem exposição de identificadores, tokens ou dados do vendedor.
export function billingDiagnostic(r){
 if(r?.environment!=='test'||r?.premium_activated!==false)return {ready:false,message:'Resposta inesperada. Pedidos bloqueados.'};
 if(r.token_configured!==true)return {ready:false,message:'Access Token de teste não localizado no servidor.'};
 if(r.seller_configured!==true)return {ready:false,message:'User ID do vendedor de teste não localizado no servidor.'};
 if(r.credential_responded!==true)return {ready:false,message:'Não foi possível confirmar a comunicação com o Mercado Pago.'};
 if(r.verified!==true)return {ready:false,message:'Credencial respondeu e User ID cadastrado, mas a identidade do vendedor de teste não foi confirmada. Pedidos bloqueados.'};
 return {ready:r.sandbox_enabled===true,message:r.sandbox_enabled===true?'Vendedor de teste confirmado. Sandbox liberado exclusivamente para simulações.':'Vendedor de teste confirmado. Criação de pedidos ainda bloqueada no servidor.'};
}
export function initBillingSandbox({authenticated,user}){
 const $=id=>document.getElementById(id);
 const key='afinzer_billing_test_'+user.id;
 let record={attempt:crypto.randomUUID(),id:null},ready=false,busy=false;
 try{const prior=JSON.parse(sessionStorage.getItem(key)||'null');if(prior?.attempt)record=prior;}catch{}
 const save=()=>sessionStorage.setItem(key,JSON.stringify(record));
 const call=(action,extra={})=>authenticated('/functions/v1/afinzer-pagamentos-teste',{method:'POST',body:JSON.stringify({action,...extra})});
 const sync=()=>{$('billing-create').disabled=busy||!ready||!!record.id;$('billing-check').disabled=busy||!ready||!record.id;$('billing-reset').disabled=busy||!record.id;$('billing-diagnostic').disabled=busy;};
 const run=async fn=>{if(busy)return;busy=true;sync();try{await fn();}catch{$('billing-status').textContent='Operação não confirmada. Nenhum plano foi alterado. Verifique a configuração ou tente consultar novamente.';}finally{busy=false;sync();}};
 $('billing-diagnostic').addEventListener('click',()=>void run(async()=>{ready=false;const r=await call('diagnostico');const result=billingDiagnostic(r);ready=result.ready;$('billing-status').textContent=result.message;}));
 function display(r){if(r?.environment!=='test'||r?.premium_activated!==false||!/^ORDTST[A-Z0-9]{10,80}$/.test(r.id||''))throw Error('Ambiente divergente');record.id=r.id;save();$('billing-status').textContent='Resultado simulado: '+r.state+'. Nenhum plano alterado.';const a=$('billing-checkout');a.hidden=true;a.removeAttribute('href');if(r.checkout){const u=new URL(r.checkout);if(u.origin!=='https://www.mercadopago.com.br'||u.pathname!=='/checkout/v1/redirect'||u.searchParams.get('order_id')!==r.id)throw Error('URL inválida');a.href=u.href;a.hidden=false;}}
 $('billing-create').addEventListener('click',()=>void run(async()=>{if(!ready||record.id)return;save();display(await call('criar',{attempt:record.attempt}));}));
 $('billing-check').addEventListener('click',()=>void run(async()=>{if(!ready||!record.id)return;display(await call('consultar',record));}));
 $('billing-reset').addEventListener('click',()=>{if(busy)return;record={attempt:crypto.randomUUID(),id:null};save();$('billing-checkout').hidden=true;$('billing-checkout').removeAttribute('href');$('billing-status').textContent='Nova tentativa preparada.';sync();});
 sync();
}
