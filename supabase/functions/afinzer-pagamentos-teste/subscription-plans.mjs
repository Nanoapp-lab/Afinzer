import {OrderValidationError} from './orders.mjs';
export const PLAN_REASON='Afinzer Premium Mensal - TESTE SEM VALOR REAL';
export function planBody(){return {reason:PLAN_REASON,auto_recurring:{frequency:1,frequency_type:'months',transaction_amount:9.90,currency_id:'BRL',repetitions:2},back_url:'https://afinzer.com.br/pagamentos-teste.html'};}
export function validatedTestPlan(p,seller,app){
 const check=x=>{if(!x)throw new OrderValidationError('MP_PLAN_UNVERIFIED');};
 check(p&&String(p.collector_id)===seller&&String(p.application_id)===app&&p.reason===PLAN_REASON&&p.status==='active');
 check(typeof p.id==='string'&&/^[a-zA-Z0-9-]{10,100}$/.test(p.id));
 const a=p.auto_recurring;
 check(a?.frequency===1&&a.frequency_type==='months'&&Number(a.transaction_amount)===9.90&&a.currency_id==='BRL'&&Number(a.repetitions)===2);
 let url;try{url=new URL(p.init_point);}catch{throw new OrderValidationError('MP_PLAN_UNVERIFIED');}
 check(url.origin==='https://www.mercadopago.com.br'&&url.pathname==='/subscriptions/checkout'&&url.searchParams.get('preapproval_plan_id')===p.id&&!url.username&&!url.password);
 return {environment:'test',premium_activated:false,mode:'subscription_plan',id:p.id,checkout:url.href,amount:'9.90',frequency:1,frequency_type:'months',repetitions:2};
}
