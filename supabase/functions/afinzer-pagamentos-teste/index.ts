import {historyRow} from './history.mjs';
import {testSeller,orderBody,validatedOrder,UUID,TEST_ORDER,APP_ID,OrderValidationError,validTestBuyer} from './orders.mjs';
const base=Deno.env.get('SUPABASE_URL')||'';
function publicKey(){try{return Deno.env.get('SUPABASE_ANON_KEY')||JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||'';}catch{return '';}}
const key=publicKey();
const origins=new Set(['https://afinzer.com.br','https://www.afinzer.com.br']);
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Origin':origins.has(origin)?origin:'https://afinzer.com.br','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'};
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply(405,{error:'Método não permitido'});
 if(origin&&!origins.has(origin))return reply(403,{error:'Origem não permitida'});
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer\s+\S+$/i.test(auth)||!key||!base)return reply(401,{error:'Autenticação obrigatória'});
 const h={apikey:key,Authorization:auth,'Content-Type':'application/json'};
 try{
   const user=await fetch(base+'/auth/v1/user',{headers:h,signal:AbortSignal.timeout(8000)});
   if(!user.ok)return reply(401,{error:'Sessão inválida'});
   const admin=await fetch(base+'/rest/v1/rpc/moderacao_eh_admin',{method:'POST',headers:h,body:'{}',signal:AbortSignal.timeout(8000)});
   if(!admin.ok||await admin.json()!==true)return reply(403,{error:'Apenas administração'});
   const raw=await req.text();if(raw.length>4000)return reply(413,{error:'Solicitação inválida'});
   const input=JSON.parse(raw);
   if(!['diagnostico','criar','criar_com_comprador','criar_anonimo','historico','consultar','recuperar'].includes(input?.action))return reply(400,{error:'Ação inválida'});
   const token=Deno.env.get('MERCADO_PAGO_TEST_ACCESS_TOKEN')||'';
   const seller=Deno.env.get('MERCADO_PAGO_TEST_SELLER_ID')||'';
   const armed=Deno.env.get('MERCADO_PAGO_ENABLE_SANDBOX')==='true';
   const diagnostic={environment:'test',token_configured:!!token,seller_configured:!!seller,sandbox_enabled:false,verified:false,premium_activated:false};
   if(!token)return reply(input.action==='diagnostico'?200:503,diagnostic);
   const mpHeaders={Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json'};
   // Official read-only identity endpoint. Never print or return account data.
   const me=await fetch('https://api.mercadolibre.com/users/me',{headers:mpHeaders,redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!me.ok)return reply(503,{...diagnostic,error:'Não foi possível validar a credencial de teste'});
   const account=await me.json();
   const verified=testSeller(account,seller);
   const status={...diagnostic,verified,credential_responded:true,sandbox_enabled:verified&&armed};
   if(input.action==='diagnostico')return reply(200,status);
   if(!verified||!armed)return reply(403,{error:'Sandbox bloqueado: confirme o vendedor de teste e habilite somente o teste'});
   if(input.action!=='historico'&&!UUID.test(input.attempt||''))return reply(400,{error:'Identificador inválido'});
   const expectedApp=Deno.env.get('MERCADO_PAGO_TEST_APP_ID')||APP_ID;
   if(!/^[0-9]+$/.test(expectedApp))return reply(403,{error:'MP_APP_CONFIG_INVALID'});
   if(input.action==='historico'){
     const now=Date.now(),rows=[],seen=new Set<string>();let total=0,scanned=0,complete=false;
     for(let page=0;page<5;page++){
       const query=new URLSearchParams({begin_date:new Date(now-29*86400000).toISOString(),end_date:new Date(now).toISOString(),limit:'20',offset:String(page*20)});
       const search=await fetch('https://api.mercadopago.com/v1/orders?'+query,{headers:mpHeaders,redirect:'error',signal:AbortSignal.timeout(8000)});
       if(!search.ok)return reply(502,{error:'MP_SEARCH_HTTP_'+search.status});
       const found=await search.json();total=Number(found.paging?.total);
       if(!Array.isArray(found.data)||!Number.isInteger(total)||total<0)return reply(502,{error:'MP_SEARCH_INVALID'});
       for(const p of found.data){const row=historyRow(p,seller,expectedApp);if(row&&!seen.has(row.id)){rows.push(row);seen.add(row.id);}}
       scanned+=found.data.length;
       if(scanned>=total||!found.data.length){complete=scanned>=total;break;}
       if(found.data.length!==20)break;
     }
     return reply(200,{environment:'test',premium_activated:false,rows,complete,days:29});
   }
   let result;
   if(input.action==='recuperar'){
     // Read-only: locate the same attempt, even when the original response was lost.
     const now=Date.now();
     const query=new URLSearchParams({begin_date:new Date(now-7*86400000).toISOString(),end_date:new Date(now).toISOString(),external_reference:'afinzer-sandbox-'+input.attempt,limit:'2'});
     const search=await fetch('https://api.mercadopago.com/v1/orders?'+query,{headers:mpHeaders,redirect:'error',signal:AbortSignal.timeout(10000)});
     if(!search.ok)return reply(502,{error:'MP_SEARCH_HTTP_'+search.status});
     const found=await search.json();
     if(!Array.isArray(found.data))return reply(502,{error:'MP_SEARCH_INVALID'});
     if(found.data.length===0)return reply(200,{environment:'test',premium_activated:false,not_found:true});
     if(found.data.length!==1||Number(found.paging?.total||1)!==1)return reply(409,{error:'MP_MULTIPLE_ORDERS'});
     const item=found.data[0];
     if(!TEST_ORDER.test(item?.id||'')||item.external_reference!=='afinzer-sandbox-'+input.attempt||String(item.user_id)!==seller)return reply(409,{error:'MP_SEARCH_MISMATCH'});
     result=await fetch('https://api.mercadopago.com/v1/orders/'+encodeURIComponent(item.id),{headers:mpHeaders,redirect:'error',signal:AbortSignal.timeout(10000)});
   }else if(input.action==='criar'||input.action==='criar_com_comprador'||input.action==='criar_anonimo'){
     const buyer=input.action==='criar'?null:input.buyer;
     if(input.action!=='criar'&&(!validTestBuyer(buyer)||buyer.toLowerCase()===String(account.email||'').toLowerCase()))return reply(400,{error:'MP_TEST_BUYER_INVALID'});
     result=await fetch('https://api.mercadopago.com/v1/orders',{method:'POST',headers:{...mpHeaders,'X-Idempotency-Key':input.attempt},body:JSON.stringify(orderBody(input.attempt,buyer)),redirect:'error',signal:AbortSignal.timeout(15000)});
   }else{
     if(!TEST_ORDER.test(input.id||''))return reply(400,{error:'Somente pedido de teste'});
     result=await fetch('https://api.mercadopago.com/v1/orders/'+encodeURIComponent(input.id),{headers:mpHeaders,redirect:'error',signal:AbortSignal.timeout(10000)});
   }
   if(!result.ok){
     console.warn('afinzer sandbox: provider HTTP '+result.status);
     return reply(502,{error:'MP_ORDER_HTTP_'+result.status});
   }
   const data=await result.json();
   if(input.action==='consultar'&&data.id!==input.id)return reply(502,{error:'Pedido divergente'});
   return reply(200,validatedOrder(data,seller,input.attempt,expectedApp));
 }catch(error){
   if(error instanceof OrderValidationError){console.warn('afinzer sandbox: '+error.code);return reply(409,{error:error.code});}
   console.warn('afinzer sandbox: transport or unexpected response');
   return reply(503,{error:'MP_RESPONSE_UNCONFIRMED'});
 }
});
