import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {addSpending,demoPolicy,portfolioHoldings,seedActivity,spentToday,type Entry} from '../lib/demo.ts';

test('investment receipts update holdings once, including older browser history',()=>{
  const entry:Entry={id:'allocation',name:'Simulated allocation approved',status:'Completed',category:'Investments',cents:45000,date:'',detail:'ETH 250 USDC · SOL 200 USDC'};
  for(const receipt of [entry,{...entry,allocation:{ETH:25000,SOL:20000}}]){
    const holdings=portfolioHoldings([...seedActivity,receipt]);
    assert.equal(holdings.find(item=>item.symbol==='ETH')?.cents,916445);
    assert.equal(holdings.reduce((total,item)=>total+item.cents,0),2939015);
  }
});

test('the demo daily cap starts a fresh UTC day while keeping existing key settings',()=>{
  const yesterday={...demoPolicy,spentDay:'2020-01-01',spent:demoPolicy.perDay};
  assert.equal(spentToday(yesterday),0);
  const updated=addSpending(yesterday,45000);
  assert.equal(spentToday(updated),45000);
  assert.equal(updated.perDay,demoPolicy.perDay);
});
