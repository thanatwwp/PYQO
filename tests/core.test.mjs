import {dotHandler} from '../lib/dot.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {makePlan,statusHandler,workflowHandler} from '../lib/backend.js';
import {discoveryHandler} from '../lib/discovery.js';
import {demoAmount,demoPolicy,guardShopping,groupCart,initialCart} from '../lib/demo.ts';
import {walletApi,paymentAddress,abi,address} from '../lib/chain.ts';
import {selectInjectedProvider,subscribeWalletEvents} from '../lib/injected-wallet.ts';
import {encodeFunctionResult,toFunctionSelector} from 'viem';
import {CONTRACT,USDC,DEMO_OWNER} from '../lib/catalog.js';

test('an injected wallet without event methods cannot crash app setup',()=>{
  const partial={request:async()=>[],providers:{unexpected:true}};
  assert.equal(selectInjectedProvider(partial),partial);
  assert.doesNotThrow(()=>subscribeWalletEvents(partial,()=>{},()=>{})());
  const events=[];
  const metaMask={isMetaMask:true,request:async()=>[],on(event){events.push('on:'+event);},removeListener(event){events.push('off:'+event);}};
  assert.equal(selectInjectedProvider({...partial,providers:[null,partial,metaMask]}),metaMask);
  subscribeWalletEvents(metaMask,()=>{},()=>{})();
  assert.deepEqual(events,['on:accountsChanged','on:chainChanged','off:accountsChanged','off:chainChanged']);
});

