import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paperQuantity,fillPaperOrder,paperAccount} from '../lib/paper.ts';
import {demoPolicy} from '../lib/demo.ts';

test('only direct and supported paper buys are executable',()=>{
  for(const request of ['buy 1 nvdia stock','Buy me a NVIDIA stock','buy one share of NVDA','Buy 1 NVDA paper share'])assert.equal(paperQuantity(request),1);
  assert.equal(paperQuantity('Please buy two shares of Nvidia'),2);
  for(const request of ['do not buy NVDA','should I buy NVDA?','buy 0 NVDA','buy 6 NVDA','buy NVDA under $90','sell NVDA'])assert.equal(paperQuantity(request),null);
});
test('a paper fill debits cash once, records shares and enforces the demo policy',()=>{
  const time='2026-01-01T10:00:00Z';
  const fills=fillPaperOrder([],'order',2,'Dot via n8n',demoPolicy,time);
  assert.deepEqual(paperAccount(fills),{cash:80000,shares:2});
  assert.equal(fillPaperOrder(fills,'order',2,'Dot via n8n',demoPolicy,time),fills);
  assert.throws(()=>fillPaperOrder(fills,'other',1,'Dot', {...demoPolicy,perDay:20000},time),/limit/);
  assert.throws(()=>fillPaperOrder([], 'other',1,'Dot',{...demoPolicy,paused:true},time),/paused/);
  const all=fillPaperOrder(fillPaperOrder([],'1',5,'Dot',demoPolicy,time),'2',5,'Dot',demoPolicy,time);
  assert.throws(()=>fillPaperOrder(all,'3',1,'Dot',demoPolicy,time),/buying power/);
});
