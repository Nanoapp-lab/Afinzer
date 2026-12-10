import assert from 'node:assert/strict';import {PLAN_REASON,planBody,validatedTestPlan} from './supabase/functions/afinzer-pagamentos-teste/subscription-plans.mjs';
const p={...planBody(),id:'abc123456789',collector_id:123,application_id:456,status:'active',init_point:'https://www.mercadopago.com.br/subscriptions/checkout?preapproval_plan_id=abc123456789'};
assert.equal(validatedTestPlan(p,'123','456').premium_activated,false);
assert.equal(validatedTestPlan(p,'123','456').amount,'9.90');
assert.throws(()=>validatedTestPlan(p,'999','456'));
assert.throws(()=>validatedTestPlan(p,'123','999'));
assert.throws(()=>validatedTestPlan({...p,init_point:'https://example.com'},'123','456'));
assert.throws(()=>validatedTestPlan({...p,auto_recurring:{...p.auto_recurring,repetitions:100}},'123','456'));
