import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePaperBuy,fillPaperOrder,paperAccount,instruments,costMicros,transactionMoney} from '../lib/paper.ts';
import {discoveryHandler} from '../lib/discovery.js';
import {demoPolicy} from '../lib/demo.ts';

test('only direct and supported paper buys are executable',()=>{
  for(const request of ['buy 1 nvdia stock','Buy me a NVIDIA stock','buy one share of NVDA','Buy 1 NVDA paper share'])assert.equal(parsePaperBuy(request)?.quantity,1);
  assert.equal(parsePaperBuy('Please buy two shares of Nvidia')?.quantity,2);
  for(const request of ['do not buy NVDA','should I buy NVDA?','buy 0 NVDA','buy 6 NVDA','buy NVDA under $90','sell NVDA','buy 1 share of gold','buy BTC and ETH','buy 0.000000001 SOL','buy $0.0000001 of BTC','buy $0.000001 of BTC'])assert.ok(!parsePaperBuy(request)?.quantity);
  for(const item of instruments){
    assert.equal(parsePaperBuy('Buy 1 '+item.symbol)?.instrument.id,item.id);
    assert.equal(parsePaperBuy('Buy two '+item.unit+'s of '+item.name)?.quantity,2);
  }
});
test('a paper fill debits cash once, records shares and enforces the demo policy',()=>{
  const time='2026-01-01T10:00:00Z';
  const fills=fillPaperOrder([],'order',2,'Dot via n8n',demoPolicy,time);
  assert.deepEqual(paperAccount(fills),{cash:80000,positions:{nvda:2}});
  assert.equal(fillPaperOrder(fills,'order',2,'Dot via n8n',demoPolicy,time),fills);
  assert.throws(()=>fillPaperOrder(fills,'other',1,'Dot', {...demoPolicy,perDay:20000},time),/limit/);
  assert.throws(()=>fillPaperOrder([], 'other',1,'Dot',{...demoPolicy,paused:true},time),/paused/);
  const all=fillPaperOrder(fillPaperOrder([],'1',5,'Dot',demoPolicy,time),'2',5,'Dot',demoPolicy,time);
  assert.throws(()=>fillPaperOrder(all,'3',1,'Dot',demoPolicy,time),/buying power/);
});
test('existing NVDA history and new asset positions share buying power and retain their fill prices',()=>{
  const time='2026-01-01T10:00:00Z';
  const legacy=[{id:'legacy',quantity:1,source:'Dot',unitCents:10000,time}];
  const gold=fillPaperOrder(legacy,'g',2,'Dot',demoPolicy,time,'gold');
  const mixed=fillPaperOrder(gold,'b',1,'Dot',demoPolicy,time,'btc');
  assert.deepEqual(paperAccount(mixed),{cash:50000,positions:{btc:1,gold:2,nvda:1}});
});
test('fractional fills settle in micro-USDC without exceeding a stated budget',()=>{
  assert.equal(parsePaperBuy('buy 0.2 SOL')?.quantity,0.2);
  assert.equal(parsePaperBuy('buy $0.01 of Bitcoin')?.quantity,0.00004);
  assert.equal(parsePaperBuy('buy 0.000001 USDC of DOGE')?.quantity,0.000004);
  const quantity=parsePaperBuy('buy $0.01 of gold')!.quantity;
  assert.equal(quantity,0.00013333);
  assert.equal(costMicros(quantity,7500),10000);
  const fills=fillPaperOrder([],'micro',0.00000001,'local',demoPolicy,'2026-01-02','btc');
  assert.equal(costMicros(fills[0].quantity,fills[0].unitCents),3);
  assert.equal(transactionMoney(paperAccount(fills).cash),'999.999997');
  assert.throws(()=>fillPaperOrder(fills,'bad',0.000000001,'local',demoPolicy,'2026-01-02','btc'));
});
test('the model selects exactly one fractional lot and the client receives its underlying quantity',async()=>{
  const req=()=>new Request('https://test.local',{method:'POST',headers:{authorization:'Bearer demo'},body:JSON.stringify({query:'Buy $0.01 of Bitcoin',catalogMode:'paper'})});
  const env:NodeJS.ProcessEnv={NODE_ENV:'test',APP_ACCESS_TOKEN:'demo',N8N_DISCOVERY_URL:'https://example.test/webhook/test',N8N_WEBHOOK_SECRET:'test'};
  const response=await discoveryHandler(req(),env,async(_url,init)=>{
    const sent=JSON.parse(String(init?.body));
    assert.equal(sent.products[0].amount,10000);
    return Response.json({items:[{id:'btc-lot',quantity:1}]});
  });
  assert.deepEqual((await response.json()).plan,{items:[{id:'btc',quantity:0.00004}],total:10000});
  assert.equal((await discoveryHandler(req(),env,async()=>Response.json({items:[{id:'btc-lot',quantity:2}]}))).status,422);
});
