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
export function orderBody(attempt){
  if(!UUID.test(attempt))throw Error('Tentativa inválida');
  return {type:'online',processing_mode:'manual',total_amount:AMOUNT,
    external_reference:'afinzer-sandbox-'+attempt,
    description:'Afinzer Premium — SIMULAÇÃO SEM VALOR REAL',
    items:[{title:'Afinzer Premium — TESTE',quantity:1,unit_price:AMOUNT}]};
}
export function validatedOrder(data, seller, attempt){
  if(!data || !TEST_ORDER.test(data.id||'') || String(data.user_id)!==seller ||
      String(data.integration_data?.application_id)!==APP_ID ||
      data.currency!=='BRL' || data.country_code!=='BRA' && data.country_code!=='BR' && data.country_code!=='MLB' ||
      data.type!=='online' || !UUID.test(attempt) ||
      data.external_reference!=='afinzer-sandbox-'+attempt ||
      Number(data.total_amount)!==Number(AMOUNT))throw Error('Pedido não corresponde ao sandbox esperado');
  const state=data.status==='processed' && data.status_detail==='accredited' &&
      Number(data.total_paid_amount)===Number(AMOUNT) ? 'aprovado' :
      data.status==='refunded'||data.status_detail==='partially_refunded'?'reembolsado':
      data.status==='canceled'?'cancelado':data.status==='failed'?'recusado':'pendente';
  let checkout=null;
  if(data.status==='created' && typeof data.checkout_url==='string'){
    const url=new URL(data.checkout_url);
    if(url.origin!=='https://www.mercadopago.com.br'||url.pathname!=='/checkout/v1/redirect'||url.searchParams.get('order_id')!==data.id||url.username||url.password)throw Error('Checkout inválido');
    checkout=url.href;
  }
  return {id:data.id,state,checkout,amount:AMOUNT,environment:'test',premium_activated:false};
}
