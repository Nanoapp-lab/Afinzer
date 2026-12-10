// Diagnóstico sem exposição de identificadores, tokens ou dados do vendedor.
export function billingDiagnostic(r){
 if(r?.environment!=='test'||r?.premium_activated!==false)return {ready:false,message:'Resposta inesperada. Pedidos bloqueados.'};
 if(r.token_configured!==true)return {ready:false,message:'Access Token de teste não localizado no servidor.'};
 if(r.seller_configured!==true)return {ready:false,message:'User ID do vendedor de teste não localizado no servidor.'};
 if(r.credential_responded!==true)return {ready:false,message:'Não foi possível confirmar a comunicação com o Mercado Pago.'};
 if(r.verified!==true)return {ready:false,message:'Credencial respondeu e User ID cadastrado, mas a identidade do vendedor de teste não foi confirmada. Pedidos bloqueados.'};
 return {ready:r.sandbox_enabled===true,message:r.sandbox_enabled===true?'Vendedor de teste confirmado. Sandbox liberado exclusivamente para simulações.':'Vendedor de teste confirmado. Criação de pedidos ainda bloqueada no servidor.'};
}
export function orderErrorMessage(error){
 const code=error?.message||'';
 const messages={
 MP_TEST_BUYER_INVALID:'Informe um endereço de e-mail válido, diferente do vendedor. Não é necessário criar uma conta de teste.',
 MP_TEST_ORDER_ID:'Identificador retornado não corresponde a um pedido de teste. Checkout bloqueado.',
 MP_SELLER_MISMATCH:'O vendedor do pedido diverge do vendedor de teste. Checkout bloqueado.',
 MP_APP_MISMATCH:'O número da aplicação retornado diverge da configuração. Confira o N.º da aplicação na seção Conta de teste do Mercado Pago.',
 MP_APP_CONFIG_INVALID:'O número da aplicação de teste configurado no servidor é inválido.',
 MP_COUNTRY_MISMATCH:'País ou moeda não correspondem ao pedido brasileiro em reais.',
 MP_TYPE_MISMATCH:'O tipo de pedido não corresponde ao Checkout Pro.',
 MP_REFERENCE_MISMATCH:'A referência retornada não corresponde à tentativa atual.',
 MP_AMOUNT_MISMATCH:'O valor retornado não corresponde ao valor fictício.',
 MP_CHECKOUT_INVALID:'O endereço do checkout retornado não passou na verificação de segurança.',
 MP_MULTIPLE_ORDERS:'Mais de um pedido encontrado. Não inicie outra tentativa.',
 MP_SEARCH_INVALID:'Resposta de busca inesperada. Nenhum novo pedido foi criado pela consulta.',
 MP_SEARCH_MISMATCH:'Pedido encontrado não corresponde à tentativa de teste.',
 MP_RESPONSE_UNCONFIRMED:'Resposta não confirmada. Consulte a tentativa antes de criar outro pedido.'
 };
 if(Object.hasOwn(messages,code))return messages[code];
 if(/^MP_(ORDER|SEARCH)_HTTP_[1-5][0-9]{2}$/.test(code))return 'Mercado Pago retornou HTTP '+code.slice(-3)+'. Consulte a tentativa original; nenhum plano foi alterado.';
 return 'Operação não confirmada. Nenhum plano foi alterado. Consulte a tentativa original.';
}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TEST_ORDER=/^ORDTST[A-Z0-9]{10,80}$/;
export function recoveryRecord(reference,id=''){
 const attempt=String(reference||'').trim().replace(/^afinzer-sandbox-/,'');
 const order=String(id||'').trim();
 if(!UUID.test(attempt)||order&&!TEST_ORDER.test(order))return null;
 return {attempt,id:order||null};
}
export function storedBillingRecord(persistent,session){
 for(const raw of [persistent,session]){
  try{const v=JSON.parse(raw||'null');if(v){const record=recoveryRecord(v.attempt,v.id);if(record)return record;}}catch{}
 }
 return null;
}
export function safeTestCheckout(r){
 if(r?.environment!=='test'||r?.premium_activated!==false||r.state!=='pendente'||!TEST_ORDER.test(r.id||'')||!r.checkout)return null;
 const u=new URL(r.checkout);
 if(u.origin!=='https://www.mercadopago.com.br'||u.pathname!=='/checkout/v1/redirect'||u.searchParams.get('order_id')!==r.id||u.username||u.password)throw Error('MP_CHECKOUT_INVALID');
 return u.href;
}
export function initBillingSandbox({authenticated,user}){
 const $=id=>document.getElementById(id);
 const key='afinzer_billing_test_'+user.id;
 const currentKey=key+'_anonymous_orders_v2';
 const read=(k)=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch{return null;}};
 const getCurrent=()=>{const p=read(currentKey);return p&&recoveryRecord(p.attempt,p.id)&&typeof p.email==='string'?p:null;};
 const old=read(key);
 let current=getCurrent(),busy=false,ready=false;
 if(current)$('billing-buyer-email').value=current.email;
 const msg=s=>{$('billing-status').textContent=s;};
 const save=p=>{localStorage.setItem(currentKey,JSON.stringify(p));current=p;};
 const call=(action,extra={})=>authenticated('/functions/v1/afinzer-pagamentos-teste',{method:'POST',body:JSON.stringify({action,...extra})});
 const sync=()=>{$('billing-pay').disabled=busy;$('billing-check').disabled=busy||!current;$('billing-reset').disabled=busy||!current?.id;$('billing-diagnostic').disabled=busy;$('billing-recover').disabled=busy;$('billing-buyer-email').disabled=busy||!!current;};
 const clear=()=>{const a=$('billing-checkout');a.hidden=true;a.removeAttribute('href');$('billing-checkout-area').hidden=true;};
 const run=async fn=>{if(busy)return;busy=true;sync();try{await fn();}catch(error){clear();msg(orderErrorMessage(error));}finally{busy=false;sync();}};
 async function verify(){if(ready)return true;const r=billingDiagnostic(await call('diagnostico'));ready=r.ready;if(!ready)msg(r.message);return ready;}
 function display(r,p,{active=true}={}){
   clear();
   if(r?.environment!=='test'||r?.premium_activated!==false||!TEST_ORDER.test(r.id||'')||(p.id&&p.id!==r.id))throw Error('MP_RESPONSE_UNCONFIRMED');
   const url=safeTestCheckout(r);
   if(active)save({...p,id:r.id});
   $('billing-reference').value='afinzer-sandbox-'+p.attempt;$('billing-order-id').value=r.id;
   const states={pendente:'Aguardando pagamento fictício.',aprovado:'Pagamento fictício aprovado!',recusado:'Pagamento fictício recusado.',cancelado:'Pagamento fictício cancelado.',reembolsado:'Pagamento fictício reembolsado.'};
   msg((active?'':'Pedido anterior: ')+(states[r.state]||'Estado não confirmado.')+' Nenhum plano alterado.');
   if(active&&url){const a=$('billing-checkout');a.href=url;a.hidden=false;$('billing-checkout-area').hidden=false;}
 }
 async function consult(p,active=true){
   const r=await call(p.id?'consultar':'recuperar',{attempt:p.attempt,id:p.id});
   if(r?.not_found===true&&r.environment==='test'&&r.premium_activated===false){clear();msg('Pedido não localizado. Nenhuma nova cobrança foi criada pela consulta.');return;}
   display(r,p,{active});
 }
 $('billing-pay').addEventListener('click',()=>void run(async()=>{
   clear();msg('Verificando ambiente de teste…');if(!await verify())return;
   current=getCurrent()||current;
   if(current?.id){await consult(current);return;}
   const email=current?.email||$('billing-buyer-email').value.trim().toLowerCase();
   if(email.length>254||!/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(email)){msg(orderErrorMessage(new Error('MP_TEST_BUYER_INVALID')));return;}
   if(!current)save({attempt:crypto.randomUUID(),email});
   msg('Preparando checkout fictício…');
   display(await call('criar_anonimo',{attempt:current.attempt,buyer:current.email}),current);
 }));
 $('billing-check').addEventListener('click',()=>void run(async()=>{if(current&&await verify())await consult(current);}));
 $('billing-diagnostic').addEventListener('click',()=>void run(async()=>{ready=false;if(await verify())msg('Ambiente de teste verificado.');}));
 $('billing-recover').addEventListener('click',()=>void run(async()=>{const p=recoveryRecord($('billing-reference').value,$('billing-order-id').value);if(!p){msg('Informe a referência válida do pedido anterior.');return;}if(await verify())await consult(p,false);}));
 $('billing-reset').addEventListener('click',()=>{if(busy||!current?.id||!window.confirm('Preparar uma nova simulação? O pedido anterior ficará registrado.'))return;try{localStorage.setItem(currentKey+'_previous',JSON.stringify(current));localStorage.removeItem(currentKey);current=null;clear();msg('Pronto para uma nova simulação.');sync();}catch{msg('Não foi possível preparar a nova tentativa.');}});
 const initial=current||old;
 if(initial&&recoveryRecord(initial.attempt,initial.id)){$('billing-reference').value='afinzer-sandbox-'+initial.attempt;$('billing-order-id').value=initial.id||'';}
 sync();
}
