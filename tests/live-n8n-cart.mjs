import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {demoOrderFee,shoppingCatalog,validatePlan} from '../lib/shopping-plan.js';

const config=await readFile(new URL('../.env.n8n.local',import.meta.url),'utf8');
const secret=config.match(/^N8N_WEBHOOK_SECRET=([a-f0-9]{64})$/m)?.[1];
assert.ok(secret,'Local webhook secret is missing.');
const testUrl=new URL(process.env.N8N_TEST_URL??'');
assert.equal(testUrl.protocol,'https:','Use the HTTPS n8n Test URL.');
assert.ok(testUrl.pathname.startsWith('/webhook-test/'),'Use the n8n Test URL.');
const catalogMode='demo';
const catalog=shoppingCatalog(catalogMode);
const budget=150000000;
const fee=demoOrderFee(catalogMode);
const response=await fetch(testUrl,{
  method:'POST',
  headers:{'content-type':'application/json','x-pyqo-secret':secret},
  body:JSON.stringify({
    query:'Propose a cart with one USB-C wall charger and one hand balm from two different stores under 150 USDC including the fee. Include both items.',
    products:catalog.map(({id,name,merchant,detail,amount})=>({id,name,merchant,detail,amount})),
    catalogMode,budget,fee
  }),
  signal:AbortSignal.timeout(50000),
  redirect:'error'
});
console.log('n8n HTTP status: '+response.status);
if(!response.ok){
  const detail=response.status===404?'The Test URL is not listening.':response.status===401||response.status===403?'Header Auth rejected the request.':'Inspect the failing node in the n8n execution.';
  throw Error(detail);
}
const reply=await response.json();
assert.ok(typeof reply.answer==='string'&&reply.answer.trim(),'The webhook reply did not contain an answer.');
const plan=validatePlan(reply.items,catalog,catalogMode);
assert.deepEqual([...plan.items].sort((a,b)=>a.id.localeCompare(b.id)),[{id:'adapter',quantity:1},{id:'balm',quantity:1}]);
assert.ok(plan.total+fee<=budget,'Proposal exceeds the budget.');
console.log(JSON.stringify({items:plan.items,subtotalUSDC:plan.total/1000000,feeUSDC:fee/1000000,totalUSDC:(plan.total+fee)/1000000}));

