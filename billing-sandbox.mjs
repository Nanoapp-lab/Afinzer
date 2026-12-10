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
 const read=(store)=>{try{return store.getItem(key);}catch{return null;}};
 const stored=()=>storedBillingRecord(read(localStorage),read(sessionStorage));
 let record=stored()||{attempt:crypto.randomUUID(),id:null},ready=false,busy=false;
 const save=()=>{const v=JSON.stringify(record);try{localStorage.setItem(key,v);}catch{}try{sessionStorage.setItem(key,v);}catch{}};
 const call=(action,extra={})=>authenticated('/functions/v1/afinzer-pagamentos-teste',{method:'POST',body:JSON.stringify({action,...extra})});
 const experimentKey=key+'_anonymous_orders_v2';
 const experiment=()=>{try{const e=JSON.parse(localStorage.getItem(experimentKey)||'null');return e&&recoveryRecord(e.attempt,e.id)&&typeof e.email==='string'?e:null;}catch{return null;}};
 const active=experiment();
 if(active?.id)record={attempt:active.attempt,id:active.id};
 if(active)$('billing-buyer-email').value=active.email;
 $('billing-person').textContent=user.email||'Administrador autenticado';
 function showSummary(r,attempt){
   const e=experiment();
   $('billing-email').textContent=e?.attempt===attempt?e.email:'Não informado nesta tentativa';
   const states={aprovado:'Aprovado',pendente:'Pendente',recusado:'Recusado',cancelado:'Cancelado',reembolsado:'Reembolsado'};
   const el=$('billing-result');el.textContent=states[r.state]||'Não confirmado';el.dataset.state=r.state;
   $('billing-confirmed').textContent=new Date().toLocaleString('pt-BR');
 }
 const sync=()=>{$('billing-buyer-create').disabled=busy||!ready;$('billing-create').disabled=busy||!ready||!!record.id;$('billing-check').disabled=busy||!ready;$('billing-recover').disabled=busy||!ready;$('billing-reset').disabled=busy||!record.id;$('billing-diagnostic').disabled=busy;};
 const clearCheckout=()=>{const a=$('billing-checkout');a.hidden=true;a.removeAttribute('href');$('billing-checkout-area').hidden=true;};
 const run=async fn=>{if(busy)return;busy=true;sync();try{await fn();}catch(error){clearCheckout();$('billing-status').textContent=orderErrorMessage(error);}finally{busy=false;sync();}};
 function display(r,attempt=record.attempt){
   clearCheckout();
   if(r?.environment!=='test'||r?.premium_activated!==false||!TEST_ORDER.test(r.id||''))throw Error('Ambiente divergente');
   const url=safeTestCheckout(r);
   record={attempt,id:r.id};save();showSummary(r,attempt);
   $('billing-reference').value='afinzer-sandbox-'+attempt;$('billing-order-id').value=r.id;
   $('billing-status').textContent='Resultado simulado: '+r.state+'. Nenhum plano alterado.'+(r.state==='pendente'&&!url?' O Mercado Pago não retornou link de pagamento nesta consulta.':'');
   if(url){const a=$('billing-checkout');a.href=url;a.hidden=false;$('billing-checkout-area').hidden=false;}
 }
 async function consult(candidate){
   clearCheckout();
   const r=await call(candidate.id?'consultar':'recuperar',candidate);
   if(r?.not_found===true&&r.environment==='test'&&r.premium_activated===false){$('billing-status').textContent='Pedido não localizado para esta referência. Confira o ID ou a referência original; nenhum pedido foi criado.';return;}
   display(r,candidate.attempt);
 }
 $('billing-diagnostic').addEventListener('click',()=>void run(async()=>{ready=false;clearCheckout();const r=await call('diagnostico');const result=billingDiagnostic(r);ready=result.ready;$('billing-status').textContent=result.message;if(ready){const e=experiment();record=e?.id?{attempt:e.attempt,id:e.id}:stored()||record;if(record.id)await consult(record);}}));
 $('billing-create').addEventListener('click',()=>void run(async()=>{if(!ready)return;record=stored()||record;if(record.id){await consult(record);return;}save();display(await call('criar',{attempt:record.attempt}));}));
 $('billing-buyer-create').addEventListener('click',()=>void run(async()=>{
   if(!ready)return;
   const email=$('billing-buyer-email').value.trim().toLowerCase();
   if(email.length>254||!/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(email)){ $('billing-status').textContent=orderErrorMessage(new Error('MP_TEST_BUYER_INVALID'));return;}
   let exp;
   try{exp=JSON.parse(localStorage.getItem(experimentKey)||'null');}catch{}
   if(exp&&exp.email!==email){$('billing-status').textContent='Já existe uma tentativa específica com outro comprador. Não criaremos uma duplicata.';return;}
   if(!exp){if(!window.confirm('Criar um pedido separado de R$ 9,90 exclusivamente fictícios, usando o fluxo anônimo documentado? O pedido anterior será preservado.'))return;exp={attempt:crypto.randomUUID(),email,previous:stored()||record};localStorage.setItem(experimentKey,JSON.stringify(exp));}
   if(!UUID.test(exp.attempt)||exp.email!==email)throw Error('Tentativa inválida');
   clearCheckout();
   if(exp.id){await consult({attempt:exp.attempt,id:exp.id});return;}
   const r=await call('criar_anonimo',{attempt:exp.attempt,buyer:email});
   if(r?.environment!=='test'||r?.premium_activated!==false||!TEST_ORDER.test(r.id||''))throw Error('Ambiente divergente');
   exp.id=r.id;localStorage.setItem(experimentKey,JSON.stringify(exp));display(r,exp.attempt);
 }));
 $('billing-check').addEventListener('click',()=>void run(async()=>{if(!ready)return;record=stored()||record;await consult(record);}));
 $('billing-recover').addEventListener('click',()=>void run(async()=>{if(!ready)return;const candidate=recoveryRecord($('billing-reference').value,$('billing-order-id').value);if(!candidate){$('billing-status').textContent='Informe a referência de tentativa válida e, opcionalmente, o ID ORDTST.';return;}await consult(candidate);}));
 $('billing-reset').addEventListener('click',()=>{if(busy||!window.confirm('Iniciar outra tentativa fictícia? O pedido anterior continuará existindo.'))return;try{const e=experiment();if(e){localStorage.setItem(experimentKey+'_previous_'+e.attempt,JSON.stringify(e));localStorage.removeItem(experimentKey);}}catch{$('billing-status').textContent='Não foi possível preparar nova tentativa.';return;}record={attempt:crypto.randomUUID(),id:null};save();clearCheckout();$('billing-result').textContent='Não consultado';$('billing-result').dataset.state='';$('billing-email').textContent='—';$('billing-confirmed').textContent='—';$('billing-reference').value='';$('billing-order-id').value='';$('billing-status').textContent='Nova tentativa preparada.';sync();});
 if(record.id){$('billing-reference').value='afinzer-sandbox-'+record.attempt;$('billing-order-id').value=record.id;}
 if(stored()||active?.id)save();
 sync();
 let rows=[],historyBusy=false;
 const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const renderHistory=()=>{
   const q=normalize($('billing-search').value),filter=$('billing-filter').value,body=$('billing-history-rows');body.replaceChildren();
   const found=rows.filter(r=>(!filter||r.state===filter)&&normalize([r.name,r.email].join(' ')).includes(q));
   for(const r of found){
     const tr=document.createElement('tr');
     const label={aprovado:'Aprovado',pendente:'Pendente',recusado:'Recusado',cancelado:'Cancelado',reembolsado:'Reembolsado'}[r.state]||'Não confirmado';
     const cells=[r.name?[r.name,r.email].filter(Boolean).join(' • '):r.email||'Não informado pelo Mercado Pago','Afinzer Premium (teste)','R$ 9,90',r.created_at?new Date(r.created_at).toLocaleString('pt-BR'):'Não informado',label];
     cells.forEach((value,i)=>{const td=document.createElement('td');td.textContent=value;if(i===4){td.className='billing-state';td.dataset.state=r.state;}tr.append(td);});body.append(tr);
   }
   if(!found.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.textContent='Nenhum pagamento encontrado para este filtro.';tr.append(td);body.append(tr);}
 };
 const loadHistory=async()=>{
   if(historyBusy)return;historyBusy=true;$('billing-history-refresh').disabled=true;$('billing-history-status').textContent='Consultando Mercado Pago…';
   try{const r=await call('historico');if(r?.environment!=='test'||r.premium_activated!==false||!Array.isArray(r.rows))throw Error('MP_SEARCH_INVALID');
     rows=r.rows.filter(x=>TEST_ORDER.test(x.id||'')&&x.amount==='9.90').map(x=>{const e=experiment();return {...x,email:x.email||(e?.id===x.id?e.email:null)};}).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
     $('billing-history-status').textContent=rows.length+' pedido(s) verificado(s)'+(r.complete?'.':' — consulta parcial (até 100 pedidos).');
   }catch(e){$('billing-history-status').textContent='Não foi possível consultar a lista: '+orderErrorMessage(e);rows=[];}finally{renderHistory();historyBusy=false;$('billing-history-refresh').disabled=false;}
 };
 $('billing-search').addEventListener('input',renderHistory);$('billing-filter').addEventListener('change',renderHistory);$('billing-history-refresh').addEventListener('click',()=>void loadHistory());
 $('billing-diagnostic').click();void loadHistory();
}
