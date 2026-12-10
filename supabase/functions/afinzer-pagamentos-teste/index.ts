import {testSeller,orderBody,validatedOrder,UUID,TEST_ORDER} from './orders.mjs';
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
   if(!['diagnostico','criar','consultar'].includes(input?.action))return reply(400,{error:'Ação inválida'});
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
   if(!UUID.test(input.attempt||''))return reply(400,{error:'Identificador inválido'});
   let result;
   if(input.action==='criar'){
     result=await fetch('https://api.mercadopago.com/v1/orders',{method:'POST',headers:{...mpHeaders,'X-Idempotency-Key':input.attempt},body:JSON.stringify(orderBody(input.attempt)),redirect:'error',signal:AbortSignal.timeout(15000)});
   }else{
     if(!TEST_ORDER.test(input.id||''))return reply(400,{error:'Somente pedido de teste'});
     result=await fetch('https://api.mercadopago.com/v1/orders/'+encodeURIComponent(input.id),{headers:mpHeaders,redirect:'error',signal:AbortSignal.timeout(10000)});
   }
   if(!result.ok)return reply(502,{error:'Mercado Pago não confirmou o pedido de teste',provider_status:result.status});
   const data=await result.json();
   if(input.action==='consultar'&&data.id!==input.id)return reply(502,{error:'Pedido divergente'});
   return reply(200,validatedOrder(data,seller,input.attempt));
 }catch{return reply(503,{error:'Não foi possível concluir a operação de teste. Nenhum plano foi alterado.'});}
});