test('cart groups merchant disbursements and enforces paused, cap, allowlist and balance checks',()=>{
  assert.deepEqual(groupCart(initialCart).map(item=>item.cents),[9900,4300]);
  assert.equal(guardShopping(demoPolicy,initialCart,15000,2),'');
  for(const policy of [{...demoPolicy,paused:true},{...demoPolicy,perOrder:100},{...demoPolicy,spent:149900},{...demoPolicy,merchants:['Aesop']}])
    assert.notEqual(guardShopping(policy,initialCart,15000,2),'');
  assert.match(guardShopping(demoPolicy,initialCart,14200,2),/balance/);
  assert.equal(demoAmount('50.02'),5002);
  assert.throws(()=>demoAmount('10.001'));
});
test('server plans only use catalog recipients and bounded quantities',()=>{
  const plan=makePlan([{id:'buds-a',quantity:2},{id:'case-a',quantity:1},{id:'cable-b',quantity:1}]);
  assert.equal(plan.recipients.length,2);
  assert.deepEqual(plan.amounts,[5000000,1000000]);
  assert.throws(()=>makePlan([{id:'arbitrary',quantity:1}]));
  assert.throws(()=>makePlan([{id:'buds-a',quantity:6}]));
});
test('Sepolia QR parser rejects wrong chains and executable requests',()=>{
  assert.equal(paymentAddress('ethereum:'+DEMO_OWNER+'@11155111'),address(DEMO_OWNER));
  assert.throws(()=>paymentAddress('ethereum:'+DEMO_OWNER+'@1'));
  assert.throws(()=>paymentAddress('ethereum:'+DEMO_OWNER+'@11155111/transfer?uint256=1000'));
});
test('OpenAI endpoint requires access and validates the structured response',async()=>{
  const env={OPENAI_API_KEY:'test',APP_ACCESS_TOKEN:'demo'};
  const request=(authorization)=>new Request('https://pyqo.test/api/dot',{method:'POST',headers:{authorization},body:JSON.stringify({message:'Find earbuds'})});
  assert.equal((await dotHandler(request(''),env)).status,401);
  const fetcher=async()=>Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({answer:'Demo earbuds',items:[{id:'buds-a',quantity:1}]})}]}]});
  const response=await dotHandler(request('Bearer demo'),env,fetcher);
  assert.equal(response.status,200);
  assert.equal((await response.json()).plan.total,2000000);
});
test('GPT Dot keeps demo carts in the demo catalog and checks the checkout budget',async()=>{
  const env={OPENAI_API_KEY:'test',APP_ACCESS_TOKEN:'demo'};
  const request=message=>new Request('https://pyqo.test/api/dot',{method:'POST',headers:{authorization:'Bearer demo'},body:JSON.stringify({message,catalogMode:'demo'})});
  const mock=id=>async(_url,init)=>{
    const body=JSON.parse(init.body);
    const ids=body.text.format.schema.properties.items.items.properties.id.enum;
    assert.ok(ids.includes('adapter'));
    assert.ok(!ids.includes('buds-a'));
    assert.equal(body.store,false);
    assert.ok(!body.tools);
    return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({answer:'The adapter fits your request.',items:[{id,quantity:1,recipient:DEMO_OWNER}]})}]}]});
  };
  const allowed=await dotHandler(request('Find an adapter under 100 USDC'),env,mock('adapter'));
  assert.equal(allowed.status,200);
  assert.deepEqual((await allowed.json()).plan,{items:[{id:'adapter',quantity:1}],total:99000000});
  const overBudget=await dotHandler(request('Find an adapter under 99.01 USDC'),env,mock('adapter'));
  assert.deepEqual((await overBudget.json()).plan.items,[]);
  assert.equal((await dotHandler(request('Find an adapter'),env,mock('buds-a'))).status,502);
});
test('GPT refusal and incomplete responses never produce a cart',async()=>{
  const env={OPENAI_API_KEY:'test',APP_ACCESS_TOKEN:'demo'};
  const request=()=>new Request('https://pyqo.test/api/dot',{method:'POST',headers:{authorization:'Bearer demo'},body:JSON.stringify({message:'Find earbuds'})});
  const refusal=await dotHandler(request(),env,async()=>Response.json({status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'Declined'}]}]}));
  assert.deepEqual((await refusal.json()).plan.items,[]);
  const incomplete=await dotHandler(request(),env,async()=>Response.json({status:'incomplete'}));
  assert.equal(incomplete.status,502);
});
test('n8n discovery receives catalog metadata and cannot inject a payment recipient',async()=>{
  const env={APP_ACCESS_TOKEN:'demo',N8N_DISCOVERY_URL:'https://n8n.test/webhook/discovery',N8N_WEBHOOK_SECRET:'test'};
  const response=await discoveryHandler(new Request('https://pyqo.test/api/discovery',{method:'POST',headers:{authorization:'Bearer demo'},body:JSON.stringify({query:'find earbuds'})}),env,async(_url,init)=>{
    const sent=JSON.parse(init.body);
    assert.equal(sent.query,'find earbuds');
    assert.equal(sent.products[0].recipient,undefined);
    return Response.json({answer:'Catalog comparison',items:[{id:'buds-a',quantity:1,recipient:DEMO_OWNER}]});
  });
  assert.equal(response.status,200);
  const result=await response.json();
  assert.equal(result.plan.total,2000000);
  assert.notEqual(result.plan.recipients[0],DEMO_OWNER);
});
test('n8n can be selected with an OpenAI key present and drafts against the active demo budget',async()=>{
  const env={DOT_PROVIDER:'n8n',OPENAI_API_KEY:'test',APP_ACCESS_TOKEN:'demo',N8N_DISCOVERY_URL:'https://n8n.test/webhook/discovery',N8N_WEBHOOK_SECRET:'test'};
  assert.equal((await (await statusHandler(undefined,env)).json()).dotProvider,'n8n');
  const request=()=>new Request('https://pyqo.test/api/discovery',{method:'POST',headers:{authorization:'Bearer demo'},body:JSON.stringify({query:'find a cable under 20 USDC',catalogMode:'demo'})});
  const mock=id=>async(_url,init)=>{
    const sent=JSON.parse(init.body);
    assert.equal(sent.catalogMode,'demo');
    assert.equal(sent.budget,20000000);
    assert.equal(sent.fee,20000);
    assert.ok(!sent.products.some(product=>product.id==='cable-b'));
    return Response.json({answer:'Catalog comparison',items:[{id,quantity:1}]});
  };
  assert.equal((await (await discoveryHandler(request(),env,mock('cable'))).json()).plan.total,18000000);
  assert.deepEqual((await (await discoveryHandler(request(),env,mock('adapter'))).json()).plan.items,[]);
});
test('n8n relay rejects reverted and unrelated receipts before any webhook call',async()=>{
  const env={APP_ACCESS_TOKEN:'demo',SEPOLIA_RPC_URL:'https://rpc.test',N8N_WEBHOOK_URL:'https://n8n.test/webhook/order',N8N_WEBHOOK_SECRET:'test'};
  const id='0x'+'a'.repeat(64);
  for(const status of ['0x0','0x1']){
    const result=await workflowHandler(new Request('https://pyqo.test/api/workflow',{method:'POST',headers:{authorization:'Bearer demo'},body:JSON.stringify({event:'approved',txHash:id,orderId:id,user:DEMO_OWNER})}),env,async(url,init)=>{
      assert.equal(url,env.SEPOLIA_RPC_URL);
      const method=JSON.parse(init.body).method;
      return Response.json({result:method==='eth_chainId'?'0xaa36a7':{status,to:CONTRACT,logs:[]}});
    });
    assert.equal(result.status,422);
  }
});
test('wallet rejection and reverted receipts never return a successful transaction',async()=>{
  const hash='0x'+'ab'.repeat(32);
  for(const reject of [true,false]){
    const provider={request:async({method,params})=>{
      if(method==='eth_chainId')return '0xaa36a7';
      if(method==='eth_accounts')return [DEMO_OWNER];
      if(method==='eth_call')return params[0].data===toFunctionSelector('usdc()')?encodeFunctionResult({abi,functionName:'usdc',result:USDC}):'0x';
      if(method==='eth_sendTransaction'){
        if(reject)throw Object.assign(Error('User rejected the request'),{code:4001});
        return hash;
      }
      if(method==='eth_getTransactionReceipt')return {transactionHash:hash,status:'0x0',logs:[]};
      throw Error(method);
    }};
    const submitted=[];
    await assert.rejects(walletApi(provider).write(address(DEMO_OWNER),{functionName:'deposit',args:[1000000n]},value=>submitted.push(value)),reject?/rejected/i:/reverted/i);
    assert.deepEqual(submitted,reject?[]:[hash]);
  }
});

