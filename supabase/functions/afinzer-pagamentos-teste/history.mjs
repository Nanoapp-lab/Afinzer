import {UUID,TEST_ORDER,validTestBuyer} from './orders.mjs';
// Read-only projection: no card numbers, documents, tokens or checkout links.
export function historyRow(p,seller,app){
 const ref=String(p?.external_reference||'');
 if(!TEST_ORDER.test(p?.id||'')||String(p.user_id)!==seller||String(p.integration_data?.application_id)!==app||p.type!=='online'||p.currency!=='BRL'||!ref.startsWith('afinzer-sandbox-')||!UUID.test(ref.slice(16))||Number(p.total_amount)!==9.9)return null;
 const state=p.status==='processed'&&p.status_detail==='accredited'&&Number(p.total_paid_amount)===9.9?'aprovado':p.status==='refunded'||p.status_detail==='partially_refunded'?'reembolsado':p.status==='canceled'?'cancelado':p.status==='failed'?'recusado':'pendente';
 const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
 const text=v=>typeof v==='string'?v.trim().slice(0,120):'';
 const payer=p.payer||{};
 const name=[text(payer.first_name),text(payer.last_name)].filter(Boolean).join(' ')||null;
 const method=p.transactions?.payments?.find(x=>x.status==='processed')?.payment_method?.type||p.transactions?.payments?.[0]?.payment_method?.type;
 return {id:p.id,reference:ref,amount:'9.90',state,name,email:validTestBuyer(payer.email)?payer.email:null,created_at:date(p.created_date),updated_at:date(p.last_updated_date),method:['credit_card','debit_card','bank_transfer','ticket','account_money'].includes(method)?method:null};
}
