import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {A,B} from '../lib/catalog.js';
import {pilotProducts,pilotReadiness,pilotTotal} from '../lib/pilot.ts';
import type {Snapshot} from '../lib/chain';

const ready:Snapshot={
  balance:3_000_000n,walletBalance:0n,allowance:0n,agent:'0x0000000000000000000000000000000000000001',
  maxOrder:3_000_000n,maxDay:3_000_000n,revision:2n,paused:false,
  remaining:3_000_000n,permissions:[true,true],gasBalance:1n,
};

test('the pilot samples two recipients and settles exactly 3 USDC',()=>{
  assert.deepEqual(pilotProducts.map(product=>product.recipient),[A,B]);
  assert.equal(pilotTotal,3_000_000n);
  assert.deepEqual(pilotReadiness(ready,[A,B]),{
    gas:true,deposit:true,policy:true,merchants:[true,true],active:true,
  });
});

test('the pilot detects missing gas, deposit, daily budget, merchant permission, and a pause',()=>{
  const state={...ready,gasBalance:0n,balance:2_999_999n,remaining:2_999_999n,permissions:[false,true],paused:true};
  assert.deepEqual(pilotReadiness(state,[B,A]),{
    gas:false,deposit:false,policy:false,merchants:[true,false],active:false,
  });
  assert.equal(pilotReadiness({...ready,agent:'0x0000000000000000000000000000000000000000'},[A]).policy,false);
  assert.deepEqual(pilotReadiness({...ready,permissions:[true]},[A]).merchants,[true,false]);
});
