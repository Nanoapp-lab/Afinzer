// Sandbox only. No entitlement mutations, no production token, no card data.
export const APP_ID = '1854837851157416';
export const AMOUNT = '9.90'; // fictitious test value, not a commercial price decision
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const TEST_ORDER = /^ORDTST[A-Z0-9]{10,80}$/;
export function testSeller(me, expected){
  return typeof expected==='string' && /^[0-9]+$/.test(expected) &&
    String(me?.id)===expected && me?.site_id==='MLB' &&
    Array.isArray(me?.tags) && me.tags.includes('test_user');
}
export function validTestBuyer(email){return typeof email==='string' && email.length<=254 && /^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(email);}
export function orderBody(attempt, buyer=null){
  if(!UUID.test(attempt))throw Error('Tentativa inválida');
  if(buyer!==null&&!validTestBuyer(buyer))throw Error('MP_TEST_BUYER_INVALID');
  return {type:'online',processing_mode:'manual',total_amount:AMOUNT,...(buyer?{payer:{email:buyer}}:{}),
    external_reference:'afinzer-sandbox-'+attempt,
    description:'Afinzer Premium — SIMULAÇÃO SEM VALOR REAL',
    items:[{title:'Afinzer Premium — TESTE',quantity:1,unit_price:AMOUNT}]};
}
export class OrderValidationError extends Error {
  constructor(code){super(code);this.code=code;}
}
export function validatedOrder(data, seller, attempt, appId=APP_ID){
  const check=(condition,code)=>{if(!condition)throw new OrderValidationError(code);};
  check(data && TEST_ORDER.test(data.id||''),'MP_TEST_ORDER_ID');
  check(String(data.user_id)===seller,'MP_SELLER_MISMATCH');
  check(/^[0-9]+$/.test(appId) && String(data.integration_data?.application_id)===appId,'MP_APP_MISMATCH');
  check(data.currency==='BRL' && ['BRA','BR','MLB'].includes(data.country_code),'MP_COUNTRY_MISMATCH');
  check(data.type==='online','MP_TYPE_MISMATCH');
  check(UUID.test(attempt) && data.external_reference==='afinzer-sandbox-'+attempt,'MP_REFERENCE_MISMATCH');
  check(Number(data.total_amount)===Number(AMOUNT),'MP_AMOUNT_MISMATCH');
  const state=data.status==='processed' && data.status_detail==='accredited' &&
      Number(data.total_paid_amount)===Number(AMOUNT) ? 'aprovado' :
      data.status==='refunded'||data.status_detail==='partially_refunded'?'reembolsado':
      data.status==='canceled'?'cancelado':data.status==='failed'?'recusado':'pendente';
  let checkout=null;
  if(data.status==='created' && typeof data.checkout_url==='string'){
    let url;try{url=new URL(data.checkout_url);}catch{throw new OrderValidationError('MP_CHECKOUT_INVALID');}
    if(url.origin!=='https://www.mercadopago.com.br'||url.pathname!=='/checkout/v1/redirect'||url.searchParams.get('order_id')!==data.id||url.username||url.password)throw new OrderValidationError('MP_CHECKOUT_INVALID');
    checkout=url.href;
  }
  return {id:data.id,state,checkout,amount:AMOUNT,environment:'test',premium_activated:false};
}
