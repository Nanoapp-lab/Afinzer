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
export function safeTestCheckout(r){
 if(r?.environment!=='test'||r?.premium_activated!==false||r.state!=='pendente'||!/^ORDTST[A-Z0-9]{10,80}$/.test(r.id||'')||!r.checkout)return null;
 const u=new URL(r.checkout);
 if(u.origin!=='https://www.mercadopago.com.br'||u.pathname!=='/checkout/v1/redirect'||u.searchParams.get('order_id')!==r.id||u.username||u.password)throw Error('MP_CHECKOUT_INVALID');
 return u.href;
}
export function initBillingSandbox({authenticated,user}){
 const $=id=>document.getElementById(id);
 const key='afinzer_billing_test_'+user.id;
 let record={attempt:crypto.randomUUID(),id:null},ready=false,busy=false;
 try{const prior=JSON.parse(sessionStorage.getItem(key)||'null');if(prior?.attempt)record=prior;}catch{}
 const save=()=>sessionStorage.setItem(key,JSON.stringify(record));
 const call=(action,extra={})=>authenticated('/functions/v1/afinzer-pagamentos-teste',{method:'POST',body:JSON.stringify({action,...extra})});
 const sync=()=>{$('billing-create').disabled=busy||!ready||!!record.id;$('billing-check').disabled=busy||!ready;$('billing-reset').disabled=busy||!record.id;$('billing-diagnostic').disabled=busy;};
 const clearCheckout=()=>{const a=$('billing-checkout');a.hidden=true;a.removeAttribute('href');$('billing-checkout-area').hidden=true;};
 const run=async fn=>{if(busy)return;busy=true;sync();try{await fn();}catch(error){clearCheckout();$('billing-status').textContent=orderErrorMessage(error);}finally{busy=false;sync();}};
 $('billing-diagnostic').addEventListener('click',()=>void run(async()=>{ready=false;clearCheckout();const r=await call('diagnostico');const result=billingDiagnostic(r);ready=result.ready;$('billing-status').textContent=result.message;if(ready&&record.id)display(await call('consultar',record));}));
 function display(r){
   clearCheckout();
   if(r?.environment!=='test'||r?.premium_activated!==false||!/^ORDTST[A-Z0-9]{10,80}$/.test(r.id||''))throw Error('Ambiente divergente');
   record.id=r.id;save();
   const url=safeTestCheckout(r);
   $('billing-status').textContent='Resultado simulado: '+r.state+'. Nenhum plano alterado.'+(r.state==='pendente'&&!url?' O Mercado Pago não disponibilizou um link de pagamento nesta consulta.':'');
   if(url){const a=$('billing-checkout');a.href=url;a.hidden=false;$('billing-checkout-area').hidden=false;}
 }
 $('billing-create').addEventListener('click',()=>void run(async()=>{if(!ready||record.id)return;save();display(await call('criar',{attempt:record.attempt}));}));
 $('billing-check').addEventListener('click',()=>void run(async()=>{if(!ready)return;const r=await call(record.id?'consultar':'recuperar',record);if(r?.not_found===true&&r.environment==='test'&&r.premium_activated===false){$('billing-status').textContent='Nenhum pedido localizado nesta tentativa nos últimos sete dias. Se necessário, use Criar pedido simulado na mesma aba para repetir a mesma chave de tentativa.';return;}display(r);}));
 $('billing-reset').addEventListener('click',()=>{if(busy)return;record={attempt:crypto.randomUUID(),id:null};save();clearCheckout();$('billing-status').textContent='Nova tentativa preparada.';sync();});
 sync();
}
