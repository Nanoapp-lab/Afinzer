import assert from 'node:assert/strict';
import {billingDiagnostic} from './billing-sandbox.mjs';
const base={environment:'test',premium_activated:false,token_configured:true,seller_configured:true,credential_responded:true,verified:true,sandbox_enabled:false};
assert.equal(billingDiagnostic(base).ready,false);
assert.match(billingDiagnostic(base).message,/Vendedor de teste confirmado/);
assert.match(billingDiagnostic({...base,seller_configured:false}).message,/User ID.*não localizado/);
assert.match(billingDiagnostic({...base,verified:false}).message,/identidade.*não foi confirmada/);
assert.equal(billingDiagnostic({...base,verified:false,sandbox_enabled:true}).ready,false);
assert.equal(billingDiagnostic({...base,environment:'production',sandbox_enabled:true}).ready,false);
assert.equal(billingDiagnostic({...base,premium_activated:true,sandbox_enabled:true}).ready,false);
assert.equal(billingDiagnostic({...base,sandbox_enabled:true}).ready,true);
assert.equal(billingDiagnostic(null).ready,false);
console.log('Diagnóstico: credenciais, vendedor e bloqueio de ambiente validados.');

import {orderErrorMessage} from './billing-sandbox.mjs';
assert.match(orderErrorMessage(new Error('MP_APP_MISMATCH')),/N.º da aplicação/);
assert.match(orderErrorMessage(new Error('MP_ORDER_HTTP_400')),/HTTP 400/);
assert.doesNotMatch(orderErrorMessage(new Error('segredo-privado')),/segredo-privado/);

import {safeTestCheckout} from './billing-sandbox.mjs';
const pending={environment:'test',premium_activated:false,state:'pendente',id:'ORDTST01KS5AJ6HTK2HRQ3XJ3C2JCKP9',checkout:'https://www.mercadopago.com.br/checkout/v1/redirect?order_id=ORDTST01KS5AJ6HTK2HRQ3XJ3C2JCKP9'};
assert.equal(safeTestCheckout(pending),pending.checkout);
assert.equal(safeTestCheckout({...pending,state:'aprovado'}),null);
assert.equal(safeTestCheckout({...pending,environment:'production'}),null);
assert.equal(safeTestCheckout({...pending,checkout:null}),null);
assert.throws(()=>safeTestCheckout({...pending,checkout:'https://example.invalid'}));
assert.throws(()=>safeTestCheckout({...pending,checkout:pending.checkout.replace('order_id=','order_id=wrong')}));
