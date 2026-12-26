import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePaperBuy,fillPaperOrder,paperAccount,instruments} from '../lib/paper.ts';
import {demoPolicy} from '../lib/demo.ts';

test('only direct and supported paper buys are executable',()=>{
  for(const request of ['buy 1 nvdia stock','Buy me a NVIDIA stock','buy one share of NVDA','Buy 1 NVDA paper share'])assert.equal(parsePaperBuy(request)?.quantity,1);
  assert.equal(parsePaperBuy('Please buy two shares of Nvidia')?.quantity,2);
  for(const request of ['do not buy NVDA','should I buy NVDA?','buy 0 NVDA','buy 6 NVDA','buy NVDA under $90','sell NVDA','buy 1 share of gold','buy BTC and ETH','buy 0.2 SOL'])assert.ok(!parsePaperBuy(request)?.quantity);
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
