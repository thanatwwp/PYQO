'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {formatEther,type Address,type Hex} from 'viem';
import {A,B,DEMO_AGENT,DEMO_OWNER,catalog,formatUSDC,parseUSDC} from '../lib/catalog.js';
import {address,paymentAddress,randomOrder,type Snapshot,type WalletApi} from '../lib/chain';
import {assets,defaults,demoAddress,demoAmount,demoPolicy,utcDay,spentToday,addSpending,demoProducts,portfolioHoldings,groupCart,guardShopping,initialCart,money,seedActivity,totalOf,DEMO_CHECKOUT_FEE_CENTS,type Category,type Entry,type Line,type Status} from '../lib/demo';
import {Badge,Card,Field,Modal,Pair} from './ui';
import {ReceiveCode,Scanner} from './scanner';
import type {Screen} from '../lib/routes';
import {Icon} from './icons';
import {AssetIcon} from './asset-icon';
import {Chart,periods} from './portfolio-chart';
import {connectMetaMask,getApi,provider} from '../lib/connection';
import {subscribeWalletEvents} from '../lib/injected-wallet';
import {pilotProducts,pilotReadiness,pilotTotal} from '../lib/pilot';
import {catalogReply} from '../lib/catalog-assistant';
import {costMicros,showQuantity,transactionMoney,executePaperOrder,fillInstrument,groups,instruments,paperAccount,paperKey,parsePaperBuy,readFills,unitsLabel,type PaperFill} from '../lib/paper';

const navigation=[['home','Home'],['dot','Dot AI'],['invest','Invest'],['activity','Activity'],['key','PYQO Key']] as const;
const dest=(id:Screen)=>id==='home'?'/':'/'+id;
const short=(value:string)=>value.slice(0,6)+'…'+value.slice(-4);
const explorer=(hash:Hex)=>'https://sepolia.etherscan.io/tx/'+hash;
const now=()=>new Date().toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const testAmount=(amount:bigint|undefined)=>amount===undefined?'—':formatUSDC(amount)+' USDC';
type Chat={role:'user'|'assistant';content:string;mode?:string;activity?:boolean;paperId?:string;localRetry?:{query:string;id:string}};
type LiveOrder={id:Hex;owner:Address;recipients:Address[];amounts:string[];total:string};
type Pick={id:string;quantity:number};
type IntegrationStatus={openai:boolean;n8n:boolean;discovery:boolean;dotProvider:'openai'|'n8n'|'local';accessTokenRequired:boolean;reviewerAuthorized:boolean};
async function loadIntegrationStatus(value:string):Promise<IntegrationStatus>{
 const response=await fetch('/api/status',{headers:value?{Authorization:'Bearer '+value}:{},cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Could not check integration access. Please try again.');
 return response.json();
}
type DotProposal={catalogMode:'demo'|'sepolia';items:Pick[]};
type FormKind='wallet'|'deposit'|'withdraw'|'send'|'scan'|'receive'|'payment'|'limits'|'merchant'|'pause'|'revoke'|'investment'|'receipt'|'execute'|'cancel'|'reset';
type Dialog={kind:FormKind;entry?:Entry;order?:LiveOrder;preset?:string};
const names:Record<FormKind,string>={wallet:'Connected wallet',deposit:'Deposit USDC',withdraw:'Withdraw USDC',send:'Send USDC',scan:'QR scanner',receive:'My receive code',payment:'Review payment',limits:'Spending limits',merchant:'Merchant allowlist',pause:'Emergency pause',revoke:'Revoke agent',investment:'Review simulated investment',receipt:'Transaction receipt',execute:'Execute order',cancel:'Cancel order',reset:'Reset demo data'};
const tone=(s:Status)=>s==='Completed'?'green':s==='Failed'?'red':s==='Pending'?'amber':s==='Cancelled'?'neutral':'purple';

function useStored<T,>(key:string,initial:T){
 const [value,setValue]=useState(initial);
 const [ready,setReady]=useState(false);
 useEffect(()=>{
   let active=true;
   queueMicrotask(()=>{
     if(!active)return;
     try{const raw=localStorage.getItem('pyqo-stitch-'+key);if(raw)setValue(JSON.parse(raw));}catch{}
     setReady(true);
   });
   return()=>{active=false;};
 },[key]);
 useEffect(()=>{if(ready)try{localStorage.setItem('pyqo-stitch-'+key,JSON.stringify(value));}catch{}},[ready,key,value]);
 return [value,setValue] as const;
}
function errorMessage(value:unknown){
 if(value instanceof Error){
   if(/user rejected|user denied/i.test(value.message))return 'You declined the MetaMask request.';
   return 'shortMessage' in value?String(value.shortMessage):value.message;
 }
 return 'Something went wrong. Try again.';
}
function Allocation({holdings,total}:{holdings:ReturnType<typeof portfolioHoldings>;total:number}){
 return <><div className="allocationBar" aria-label="Portfolio asset allocation">{holdings.map(item=><span key={item.symbol} style={{flex:item.cents,background:item.color}}/>)}</div>
 <div className="legend">{holdings.map(item=><span key={item.symbol}><i style={{background:item.color}}/>{item.symbol} <b className="mono">{(item.cents/total*100).toFixed(0)}%</b></span>)}</div></>;
}
function EntryRow({entry,onClick}:{entry:Entry;onClick:()=>void}){
 return <button className="entry" onClick={onClick}>{entry.assetSymbol?<AssetIcon symbol={entry.assetSymbol}/>:<span className={'entryIcon '+tone(entry.status)}><Icon name={entry.category==='Orders'?'bag':entry.category==='Investments'?'invest':entry.status==='Failed'?'alert':'wallet'}/></span>}<span className="entryInfo"><strong>{entry.name}</strong><small>{entry.date} · {entry.category}</small></span><span className="entryEnd"><strong className="mono">{entry.cents<0?'+':''}${transactionMoney(Math.abs(entry.cents))}</strong><Badge tone={tone(entry.status)}>{entry.status}</Badge></span></button>;
}

export function Dashboard({screen}:{screen:Screen}){
 const router=useRouter();
 const [settings,setSettings]=useStored('settings',defaults);
 const [policy,setPolicy]=useStored('policy',demoPolicy);
 useEffect(()=>{if(!policy.spentDay)setPolicy(previous=>({...previous,spentDay:utcDay()}));},[policy.spentDay,setPolicy]);
 const [demoBalance,setDemoBalance]=useStored('balance',1248050);
 const [cart,setCart]=useStored('cart',initialCart);
 const [entries,setEntries]=useStored('activity',seedActivity);
 const [pendingInvest,setPendingInvest]=useStored('proposal',true);
 const [chat,setChat]=useStored<Chat[]>('chat',[]);
 const [paperSize,setPaperSize]=useState('1');
 const [paperBasis,setPaperBasis]=useState('units');
 const [paperFills,setPaperFills]=useState<PaperFill[]>([]);
 const [selectedInstrument,setSelectedInstrument]=useState(instruments[0]);
 useEffect(()=>{
   const sync=()=>{try{setPaperFills(readFills());}catch{}};
   sync();window.addEventListener('storage',sync);
   return ()=>window.removeEventListener('storage',sync);
 },[]);
 const paper=paperAccount(paperFills);
 const buyCommand='Buy '+paperSize.trim()+(paperBasis==='cash'?' USDC of ':' ')+selectedInstrument.symbol;
 const ticket=/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(paperSize.trim())?parsePaperBuy(buyCommand):null;
 const paperEntries:Entry[]=paperFills.map(fill=>({
   id:fill.id,assetSymbol:fillInstrument(fill).symbol,name:fillInstrument(fill).symbol+' paper buy · '+showQuantity(fill.quantity)+' '+unitsLabel(fillInstrument(fill).unit,fill.quantity),date:new Date(fill.time).toLocaleString(),
   category:'Investments',status:'Completed',cents:costMicros(fill.quantity,fill.unitCents)/10000,
   detail:fill.source+' · Filled at '+money(fill.unitCents)+' paper USDC per '+fillInstrument(fill).unit+' · Order '+fill.id
 }));
 const [pick,setPick]=useStored<Pick[]>('test-plan',[]);
 const [liveOrders,setLiveOrders]=useStored<LiveOrder[]>('live-orders',[]);
 const [testEntries,setTestEntries]=useStored<Entry[]>('live-activity',[]);
 const [watch,setWatch]=useStored<string[]>('watch',['ETH','SOL']);
 const [account,setAccount]=useState<Address>();
 const [walletSnapshot,setSnapshot]=useState<{owner:Address;merchants:string[];data:Snapshot}>();
 const [snapshotRetry,setSnapshotRetry]=useState(0);
 const [snapshotFailed,setSnapshotFailed]=useState(false);
 const [mode,setMode]=useStored<'demo'|'live'>('mode','demo');
 const [liveMerchantList,setLiveMerchantList]=useStored<string[]>('live-merchants',[A,B]);
 const [orderStates,setOrderStates]=useState<Record<string,Status>>({});
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 const [dialog,setDialog]=useState<Dialog>();
 const [notice,setNotice]=useState<{text:string;error?:boolean}>();
 const [hash,setHash]=useState<Hex>();
 const [token,setToken]=useState('');
 const [service,setService]=useState<IntegrationStatus>();
 const [statusFailed,setStatusFailed]=useState(false);
 const [category,setCategory]=useState<'All'|Category>('All');
 const [status,setStatus]=useState<'All statuses'|Status>('All statuses');
 const [period,setPeriod]=useState<keyof typeof periods>('1M');
 const [filter,setFilter]=useState('');
 const [prompt,setPrompt]=useState('');
 const [proposal,setProposal]=useState<DotProposal|null>(null);
 const [recipient,setRecipient]=useState('');
 const [payment,setPayment]=useState<{recipient:Address;raw:string}>();
 const [checkout,setCheckout]=useState<'review'|'approved'|'success'|'failed'>('review');
 const [problem,setProblem]=useState('');
 const [alloc,setAlloc]=useState<Record<string,string>>({ETH:'250',SOL:'200'});
 const [slide,setSlide]=useState(0);
 const [fixture,setFixture]=useState('Passkey Demo');
 const [copied,setCopied]=useState(false);
 const live=screen==='pilot'||mode==='live';
 const owner=account?.toLowerCase()===DEMO_AGENT?address(DEMO_OWNER):account;
 const snapshot=walletSnapshot&&walletSnapshot.owner===owner&&walletSnapshot.merchants===liveMerchantList?walletSnapshot.data:undefined;
 const navScreen=screen==='checkout'?'dot':screen;
 const currentEntries=live?testEntries.filter(entry=>!!owner&&owner.toLowerCase()===entry.owner?.toLowerCase()):entries;
 const thisOrders=owner?liveOrders.filter(order=>order.owner.toLowerCase()===owner.toLowerCase()):[];
 const liveItems=pick.flatMap(item=>{const product=catalog.find(record=>record.id===item.id);return product?[{...product,quantity:item.quantity}]:[];});
 const holdings=portfolioHoldings(entries);
 const portfolioTotal=holdings.reduce((sum,asset)=>sum+asset.cents,0);
 const trackedOrder=entries.find(entry=>entry.category==='Orders');
 const split=groupCart(cart);
 const cartTotal=totalOf(cart);
 const liveTotal=liveItems.reduce((result,item)=>result+item.amount*item.quantity,0);
 const demoPending=entries.find(entry=>entry.id==='cart'&&entry.status==='Pending');
 const demoApproved=entries.find(entry=>entry.id==='cart'&&entry.status==='Approved');
 const checkoutFee=DEMO_CHECKOUT_FEE_CENTS;
 const currentReceipt=dialog?.entry;
 const title={home:'Home',dot:'Dot AI Shopping',invest:'Portfolio & AI Proposals',activity:'Unified Activity',key:'PYQO Key · Safeguards',checkout:'Multi-Merchant Checkout',settings:'Profile & Settings',onboarding:'Get started',pilot:'Sepolia Checkout Pilot'}[screen];
 const mobileTitle={home:'PYQO',dot:'Dot AI',invest:'Invest',activity:'Activity',key:'PYQO Key',checkout:title,settings:title,onboarding:'PYQO',pilot:title}[screen];

 useEffect(()=>{
   const media=window.matchMedia('(prefers-color-scheme: dark)');
   const update=()=>{document.documentElement.dataset.theme=settings.theme==='system'?(media.matches?'dark':'light'):settings.theme;};
   update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);
 },[settings.theme]);
 useEffect(()=>{
   let active=true;
   let saved='';
   try{saved=sessionStorage.getItem('pyqo-access')??'';setToken(saved);}catch{}
   loadIntegrationStatus(saved).then(result=>{if(active)setService(result);}).catch(()=>{if(active)setStatusFailed(true);});
   return()=>{active=false;};
 },[]);
 useEffect(()=>{
   if(!live)return;
   const injected=provider();
   if(!injected)return;
   let active=true;
   let eventVersion=0;
   const changed=(list:Address[])=>{
     eventVersion++;
     if(!active)return;
     try{setAccount(Array.isArray(list)&&list[0]?address(list[0]):undefined);}
     catch{setAccount(undefined);}
   };
   const network=(chain:string)=>{
     const revision=++eventVersion;
     if(chain!=='0xaa36a7'){if(active)setAccount(undefined);return;}
     void Promise.resolve().then(()=>injected.request({method:'eth_accounts'})).then(list=>{if(active&&revision===eventVersion)changed(list);}).catch(()=>{});
   };
   const accounts=(list:Address[])=>{
     const revision=++eventVersion;
     if(!Array.isArray(list)||!list[0]){changed([]);return;}
     void Promise.resolve().then(()=>injected.request({method:'eth_chainId'})).then(chain=>{if(active&&revision===eventVersion)changed(chain==='0xaa36a7'?list:[]);}).catch(()=>{});
   };
   const unsubscribe=subscribeWalletEvents(injected,accounts,network);
   void Promise.resolve().then(()=>injected.request({method:'eth_chainId'})).then(chain=>{if(active&&eventVersion===0)network(chain);}).catch(()=>{});
   return()=>{active=false;unsubscribe();};
 },[live]);
 useEffect(()=>{
   let active=true;
   setSnapshot(undefined);
    setSnapshotFailed(false);
    if(!owner||!live||!provider())return;
    void getApi().snapshot(owner,liveMerchantList.map(address)).then(data=>{if(active)setSnapshot({owner,merchants:liveMerchantList,data});}).catch(error=>{if(active){setSnapshotFailed(true);setNotice({text:errorMessage(error),error:true});}});
   return()=>{active=false;};
 },[owner,live,liveMerchantList,snapshotRetry]);
 useEffect(()=>{
   if(!live||!owner||!provider()||!snapshot)return;
   let active=true;
   for(const order of liveOrders.filter(item=>item.owner.toLowerCase()===owner.toLowerCase())){
     void getApi().orderStatus(owner,order.id).then(data=>{
       const state=data.status===2?'Completed':data.status===3?'Cancelled':data.status===1&&data.revision===snapshot.revision&&!data.expired?'Approved':'Failed';
       if(active)setOrderStates(previous=>({...previous,[order.id]:state}));
     }).catch(()=>{});
   }
   return()=>{active=false;};
 },[live,owner,liveOrders,snapshot]);

 const open=(kind:FormKind,preset?:string)=>{setNotice(undefined);setCopied(false);setDialog({kind,preset});};
 const close=()=>{setDialog(undefined);setNotice(undefined);setCopied(false);};
 const info=(text:string)=>setNotice({text});
 const failure=(error:unknown)=>setNotice({text:errorMessage(error),error:true});
 const addEntry=(entry:Omit<Entry,'id'|'date'>)=>setEntries(previous=>[{...entry,id:crypto.randomUUID(),date:now()},...previous]);
 const pendingHash=(transaction:Hex)=>{setHash(transaction);info('Transaction submitted. Waiting for its Sepolia receipt…');};
 function record(name:string,receipt:Awaited<ReturnType<WalletApi['write']>>,category:Category,cents=0,status:Status='Completed'){
   setTestEntries(previous=>[{id:receipt.transactionHash,name,category,status,cents,date:now(),detail:'Confirmed on Ethereum Sepolia',hash:receipt.transactionHash,gasWei:String(receipt.gasUsed*receipt.effectiveGasPrice),owner},...previous]);
 }
 async function relay(event:'approved'|'executed',order:LiveOrder,txHash:Hex){
   if(!service?.n8n)return;
   try{
     const response=await fetch('/api/workflow',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({event,txHash,user:order.owner,orderId:order.id})});
     if(!response.ok)throw Error();
   }catch{info('Receipt confirmed. The notification relay failed.');}
 }
 async function run(fn:()=>Promise<void>|void,onError?:(error:unknown)=>void){
   if(lock.current)return;
   lock.current=true;setBusy(true);setNotice(undefined);setHash(undefined);
   try{await fn();}catch(error){if(onError)onError(error);else failure(error);}finally{lock.current=false;setBusy(false);}
 }
 async function refresh(api:WalletApi,customer:Address,merchants=liveMerchantList){
   try{setSnapshot({owner:customer,merchants,data:await api.snapshot(customer,merchants.map(address))});}catch(error){setSnapshot(undefined);setSnapshotFailed(true);info('Receipt confirmed. Balance refresh failed. '+errorMessage(error));}
 }
 async function connect(){
   await run(async()=>{const connected=await connectMetaMask();setAccount(connected);setMode('live');setDialog(undefined);info('MetaMask connected on Ethereum Sepolia.');});
 }
 function requireOwner(){
   if(!account||!owner)throw Error('Connect MetaMask to continue.');
   if(account!==owner)throw Error('Switch to the wallet owner in MetaMask to authorize this action.');
   return account;
 }
 function viewReceipt(entry:Entry){setNotice(undefined);setDialog({kind:'receipt',entry});}
 function updateDemoCart(draft:Line[]){
   setCheckout('review');
   setCart(draft);
   setEntries(previous=>{
     const retained=previous.flatMap(entry=>entry.id!=='cart'?[entry]:(entry.status==='Completed'||entry.status==='Cancelled')?[{...entry,id:crypto.randomUUID()}]:[]);
     if(!draft.length)return retained;
     return [{id:'cart',name:groupCart(draft).map(group=>group.merchant).join(' & '),category:'Orders',status:'Pending',cents:totalOf(draft),date:now(),detail:'Multi-merchant cart checkout'},...retained];
   });
 }
 function changeCart(product:Line['product'],delta:number){
   const draft=cart.flatMap(line=>line.product.id!==product.id?[line]:line.quantity+delta>0?[{product,quantity:Math.min(5,line.quantity+delta)}]:[]);
   if(delta>0&&!cart.some(line=>line.product.id===product.id))draft.push({product,quantity:1});
   updateDemoCart(draft);
 }
 const proposedLines=proposal?.items.flatMap(({id,quantity})=>{
   if(proposal.catalogMode==='demo'){
     const product=demoProducts.find(item=>item.id===id);
     return product?[{id,quantity,merchant:product.merchant,name:product.name,units:product.cents*10000*quantity}]:[];
   }
   const product=catalog.find(item=>item.id===id);
   return product?[{id,quantity,merchant:product.merchant,name:product.name,units:product.amount*quantity}]:[];
 })??[];
 function applyProposal(){
   if(!proposal||!proposedLines.length)return;
   if(proposal.catalogMode==='sepolia'){
     setPick(proposal.items);setCheckout('review');setMode('live');
   }else{
     updateDemoCart(proposal.items.flatMap(({id,quantity})=>{
       const product=demoProducts.find(item=>item.id===id);
       return product?[{product,quantity}]:[];
     }));
     setMode('demo');
   }
   setProposal(null);info('Dot’s cart is ready to review.');
 }
 function beginCheckout(){setCheckout('review');router.push('/checkout');}
 function submitDemoOrder(execute:boolean){
   void run(()=>{
     if((execute&&(!demoApproved||demoApproved.cents!==cartTotal))||(!execute&&demoApproved))throw Error('Review the current cart again.');
     const reason=guardShopping(policy,cart,demoBalance,checkoutFee);
     if(reason)throw Error(reason);
     if(execute){
       setDemoBalance(value=>value-cartTotal-checkoutFee);
       setPolicy(value=>addSpending(value,cartTotal+checkoutFee));
       setCart([]);
     }
     const recordEntry:Entry={id:'cart',name:split.map(group=>group.merchant).join(' & '),category:'Orders',status:execute?'Completed':'Approved',cents:cartTotal,date:now(),detail:split.map(group=>group.merchant+' · '+money(group.cents)+' USDC').join(' | '),fee:checkoutFee};
     setEntries(previous=>[recordEntry,...previous.filter(entry=>entry.id!=='cart')]);
     setCheckout(execute?'success':'approved');
   },error=>{setProblem(errorMessage(error));setCheckout('failed');});
 }
 function submitLiveOrder(){
   void run(async()=>{
     const customer=requireOwner();
     if(!liveItems.length)throw Error('Prepare a Sepolia test cart first.');
     const grouped=new Map<Address,bigint>();
     for(const item of liveItems){
       if(!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>5)throw Error('Invalid item quantity.');
       const merchant=address(item.recipient);
       grouped.set(merchant,(grouped.get(merchant)??0n)+BigInt(item.amount)*BigInt(item.quantity));
     }
     const order={id:randomOrder(),owner:customer,recipients:[...grouped.keys()],amounts:[...grouped.values()].map(String),total:String(liveTotal)};
     const api=getApi();
     const receipt=await api.write(customer,{functionName:'approveOrder',args:[order.id,0,order.recipients,order.amounts.map(BigInt),await api.approvalDeadline()]},transaction=>{
       setLiveOrders(previous=>[order,...previous]);pendingHash(transaction);
     });
     setOrderStates(previous=>({...previous,[order.id]:'Approved'}));setPick([]);
     record('Multi-merchant order approved',receipt,'Orders',liveTotal/10000,'Approved');
     setCheckout('approved');info('Order approval confirmed. Execute the approved order from Activity.');
     await relay('approved',order,receipt.transactionHash);
   },error=>{setProblem(errorMessage(error));setCheckout('failed');});
 }
 function executeOrder(order:LiveOrder,cancel=false){
   void run(async()=>{
     if(!account)throw Error('Connect the authorized wallet first.');
     const api=getApi();
     const receipt=cancel
       ?await api.write(requireOwner(),{functionName:'cancelOrder',args:[order.id]},pendingHash)
       :await api.write(account,{functionName:'executeOrder',args:[order.owner,order.id,order.recipients,order.amounts.map(BigInt)]},pendingHash);
     record(cancel?'Order cancelled':'Multi-merchant order executed',receipt,'Orders',Number(order.total)/10000,cancel?'Cancelled':'Completed');
     setOrderStates(previous=>({...previous,[order.id]:cancel?'Cancelled':'Completed'}));
     setDialog(undefined);info(cancel?'Cancellation confirmed.':'Settlement confirmed on Sepolia.');
     await refresh(api,order.owner);
     if(!cancel)await relay('executed',order,receipt.transactionHash);
   });
 }
 function ask(text:string,localOrderId?:string){
   const message=text.trim();if(!message)return;
   void run(async()=>{
     setPrompt('');
     setProposal(null);
     setChat(previous=>[...previous,{role:'user',content:message}]);
     const paperOrder=parsePaperBuy(message);
     if(paperOrder){
       const {quantity,instrument}=paperOrder;
       if(!quantity){
         setChat(previous=>[...previous,{role:'assistant',mode:'Dot · Paper desk',content:'Enter up to 5 units with up to 8 decimal places, or a USDC budget with up to 6 decimals. Try “Buy 1 '+instrument.symbol+'”.'}]);
         return;
       }
       const orderId=localOrderId??crypto.randomUUID();
       let canRetryLocally=false;
       let source='Dot · Local paper desk';
       try{
         if(token.trim()&&!localOrderId){
           const response=await fetch('/api/discovery',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token.trim()},body:JSON.stringify({query:message,catalogMode:'paper'}),signal:AbortSignal.timeout(40000)});
           canRetryLocally=response.status===429||response.status>=500;
           if(response.status===429)throw Error('The hosted model is rate limited. Try again shortly.');
           if(response.status===401)throw Error('Verify your reviewer access in Settings, then try the order again.');
           if(!response.ok)throw Error('Hosted Dot could not validate this order. Please try again.');
           const result=await response.json();
           const items=result.plan?.items;
           if(items?.length!==1||items[0].id!==instrument.id||items[0].quantity!==quantity)throw Error('The model response did not match your requested instrument and quantity. The order was declined.');
           source='Dot via n8n · Paper desk';
         }
         const fills=await executePaperOrder(orderId,quantity,source,instrument.id);
         setPaperFills(fills);
         const content='Filled your paper buy: '+showQuantity(quantity)+' '+instrument.symbol+' '+unitsLabel(instrument.unit,quantity)+' at '+money(instrument.unitCents)+' paper USDC each. Total '+transactionMoney(costMicros(quantity,instrument.unitCents)/10000)+' paper USDC. Remaining paper cash: '+transactionMoney(paperAccount(fills).cash)+'.';
         setChat(previous=>[...previous,{role:'assistant',mode:source,content,paperId:orderId}]);
       }catch(error){setChat(previous=>[...previous,{role:'assistant',mode:'Dot · Paper desk',content:'No fill. '+errorMessage(error),localRetry:canRetryLocally?{id:orderId,query:message}:undefined}]);}
       return;
     }
     const mentioned=instruments.find(item=>item.mention.test(message));
     const tracking=/\b(?:track|tracking|status of|where(?:'s| is))\b.*\b(?:order|package)\b/i.test(message);
     if(mentioned&&!tracking&&!/\b(?:store|charger|adapter|earbuds|cable|balm|case|cart)\b/i.test(message)){
       setChat(previous=>[...previous,{role:'assistant',mode:'Dot · Paper desk',content:mentioned.name+' has a fixed demo quote of '+money(mentioned.unitCents)+' paper USDC per '+mentioned.unit+'. To place an order, say “Buy 1 '+mentioned.symbol+'”.'}]);
       return;
     }
     if(tracking){
       const lastReply=chat.filter(line=>line.role==='assistant').at(-1);
       const fill=paperFills.find(item=>mentioned?fillInstrument(item).id===mentioned.id:item.id===lastReply?.paperId);
       if(fill){
         const item=fillInstrument(fill);
         setChat(previous=>[...previous,{role:'assistant',mode:'Order tracking',paperId:fill.id,content:'Filled: '+showQuantity(fill.quantity)+' '+item.symbol+' '+unitsLabel(item.unit,fill.quantity)+'. Order '+fill.id+'.'}]);
         return;
       }
       if(mentioned){setChat(previous=>[...previous,{role:'assistant',mode:'Order tracking',content:'No '+mentioned.symbol+' paper fill is recorded in this browser.'}]);return;}
       const latest=thisOrders[0];
       const status=live?(latest?orderStates[latest.id]??'Pending':'No Sepolia order saved in this browser'):trackedOrder?.status??'No recent demo order';
       setChat(previous=>[...previous,{role:'assistant',mode:'Order tracking',content:status+'. Open Activity to see approvals and receipts.',activity:true}]);
       return;
     }
     const catalogMode=live?'sepolia':'demo';
     const integration=service??(token.trim()?await loadIntegrationStatus(token).catch(()=>undefined):undefined);
     const dotProvider=integration?.dotProvider??'local';
     if((token.trim()||integration?.accessTokenRequired===false)&&dotProvider!=='local'){
       try{
         const response=await fetch(dotProvider==='openai'?'/api/dot':'/api/discovery',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token.trim()},body:JSON.stringify({message,query:message,catalogMode,history:chat.slice(-6).map(({role,content})=>({role,content:content.slice(0,1500)}))}),signal:AbortSignal.timeout(40000)});
         const result=await response.json();
         if(!response.ok||typeof result.answer!=='string'||!Array.isArray(result.plan?.items))throw Error('Hosted Dot is unavailable.');
         const items:Pick[]=result.plan.items.map((item:{id:string;quantity:number})=>({id:item.id,quantity:item.quantity}));
         setChat(previous=>[...previous,{role:'assistant',mode:dotProvider==='openai'?'GPT Dot':'Dot via n8n',content:result.answer}]);
         if(items.length)setProposal({catalogMode,items});
         return;
       }catch{
         info('Hosted Dot is unavailable. Using the catalog assistant.');
       }
     }
     const {answer,items}=catalogReply(message,catalogMode);
     setChat(previous=>[...previous,{role:'assistant',mode:'Dot · Catalog assistant',content:answer}]);
     if(items.length)setProposal({catalogMode,items});
   });
 }
 function amountForm(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const data=new FormData(event.currentTarget);
   const kind=dialog?.kind;
   const raw=String(data.get('amount')??'');
   if(kind==='send'||kind==='scan'){
     try{const target=paymentAddress(recipient);if(live)parseUSDC(raw);else demoAmount(raw);setPayment({recipient:target,raw});open('payment');}catch(error){failure(error);}
     return;
   }
   void run(async()=>{
     if(!live){
       if(kind==='withdraw'||kind==='deposit'){
         const cents=demoAmount(raw);
         if(kind==='withdraw'&&cents>demoBalance)throw Error('Insufficient demo balance.');
         setDemoBalance(value=>value+(kind==='deposit'?cents:-cents));
         addEntry({name:kind==='deposit'?'USDC deposit':'USDC withdrawal',category:'Payments',status:'Completed',cents:kind==='deposit'?-cents:cents,detail:'Simulated USDC movement'});
       }else if(kind==='limits'){
         const perOrder=demoAmount(String(data.get('perOrder')));
         const perDay=demoAmount(String(data.get('perDay')));
         if(perOrder>perDay)throw Error('Daily cap must be at least the per-order cap.');
         setPolicy(value=>({...value,perOrder,perDay}));
       }else if(kind==='merchant'){
         const merchant=String(data.get('merchant')).trim();
         if(!merchant)throw Error('Enter a merchant name.');
         setPolicy(value=>({...value,merchants:data.get('permission')==='allow'?[...new Set([...value.merchants,merchant])]:value.merchants.filter(item=>item!==merchant)}));
       }
       if(kind==='limits'||kind==='merchant')addEntry({name:kind==='limits'?'Spending limits updated':'Merchant policy updated',category:'Payments',status:'Completed',cents:0,detail:'Demo security policy changed'});
       close();info('Demo changes saved.');return;
     }
     const customer=requireOwner();
     const api=getApi();
     let receipt;
     let merchants=liveMerchantList;
     let summary='';
     let cents=0;
     if(kind==='deposit'||kind==='withdraw'){
       const amount=parseUSDC(raw);
       const wallet=await api.snapshot(customer,[]);
       if(kind==='deposit'&&wallet.walletBalance<amount)throw Error('Your wallet has '+testAmount(wallet.walletBalance)+' on Sepolia. Add test USDC or enter a smaller deposit.');
       if(kind==='withdraw'&&wallet.balance<amount)throw Error('Insufficient deposited test USDC.');
       if(kind==='deposit'&&wallet.allowance<amount){
         const approval=await api.approve(customer,amount,pendingHash);
         record('USDC allowance confirmed',approval,'Payments');
       }
       receipt=await api.write(customer,{functionName:kind,args:[amount]},pendingHash);
       summary=kind==='deposit'?'USDC deposited':'USDC withdrawn';cents=Number(amount)/10000*(kind==='deposit'?-1:1);
     }else if(kind==='limits'){
       const perOrder=parseUSDC(String(data.get('perOrder')));
       const perDay=parseUSDC(String(data.get('perDay')));
       if(perOrder>perDay)throw Error('Daily cap must be at least the per-order cap.');
       receipt=await api.write(customer,{functionName:'configureKey',args:[address(String(data.get('agent'))),perOrder,perDay]},pendingHash);
       summary='Spending policy configured';
     }else if(kind==='merchant'){
       const merchant=address(String(data.get('merchant')).trim());
       receipt=await api.write(customer,{functionName:'setMerchantAllowed',args:[merchant,data.get('permission')==='allow']},pendingHash);
       merchants=[...new Set([...merchants,merchant.toLowerCase()])];setLiveMerchantList(merchants);
       summary='Merchant policy confirmed';
     }
     if(receipt){record(summary,receipt,'Payments',cents);setDialog(undefined);info(summary+' on Sepolia.');await refresh(api,customer,merchants);}
   });
 }
 function confirmPayment(){
   if(!payment)return;
   void run(async()=>{
     if(live){
       const customer=requireOwner();
       const api=getApi();
       const amount=parseUSDC(payment.raw);
       const receipt=await api.write(customer,{functionName:'payDirect',args:[randomOrder(),2,[payment.recipient],[amount]]},pendingHash);
       record('Direct USDC payment',receipt,'Payments',Number(amount)/10000);
       setDialog(undefined);info('Payment confirmed on Sepolia.');await refresh(api,customer);
     }else{
       const cents=demoAmount(payment.raw);
       if(cents>demoBalance)throw Error('Insufficient demo balance.');
       setDemoBalance(value=>value-cents);
       addEntry({name:'Direct USDC payment',category:'Payments',status:'Completed',cents,detail:'Simulated payment to '+payment.recipient});
       close();info('Demo payment completed.');
     }
     setPayment(undefined);setRecipient('');
   });
 }
 function updatePause(revoke=false){
   void run(async()=>{
     if(live){
       const customer=requireOwner();
       const api=getApi();
       const receipt=await api.write(customer,revoke?{functionName:'revokeKey',args:[]}:{functionName:'setPaused',args:[!snapshot?.paused]},pendingHash);
       record(revoke?'Agent authorization revoked':'Agent pause policy updated',receipt,'Payments');
       setDialog(undefined);info('Security policy confirmed on Sepolia.');await refresh(api,customer);
     }else{
       setPolicy(value=>({...value,paused:!value.paused}));
       addEntry({name:policy.paused?'AI agent resumed':'AI agent paused',category:'Payments',status:'Completed',cents:0,detail:'Demo security policy changed'});
       close();info('Demo security policy updated.');
     }
   });
 }

 const banner=(inside=false)=>notice&&<div className={'notice '+(notice.error?'red':'')} role={notice.error?'alert':'status'}>{notice.text}{hash&&<a href={explorer(hash)} target="_blank" rel="noreferrer">View transaction <Icon name="link" size={14}/></a>}{!inside&&<button className="bare" aria-label="Dismiss message" onClick={()=>setNotice(undefined)}><Icon name="close" size={16}/></button>}</div>;
 const qrTarget=live?account:demoAddress;
 const walletRequired=live&&!account;
 const activePaused=live?snapshot?.paused:policy.paused;
 const inactiveAgent=live&&!!snapshot&&/^0x0{40}$/i.test(snapshot.agent);
 const investmentLines=assets.flatMap(asset=>{const raw=alloc[asset.symbol]?.trim();return raw&&Number(raw)!==0?[{symbol:asset.symbol,raw}]:[];});
 const investmentTotal=investmentLines.reduce((sum,item)=>sum+(Number(item.raw)||0),0);
 const allowedForDemo=guardShopping(policy,cart,demoBalance,checkoutFee);
 const nav=(compact:boolean)=><nav className={compact?'bottomNav':'sideNav'} aria-label={compact?'Mobile navigation':'Main navigation'}>
   {navigation.map(([id,label])=><Link key={id} href={dest(id)} aria-current={navScreen===id?'page':undefined} className={navScreen===id?'selected':''}><Icon name={id}/><span>{compact&&id==='key'?'Key':label}</span></Link>)}
 </nav>;
 const sectionHead=(label:string,extra?:React.ReactNode)=><div className="sectionHead"><h2>{label}</h2>{extra}</div>;
 const liveOrdersPanel=()=> <Card>
   {sectionHead('Sepolia order tracking')}
   {thisOrders.length?thisOrders.map(order=><div className="orderLine" key={order.id}><div className="sectionHead"><strong className="mono">{short(order.id)}</strong><Badge tone={tone(orderStates[order.id]??'Pending')}>{orderStates[order.id]??'Pending'}</Badge></div><p className="muted">{testAmount(BigInt(order.total))} · {order.recipients.length} recipients</p><div className="actions">{orderStates[order.id]==='Approved'&&<><button className="primary" onClick={()=>{open('execute');setDialog({kind:'execute',order});}}>Review execution</button>{account===owner&&<button className="secondary" onClick={()=>{open('cancel');setDialog({kind:'cancel',order});}}>Cancel approval</button>}</>}</div></div>):<p className="empty">Confirmed approvals from this browser appear here.</p>}
 </Card>;
 const approvalQueue=()=> <Card>
   {sectionHead('Pending Approvals',<Badge>{live?thisOrders.filter(order=>orderStates[order.id]==='Approved').length:Number(!!demoPending)+Number(!!demoApproved)+Number(pendingInvest)}</Badge>)}
   {live?<p className="muted">Review confirmed on-chain approvals and execute them in Activity. <Link href="/activity" className="textLink">Open activity</Link></p>:<div className="stack">
    {(demoPending||demoApproved)&&<div className="orderLine"><div className="sectionHead"><h3>Multi-Merchant Cart Checkout</h3><Badge tone={demoApproved?'purple':'amber'}>{demoApproved?'Approved':'Pending'}</Badge></div><p className="muted">Dot AI Shopping · {split.length} merchants</p><p className="mono">Total: ${money(cartTotal)} USDC</p><div className="actions"><button className="primary" onClick={beginCheckout}>{demoApproved?'Review execution':'Review & Pay'}</button><button className="bare" onClick={()=>{setCart([]);setEntries(previous=>previous.map(entry=>entry.id==='cart'?{...entry,status:'Cancelled'}:entry));info('Cart rejected.');}}>Reject</button></div></div>}
    {pendingInvest&&<div className="orderLine"><div className="sectionHead"><h3>ETH + SOL Rebalance Proposal</h3><Badge tone="amber">Pending</Badge></div><p className="muted">AI portfolio proposal · Simulated</p><p className="mono">Total: $450.00 USDC</p><div className="actions"><Link className="primary" href="/invest">Review Proposal</Link><button className="bare" onClick={()=>setPendingInvest(false)}>Dismiss</button></div></div>}
    {!demoPending&&!demoApproved&&!pendingInvest&&<p className="empty">You’re all caught up.</p>}
   </div>}
 </Card>;
 const home=()=> <>
   <div className="grid balanceGrid">
     <Card className="balanceCard">
       <div className="sectionHead"><span className="caption"><Icon name="wallet" size={16}/> Available USDC Balance</span><Badge tone={walletRequired?'amber':'green'}>{walletRequired?'Disconnected':live?'Sepolia':'Base · Demo'}</Badge></div>
       <div className="balance mono">{live?(snapshot?'$'+formatUSDC(snapshot.balance):'—'):'$'+money(demoBalance)}</div>
       <p className="muted">{live?(account?(snapshot?'Wallet: '+testAmount(snapshot.walletBalance):'Loading on-chain balance…'):'Connect MetaMask to read your balance'):'Daily AI spend used: $'+money(spentToday(policy))+' / $'+money(policy.perDay)+' USDC'}</p>
       <div className="quickGrid">{[['deposit','Deposit'],['send','Send'],['scan','Scan QR'],['dot','Ask Dot']].map(([id,label])=>id==='dot'?<Link key={id} className="quick" href="/dot"><span><Icon name={id}/></span>{label}</Link>:<button className="quick" key={id} onClick={()=>{setRecipient('');open(id as FormKind);}}><span><Icon name={id==='scan'?'qr':id}/></span>{label}</button>)}</div>
     </Card>
     <Card>{sectionHead('Portfolio Overview',<Link className="textLink" href="/invest">View portfolio</Link>)}<div className="sectionHead"><span className="portfolioNumber mono">${money(portfolioTotal)}</span></div><p className="muted">Simulated portfolio</p><Allocation holdings={holdings} total={portfolioTotal}/></Card>
   </div>
   {approvalQueue()}
   <Card>{sectionHead('Recent Transactions',<Link href="/activity" className="textLink">View all</Link>)}{currentEntries.filter(entry=>entry.status!=='Pending').slice(0,3).map(entry=><EntryRow key={entry.id} entry={entry} onClick={()=>viewReceipt(entry)}/>)}{!currentEntries.length&&<p className="empty">No confirmed transactions in this browser.</p>}</Card>
 </>;
 const dot=()=> <div className="grid dotGrid">
   <div className="stack">
     <div className="bubble user">{live?'Compare two Sepolia demo merchants for a small order.':'Find a compact USB-C charger and a good hand balm under 150 USDC.'}</div>
     <Card className="assistant">
       <div className="caption purpleText"><Icon name="dot" size={16}/> Dot AI · Demo comparison</div>
       <p>I compared two stores and found a combined cart with one USDC approval.</p>
       <div className="productGrid">{live?catalog.slice(0,3).map(product=><div className="product" key={product.id}><small>{product.merchant}</small><h3>{product.name}</h3><p className="muted">{product.detail}</p><div className="sectionHead"><strong className="mono">{testAmount(BigInt(product.amount))}</strong><button className="textLink" onClick={()=>setPick(previous=>previous.some(item=>item.id===product.id)?previous.map(item=>item.id===product.id?{...item,quantity:Math.min(5,item.quantity+1)}:item):[...previous,{id:product.id,quantity:1}])}>+ Add</button></div></div>):demoProducts.slice(0,2).map(product=><div className="product" key={product.id}><small>{product.merchant}</small><h3>{product.name}</h3><p className="muted">{product.detail}</p><div className="sectionHead"><strong className="mono">${money(product.cents)}</strong><button className="textLink" onClick={()=>changeCart(product,1)}>+ Add</button></div></div>)}</div>
     </Card>
     <div className="stack" aria-live="polite">{chat.map((message,index)=><div className={'bubble '+message.role} key={index}>{message.mode&&<small>{message.mode}</small>}{message.content}{message.localRetry&&!paperFills.some(fill=>fill.id===message.localRetry?.id)&&<button className="secondary" disabled={busy} onClick={()=>{if(message.localRetry)ask(message.localRetry.query,message.localRetry.id);}}>Fill this order using the local paper desk</button>}{message.paperId&&<div className="actions"><Link className="textLink" href="/invest">View paper holdings</Link><button className="textLink" onClick={()=>{const receipt=paperEntries.find(item=>item.id===message.paperId);if(receipt)viewReceipt(receipt);}}>View fill receipt</button></div>}{message.activity&&<div><Link href="/activity" className="textLink">View Activity</Link></div>}</div>)}</div>
     {proposal&&proposedLines.length>0&&<Card>
       {sectionHead('Dot’s proposed cart',<Badge>{proposal.catalogMode==='demo'?'Demo':'Sepolia'}</Badge>)}
       {proposedLines.map(line=><Pair key={line.id} label={line.merchant+' · '+line.name+' × '+line.quantity}>{testAmount(BigInt(line.units))}</Pair>)}
       <Pair label="Subtotal">{testAmount(BigInt(proposedLines.reduce((sum,line)=>sum+line.units,0)))}</Pair>
       <div className="actions"><button className="primary" onClick={applyProposal}>Use this cart</button><button className="bare" onClick={()=>setProposal(null)}>Dismiss proposal</button></div>
     </Card>}
     {!live&&liveItems.length>0&&<div className="notice"><span>Dot prepared a Sepolia test cart with {liveItems.length} items.</span><button className="secondary" onClick={()=>setMode('live')}>Review Sepolia cart</button></div>}
     <Card>{sectionHead('Paper trading',<Badge>Simulation</Badge>)}
       <Field label="Paper instrument"><span className="assetSelect"><AssetIcon symbol={selectedInstrument.symbol}/><select value={selectedInstrument.id} onChange={event=>setSelectedInstrument(instruments.find(item=>item.id===event.target.value)??instruments[0])}>{groups.map(group=><optgroup key={group} label={group}>{instruments.filter(item=>item.group===group).map(item=><option key={item.id} value={item.id}>{item.name} ({item.symbol})</option>)}</optgroup>)}</select></span></Field>
       <p className="muted">Fixed demo price · {money(selectedInstrument.unitCents)} paper USDC per {selectedInstrument.unit}. Buy commands fill immediately.</p>
       <Field label="Size order by"><select value={paperBasis} onChange={event=>setPaperBasis(event.target.value)}><option value="units">Asset quantity</option><option value="cash">Paper USDC budget</option></select></Field>
       <Field label={paperBasis==='cash'?'Budget (paper USDC)':'Asset quantity'}><input inputMode="decimal" value={paperSize} onChange={event=>setPaperSize(event.target.value)}/></Field>
       {ticket?.quantity?<Pair label="Order total">{transactionMoney(costMicros(ticket.quantity,selectedInstrument.unitCents)/10000)} paper USDC</Pair>:<p className="muted">Enter a positive amount for up to 5 units. Quantity supports 8 decimals and USDC supports 6.</p>}
       <button className="secondary" disabled={busy||!ticket?.quantity} onClick={()=>ask(buyCommand)}>Buy {ticket?.quantity?showQuantity(ticket.quantity):''} {selectedInstrument.symbol} paper {unitsLabel(selectedInstrument.unit,ticket?.quantity??1)}</button>
     </Card>
     <form className="prompt" onSubmit={event=>{event.preventDefault();ask(prompt);}}><input aria-label="Ask Dot AI" value={prompt} onChange={event=>setPrompt(event.target.value)} maxLength={1200} placeholder="Ask Dot to compare products or track an order…"/><button className="round primary" aria-label="Send prompt" disabled={busy||!prompt.trim()}><Icon name="send" size={17}/></button></form>
     {busy&&<p className="muted" role="status">Dot is preparing a reply…</p>}
     <div className="actions">{['Compare chargers','Find a two-store cart','Track my order'].map(text=><button key={text} className="chip" disabled={busy} onClick={()=>ask(text)}>{text}</button>)}</div>
   </div>
   <div className="stack">
     <Card>
       {sectionHead('Combined Order Preview',<Badge tone="amber">{live?'Sepolia':'Demo Data'}</Badge>)}
       <p className="muted">{live?'Test USDC · fictional merchants':'One approval · '+split.length+' merchants'}</p>
       {live?<>{liveItems.map(item=><Pair key={item.id} label={item.name+' × '+item.quantity}><span className="quantity"><span>{testAmount(BigInt(item.amount*item.quantity))}</span><button className="chip" aria-label={'Remove one '+item.name} onClick={()=>setPick(previous=>previous.flatMap(line=>line.id!==item.id?[line]:line.quantity>1?[{...line,quantity:line.quantity-1}]:[]))}>−</button></span></Pair>)}<Pair label="Total">{testAmount(BigInt(liveTotal))}</Pair><button className="secondary full" onClick={()=>setPick([{id:'buds-a',quantity:1},{id:'cable-b',quantity:1}])}>Load Sepolia sample cart</button></>:<>
         {cart.map(({product,quantity})=><div className="pair" key={product.id}><div><strong>{product.merchant}</strong><small className="muted">{product.name}</small></div><div className="quantity"><button className="chip" aria-label={'Remove one '+product.name} onClick={()=>changeCart(product,-1)}>−</button><span>{quantity}</span><button className="chip" aria-label={'Add one '+product.name} onClick={()=>changeCart(product,1)}>+</button></div></div>)}
         {!cart.length&&<p className="empty">Add a product to start a cart.</p>}<Pair label="Total (USDC)"><span className="mono">${money(cartTotal)}</span></Pair>
       </>}
        <button className="primary full" disabled={live?!liveItems.length:!cart.length} onClick={beginCheckout}><Icon name="key" size={15}/> Review checkout</button>
        <Link href="/pilot" className="secondary full">Try the Sepolia checkout pilot</Link>
     </Card>
     {live?liveOrdersPanel():<Card>{sectionHead('Order tracking',trackedOrder&&<Badge tone={tone(trackedOrder.status)}>{trackedOrder.status}</Badge>)}{trackedOrder?<><Pair label={trackedOrder.name}>{money(trackedOrder.cents)} USDC</Pair><p className="muted">{trackedOrder.status==='Completed'?'Demo settlement completed.':trackedOrder.status==='Approved'?'Approved for demo settlement.':trackedOrder.status==='Pending'?'Waiting for buyer approval.':'See the order record for details.'}</p><button className="textLink" onClick={()=>viewReceipt(trackedOrder)}>View order record</button></>:<p className="muted">Your next order will appear here.</p>}</Card>}
   </div>
 </div>;
 const invest=()=> <>
   <Card>{sectionHead('Paper trading account',<Badge>Simulation</Badge>)}<Pair label="Paper buying power">{transactionMoney(paper.cash)} USDC</Pair>
     {instruments.filter(item=>paper.positions[item.id]).map(item=><Pair key={item.id} label={<span className="assetLabel"><AssetIcon symbol={item.symbol}/>{item.name} · {item.symbol}</span>}>{showQuantity(paper.positions[item.id])} {unitsLabel(item.unit,paper.positions[item.id])}</Pair>)}
     <p className="muted">Starting cash 1,000.00 paper USDC · Fixed demo quotes</p><Link className="textLink" href="/dot">Place an order with Dot</Link></Card>
   <div className="grid">
     <Card>{sectionHead('Total portfolio value',<div className="segmented">{(Object.keys(periods) as Array<keyof typeof periods>).map(item=><button key={item} aria-pressed={period===item} onClick={()=>setPeriod(item)}>{item}</button>)}</div>)}<div className="balance mono">${money(portfolioTotal)}</div><p className="muted">Simulated performance · {period}</p><Chart period={period}/><Allocation holdings={holdings} total={portfolioTotal}/></Card>
     <Card className="proposal">{sectionHead('AI Portfolio Proposal',<Badge tone="amber">{pendingInvest?'Pending':'Simulated'}</Badge>)}<h3>L1 Momentum Rebalance</h3><p className="muted">Adjust the amounts to prepare a simulated multi-asset allocation.</p>
       <div className="allocationInputs">{assets.map(asset=><Field key={asset.symbol} label={<span className="assetLabel"><AssetIcon symbol={asset.symbol}/>{asset.symbol} (USDC)</span>}><input inputMode="decimal" value={alloc[asset.symbol]??''} onChange={event=>setAlloc(previous=>({...previous,[asset.symbol]:event.target.value}))} placeholder="0.00"/></Field>)}</div>
       <Pair label="Total allocation"><span className="mono">${money(investmentTotal*100)}</span></Pair><button className="primary full" onClick={()=>{try{if(!investmentLines.length)throw Error('Enter at least one allocation amount.');investmentLines.forEach(item=>demoAmount(item.raw));open('investment');}catch(error){failure(error);}}}><Icon name="key" size={16}/> Review simulated investment</button>
     </Card>
   </div>
   <Card>{sectionHead('Holdings & Watchlist',<Badge tone="neutral">Demo Data</Badge>)}<input className="full" placeholder="Search ETH, SOL, USDC, OUSG…" aria-label="Search holdings" value={filter} onChange={event=>setFilter(event.target.value)}/>
     {holdings.filter(asset=>(asset.symbol+' '+asset.name).toLowerCase().includes(filter.toLowerCase())).map(asset=><div className="pair holding" key={asset.symbol}><div><strong className="assetLabel"><AssetIcon symbol={asset.symbol}/>{asset.symbol} · {asset.name}</strong><small className="muted">{watch.includes(asset.symbol)?'Watching':'Demo holding'}</small></div><span className="mono">${money(asset.cents)} <small className="positive">{asset.change}</small></span><button className="chip" aria-pressed={watch.includes(asset.symbol)} aria-label={(watch.includes(asset.symbol)?'Unwatch ':'Watch ')+asset.symbol} onClick={()=>setWatch(previous=>previous.includes(asset.symbol)?previous.filter(item=>item!==asset.symbol):[...previous,asset.symbol])}>{watch.includes(asset.symbol)?'★':'☆'}</button></div>)}
     {!assets.some(asset=>(asset.symbol+' '+asset.name).toLowerCase().includes(filter.toLowerCase()))&&<p className="empty">No assets match your search.</p>}
   </Card>
 </>;
 const activity=()=>{
   const activityEntries=[...paperEntries,...(live&&category==='Investments'?entries.filter(entry=>entry.category==='Investments'):currentEntries)];
   const list=activityEntries.filter(entry=>(category==='All'||entry.category===category)&&(status==='All statuses'||entry.status===status));
   return <>
    <div className="filterRow"><div className="segmented">{(['All','Payments','Orders','Investments'] as const).map(item=><button key={item} aria-pressed={category===item} onClick={()=>setCategory(item)}>{item}</button>)}</div><select aria-label="Filter by status" value={status} onChange={event=>setStatus(event.target.value as typeof status)}>{['All statuses','Pending','Approved','Completed','Failed','Cancelled'].map(item=><option key={item}>{item}</option>)}</select></div>
    {live&&category==='Investments'&&<p className="muted">Simulated investments from this browser</p>}<div className="stack activityRows">{list.map(entry=><EntryRow key={entry.id} entry={entry} onClick={()=>viewReceipt(entry)}/>)}{!list.length&&<Card><p className="empty">No activity matches these filters.</p></Card>}</div>
    {live&&liveOrdersPanel()}
   </>;
 };
 const securityEntries=currentEntries.filter(entry=>/policy|agent|permission|limit|blocked/i.test(entry.name));
 const keyPage=()=> <>
   <div className="grid">
     <Card>{sectionHead('AI Agent Guardrail Status',<Badge tone={walletRequired||inactiveAgent?'neutral':activePaused?'red':'green'}>{walletRequired?'Disconnected':inactiveAgent?'Unconfigured':activePaused?'Paused':live&&!snapshot?'Loading':'Active'}</Badge>)}<p className="muted">Emergency pause blocks agent-assisted order execution.</p><div className="actions"><button className={activePaused?'secondary':'danger'} onClick={()=>open('pause')}><Icon name="alert" size={15}/> {activePaused?'Resume AI Agent':'Emergency Pause'}</button>{live&&<button className="secondary" onClick={()=>open('revoke')}>Revoke agent</button>}</div></Card>
     <Card>{sectionHead('Wallet Information',<button className="textLink" onClick={()=>open('wallet')}>View wallet</button>)}<Pair label="Wallet address"><span className="mono">{live?(owner?short(owner):'Disconnected'):short(demoAddress)}</span></Pair><Pair label="Network">{live?'Ethereum Sepolia':'Base Sepolia · Demo'}</Pair><Pair label="Policy permissions">{live?'1 owner · 1 agent':'Demo profile'}</Pair></Card>
     <Card>{sectionHead('Spending Limits',<button className="textLink" onClick={()=>open('limits')}>Edit limits</button>)}<Pair label="Per transaction"><span className="mono">{live?testAmount(snapshot?.maxOrder):money(policy.perOrder)+' USDC'}</span></Pair><Pair label="Daily remaining"><span className="mono">{live?testAmount(snapshot?.remaining):money(Math.max(0,policy.perDay-spentToday(policy)))+' USDC'}</span></Pair><div className="track"><span style={{width:live&&snapshot?.maxDay?String(Number(snapshot.remaining*100n/snapshot.maxDay))+'%':policy.perDay?Math.max(0,1-spentToday(policy)/policy.perDay)*100+'%':'0%'}}/></div></Card>
     <Card>{sectionHead('AI Agent Permissions')}{live?<><Pair label="Authorized agent"><span className="mono">{snapshot?short(snapshot.agent):'—'}</span></Pair><Pair label="Policy revision">{snapshot?.revision.toString()??'—'}</Pair></>:<>{([['shopping','Multi-Merchant Shopping'],['invest','Portfolio Rebalance']] as const).map(([permission,label])=><label className="toggleRow" key={permission}><span><strong>{label}</strong><small>Requires your approval</small></span><input type="checkbox" checked={policy[permission]} onChange={event=>setPolicy(value=>({...value,[permission]:event.target.checked}))}/></label>)}</>}</Card>
     <Card>{sectionHead('Approved Merchants',<button className="textLink" onClick={()=>open('merchant')}>Manage</button>)}{(live?liveMerchantList:policy.merchants).map((merchant,index)=><Pair key={merchant} label={live?short(merchant):merchant}><Badge tone={live?(snapshot?.permissions[index]?'green':'neutral'):'green'}>{live?(snapshot?snapshot.permissions[index]?'Allowed':'Blocked':'Unknown'):'Allowed'}</Badge></Pair>)}{!live&&!policy.merchants.length&&<p className="empty">No approved merchants.</p>}</Card>
     <Card>{sectionHead('Security History')}{securityEntries.length?securityEntries.slice(0,4).map(entry=><EntryRow key={entry.id} entry={entry} onClick={()=>viewReceipt(entry)}/>):<p className="empty">No security events recorded in this browser.</p>}</Card>
   </div>
   {approvalQueue()}
 </>;
 const checkoutPage=()=> {
   if(checkout==='failed')return <Card className="result"><span className="entryIcon red"><Icon name="alert"/></span><h2>{live?'Transaction could not be confirmed':'Transaction blocked by PYQO Key'}</h2><p className="muted">{problem}</p>{hash&&<a className="textLink" href={explorer(hash)} target="_blank" rel="noreferrer">Check Sepolia receipt</a>}<button className="secondary" onClick={()=>{setCheckout('review');setNotice(undefined);}}>Back to review</button></Card>;
   if(checkout==='success'||(live&&checkout==='approved'))return <Card className="result"><span className="entryIcon green"><Icon name="check"/></span><h2>{live?'Approval confirmed':'Settlement completed'}</h2><p className="muted">{live?'Your exact disbursements are authorized. Review execution in Activity.':'Your simulated merchant payments are in Activity.'}</p><Link className="primary" href="/activity">View Activity</Link></Card>;
   return <div className="grid">
     <Card>{sectionHead('Split Disbursement ('+(live?new Set(liveItems.map(item=>item.recipient)).size:split.length)+' Merchants)',<Badge>{live?'Sepolia':'Demo Data'}</Badge>)}
       {live?liveItems.map(item=><div className="product stack" key={item.id}><Pair label={item.merchant}>{testAmount(BigInt(item.amount*item.quantity))}</Pair><div className="muted">{item.name} × {item.quantity}</div><code>{item.recipient}</code></div>):split.map(group=><div className="product" key={group.merchant}><Pair label={group.merchant}><span className="mono">{money(group.cents)} USDC</span></Pair><p className="muted">{group.lines.map(line=>line.product.name+' × '+line.quantity).join(', ')}</p><span className={policy.merchants.includes(group.merchant)?'positive':'negative'}>{policy.merchants.includes(group.merchant)?'Allowlisted in PYQO Key':'Outside the merchant allowlist'}</span></div>)}
       {!(live?liveItems.length:split.length)&&<p className="empty">Your cart is empty. Add items in Dot AI.</p>}
       {live?<p className="muted">The approval expires after one hour. It records an exact order and leaves funds available until execution.</p>:<p className="muted">Demo settlement records the disbursements locally.</p>}
     </Card>
     <Card>{sectionHead('Payment Confirmation')}
       <Pair label="Merchant subtotal"><span className="mono">{live?testAmount(BigInt(liveTotal)):money(cartTotal)+' USDC'}</span></Pair>
       <Pair label="Network fee">{live?'Estimated in MetaMask':money(checkoutFee)+' USDC (demo)'}</Pair>
       <Pair label="Total settlement"><span className="mono">{live?testAmount(BigInt(liveTotal)):money(cartTotal+checkoutFee)+' USDC'}</span></Pair>
       <div className={'notice '+(!live&&allowedForDemo?'red':'green')}><Icon name="key" size={17}/><span>{live?'Sepolia will validate the active key, allowlisted recipients and spending caps.':allowedForDemo||'PYQO Key policy check passed.'}</span></div>
       <button className="primary full" disabled={busy||(live?!liveItems.length:!cart.length)} onClick={()=>live?submitLiveOrder():submitDemoOrder(!!demoApproved)}>{busy?'Waiting for confirmation…':live?'Approve in MetaMask':demoApproved?'Execute demo settlement':'Approve demo order'}</button>
        <Link href="/dot" className="secondary full">Back to cart</Link>
        {live&&<Link href="/pilot" className="textLink">Sepolia setup and funding</Link>}
     </Card>
   </div>;
 };
  const pilot=()=>{
    const checks=snapshot&&account===owner?pilotReadiness(snapshot,liveMerchantList):undefined;
    const ready=checks&&checks.gas&&checks.deposit&&checks.policy&&checks.active&&checks.merchants.every(Boolean);
    return <div className="grid">
      <div className="stack">
        <Card>
          {sectionHead('Two-store test order',<Badge tone="amber">Ethereum Sepolia</Badge>)}
          <p className="muted">Pay fictional merchants using test USDC. Gas is paid separately in Sepolia ETH.</p>
          {pilotProducts.map(product=><Pair key={product.id} label={product.merchant+' · '+product.name}>{testAmount(BigInt(product.amount))}</Pair>)}
          <Pair label="Order total"><strong>3.00 test USDC</strong></Pair>
          <button className="primary full" disabled={!ready||busy} onClick={()=>{setMode('live');setPick(pilotProducts.map(product=>({id:product.id,quantity:1})));beginCheckout();}}>Review the 3.00 USDC order</button>
          <p className="muted">Approve the order in MetaMask, then open Activity to review and sign its execution. The execution receipt is linked from Activity.</p>
        </Card>
        {account&&liveOrdersPanel()}
      </div>
      <Card>
        {sectionHead('Wallet setup',<Badge tone={ready?'green':'amber'}>{ready?'Ready for review':'Setup required'}</Badge>)}
        {!account&&<><p className="muted">Connect your MetaMask wallet on Sepolia. Have a second test wallet address you control for the key policy.</p><button className="primary full" disabled={busy} onClick={()=>void connect()}>Connect MetaMask</button></>}
        {account&&account!==owner&&<p className="notice">Switch to your owner wallet in MetaMask to set up and approve this order.</p>}
        {account&&account===owner&&<>
          <Pair label="Owner wallet"><span className="mono">{short(account)}</span></Pair>
          {!checks&&<p className="muted" role="status">{snapshotFailed?'Sepolia data could not be loaded. Refresh to try again.':'Checking your Sepolia wallet and PYQO policy…'}</p>}
          {checks&&snapshot&&<>
            <Pair label="Wallet gas">{checks.gas?formatEther(snapshot.gasBalance)+' Sepolia ETH':'Fund with Sepolia ETH'}</Pair>
            <Pair label="Wallet test USDC">{testAmount(snapshot.walletBalance)}</Pair>
            <Pair label="PYQO deposit">{testAmount(snapshot.balance)}</Pair>
            {!checks.deposit&&<button className="secondary full" disabled={busy||!checks.gas||snapshot.walletBalance<pilotTotal-snapshot.balance} onClick={()=>open('deposit',formatUSDC(pilotTotal-snapshot.balance))}>Deposit {testAmount(pilotTotal-snapshot.balance)}</button>}
            <Pair label="Spending policy">{checks.policy?'Ready':'Requires setup'}</Pair>
            {!checks.policy&&<><p className="muted">Enter a second test wallet address you control. Both the per-order cap and today’s remaining limit must cover 3.00 USDC.</p><button className="secondary full" disabled={busy||!checks.gas} onClick={()=>open('limits','3')}>Configure spending policy</button></>}
            {pilotProducts.map((product,index)=><Pair key={product.id} label={product.merchant}>{checks.merchants[index]?'Allowlisted':<button className="textLink" disabled={busy||!checks.gas} onClick={()=>open('merchant',product.recipient)}>Review allowlist</button>}</Pair>)}
            {!checks.active&&<button className="secondary full" disabled={busy||!checks.gas} onClick={()=>open('pause')}>Review paused policy</button>}
          </>}
          <button className="secondary full" disabled={busy||(!snapshot&&!snapshotFailed)} onClick={()=>setSnapshotRetry(value=>value+1)}>Refresh Sepolia balances and policy</button>
        </>}
        <a className="textLink" href="https://faucet.circle.com/" target="_blank" rel="noreferrer">Get Sepolia test USDC from Circle Faucet</a>
      </Card>
    </div>;
  };
 const settingsPage=()=> <>
   <Card className="profile"><span className="avatar">{settings.profile.split(' ').map(part=>part[0]).slice(0,2).join('')||'P'}</span><div><h2>{settings.profile}</h2><p className="muted mono">{live?(account?short(account)+' · Ethereum Sepolia':'Disconnected wallet'):short(demoAddress)+' · Base Sepolia (Demo)'}</p><Badge tone="green">{live?'Sepolia mode':'Passkey Demo Verified'}</Badge></div></Card>
   <Card>{sectionHead('Appearance & Display')}<Field label="Display name"><input value={settings.profile} maxLength={48} onChange={event=>setSettings(previous=>({...previous,profile:event.target.value}))}/></Field><p className="muted">Theme mode</p><div className="segmented settingsThemes">{['light','dark','system'].map(theme=><button key={theme} aria-pressed={settings.theme===theme} onClick={()=>setSettings(previous=>({...previous,theme}))}>{theme}</button>)}</div><Pair label="Primary currency">USD ($)</Pair></Card>
   <Card>{sectionHead('Notifications & Demo Data')}{([['alerts','Approval Queue Alerts'],['warnings','Safeguard Cap Warnings']] as const).map(([id,label])=><label key={id} className="toggleRow"><span>{label}<small>Show on the Home screen</small></span><input type="checkbox" checked={settings[id]} onChange={event=>setSettings(previous=>({...previous,[id]:event.target.checked}))}/></label>)}<div className="actions"><button className="secondary" onClick={()=>open('reset')}>Reset Demo Data</button><Link href="/onboarding" className="primary">Replay Onboarding</Link></div></Card>
   <Card>{sectionHead('Integration access')}
     <p className="muted">{!service?(statusFailed?'Integration status unavailable.':'Checking integration status…'):service.dotProvider==='n8n'?(service.discovery?'Dot shopping via n8n is configured.':'Dot shopping needs an n8n discovery webhook.'):service.dotProvider==='openai'?'Dot shopping uses OpenAI.':'Dot shopping uses the local catalog.'}</p>
     {service?.reviewerAuthorized&&<p>Reviewer access verified. <Link className="textLink" href="/dot">Open Dot AI Shopping</Link></p>}
     <form className="stack" onSubmit={event=>{
       event.preventDefault();
       const form=event.currentTarget;
       const value=String(new FormData(form).get('token')??'').trim();
       void run(async()=>{
         const result=await loadIntegrationStatus(value);
         if(!result.reviewerAuthorized)throw Error('That reviewer token was not accepted. Paste the PYQO reviewer token and try again.');
         sessionStorage.setItem('pyqo-access',value);
         setToken(value);setService(result);setStatusFailed(false);form.reset();info('Reviewer token verified and saved for this tab.');
       });
     }}>
       <Field label="Demo access token"><input type="password" name="token" placeholder="Paste the PYQO reviewer token" autoComplete="off" required/></Field>
       <button className="secondary" disabled={busy||(!service&&!statusFailed)}>{busy?'Verifying…':'Save access token'}</button>
     </form>
   </Card>
 </>;
 const slides=[['bag','Shop across merchants in one USDC approval.','Ask Dot to compare products and prepare one order for multiple stores.'],['invest','Explore allocations for your USDC.','Build a multi-asset allocation in the simulated portfolio.'],['key','Programmable safeguards on every action.','Set spending caps and merchant permissions before approving an order.']];
 const onboarding=()=> <div className="grid">
   <Card className="onboardValue"><span className="caption purpleText">{slide+1} / 3 · Get to know PYQO</span><span className="entryIcon purple"><Icon name={slides[slide][0]}/></span><h1>{slides[slide][1]}</h1><p className="muted">{slides[slide][2]}</p><div className="sectionHead"><button className="secondary" disabled={!slide} onClick={()=>setSlide(slide-1)}>Back</button><button className="primary" onClick={()=>slide<2?setSlide(slide+1):document.getElementById('demo-launch')?.focus()}>{slide<2?'Next':'Choose account'}</button></div></Card>
   <Card>{sectionHead('Demo Smart Account',<Badge tone="green">Ready</Badge>)}<p className="muted">Choose a demo profile or connect your Sepolia wallet.</p><div className="stack">{['Passkey Demo','Family Demo','Merchant Demo'].map(item=><label className="option" key={item}><Icon name="wallet"/><span>{item}</span><input type="radio" name="fixture" checked={fixture===item} onChange={()=>setFixture(item)}/></label>)}</div><Pair label="Network">Base Sepolia · Demo</Pair><button id="demo-launch" className="primary full" onClick={()=>{setMode('demo');setSettings(value=>({...value,profile:fixture==='Passkey Demo'?'Alex Rivera':fixture}));router.push('/');}}>Launch PYQO with {fixture}</button><button className="secondary full" disabled={busy} onClick={()=>void run(async()=>{const connected=await connectMetaMask();setAccount(connected);setMode('live');router.push('/');})}>Connect MetaMask</button></Card>
 </div>;

 const dialogBody=()=>{
   if(!dialog)return null;
   const {kind,order}=dialog;
   if(kind==='wallet')return <div className="stack">
     <Pair label="Mode">{live?'Ethereum Sepolia':'Demo Data'}</Pair><Pair label="Wallet">{account?<span className="mono">{short(account)}</span>:'Disconnected'}</Pair>
     {live&&snapshot&&<><Pair label="PYQO test USDC">{testAmount(snapshot.balance)}</Pair><Pair label="Wallet test USDC">{testAmount(snapshot.walletBalance)}</Pair><Pair label="Contract allowance">{testAmount(snapshot.allowance)}</Pair></>}
     <button className="primary full" disabled={busy} onClick={()=>void connect()}>{busy?'Connecting…':account?'Reconnect MetaMask':'Connect MetaMask'}</button>
     <button className="secondary full" onClick={()=>{setMode(live?'demo':'live');close();if(screen==='pilot')router.push('/');}}>{live?'Use demo data':'Use Sepolia mode'}</button>
     <div className="actions"><button className="secondary" onClick={()=>open('receive')}>Receive QR</button><button className="secondary" onClick={()=>open('withdraw')}>Withdraw USDC</button></div>
   </div>;
   if(kind==='receipt'&&currentReceipt)return <div className="stack">
     <div className="sectionHead"><h3 className="assetLabel">{currentReceipt.assetSymbol&&<AssetIcon symbol={currentReceipt.assetSymbol}/>} {currentReceipt.name}</h3><Badge tone={tone(currentReceipt.status)}>{currentReceipt.status}</Badge></div>
     <Pair label="Date">{currentReceipt.date}</Pair><Pair label="Type">{currentReceipt.category}</Pair><Pair label="USDC amount"><span className="mono">${transactionMoney(Math.abs(currentReceipt.cents))}</span></Pair>
     <Pair label="Network fee">{currentReceipt.gasWei?formatEther(BigInt(currentReceipt.gasWei))+' Sepolia ETH':currentReceipt.fee===undefined?'—':money(currentReceipt.fee)+' USDC (demo)'}</Pair><p className="muted">{currentReceipt.detail}</p>
     {currentReceipt.hash?<a className="secondary full" href={explorer(currentReceipt.hash)} target="_blank" rel="noreferrer">View on Sepolia Etherscan <Icon name="link" size={15}/></a>:<Badge>Demo receipt</Badge>}
   </div>;
   if(kind==='receive')return <div className="stack">
     {qrTarget?<><ReceiveCode value={live?'ethereum:'+qrTarget+'@11155111':qrTarget}/><code>{qrTarget}</code><p className="muted">{live?'Receive on Ethereum Sepolia. Deposit into PYQO from Home once USDC arrives.':'This address is for QR demonstrations.'}</p><button className="secondary full" onClick={()=>void navigator.clipboard.writeText(qrTarget).then(()=>setCopied(true)).catch(failure)}>{copied?'Copied':'Copy address'}</button></>:<><p className="muted">Connect your wallet to generate a receive code.</p><button className="primary" onClick={()=>void connect()}>Connect MetaMask</button></>}
   </div>;
   if(kind==='payment'&&payment)return <div className="stack"><Pair label="Recipient"><code>{payment.recipient}</code></Pair><Pair label="Amount"><span className="mono">{payment.raw} USDC</span></Pair><Pair label="Network">{live?'Ethereum Sepolia':'Demo'}</Pair><p className="muted">Direct payments use your balance and are separate from agent permissions.</p><button className="primary full" disabled={busy||(live&&!account)} onClick={confirmPayment}>{busy?'Waiting for receipt…':live?'Confirm in MetaMask':'Send demo USDC'}</button></div>;
   if(kind==='send'||kind==='scan')return <form className="stack" onSubmit={amountForm}>
     <div className="actions"><button type="button" className="chip" onClick={()=>open(kind==='scan'?'send':'scan')}>{kind==='scan'?'Enter address':'Scan QR'}</button><button type="button" className="chip" onClick={()=>open('receive')}>My receive code</button></div>
     {kind==='scan'&&<Scanner onCode={value=>{try{setRecipient(paymentAddress(value));info('QR address read. Review it before paying.');}catch{failure(Error('Use a valid wallet QR for Ethereum Sepolia, or enter the address manually.'));}}}/>}
     <Field label="Recipient address"><input value={recipient} onChange={event=>setRecipient(event.target.value)} placeholder="0x…" required/></Field><Field label="Amount (USDC)"><input name="amount" inputMode="decimal" defaultValue={dialog.preset} placeholder="0.00" required/></Field>
     <button className="primary full">Review payment</button>
   </form>;
   if(kind==='investment')return <div className="stack">
     <Badge>Simulation</Badge>{investmentLines.map(item=><Pair key={item.symbol} label={<span className="assetLabel"><AssetIcon symbol={item.symbol}/>{item.symbol}</span>}>{item.raw} USDC</Pair>)}
     <p className="muted">Approval records a simulated allocation in your demo activity.</p><button className="primary full" onClick={()=>void run(()=>{
       const cents=investmentLines.reduce((sum,item)=>sum+demoAmount(item.raw),0);
       if(policy.paused||!policy.invest)throw Error('Investment simulation is paused in PYQO Key.');
       if(cents>policy.perOrder||cents+spentToday(policy)>policy.perDay)throw Error('This allocation exceeds your demo spending limits.');
       if(cents>demoBalance)throw Error('Your demo USDC balance is too low.');
       setDemoBalance(value=>value-cents);setPolicy(value=>addSpending(value,cents));setPendingInvest(false);
       addEntry({name:'Simulated allocation approved',category:'Investments',status:'Completed',cents,allocation:Object.fromEntries(investmentLines.map(item=>[item.symbol,demoAmount(item.raw)])),detail:investmentLines.map(item=>item.symbol+' '+item.raw+' USDC').join(' · ')});
       close();info('Simulated allocation recorded in demo Activity.');
     })}>Approve simulation</button>
   </div>;
   if(kind==='pause'||kind==='revoke')return <div className="stack"><p>{live?'Changing this on-chain policy invalidates outstanding approvals.':'This controls agent-assisted orders in your demo.'}</p><button className="danger full" disabled={busy||(live&&!account)} onClick={()=>updatePause(kind==='revoke')}>{kind==='revoke'?'Revoke agent':activePaused?'Resume agent':'Pause agent'}</button></div>;
   if((kind==='execute'||kind==='cancel')&&order)return <div className="stack">
     {order.recipients.map((item,index)=><Pair key={item} label={item}>{testAmount(BigInt(order.amounts[index]))}</Pair>)}
     <Pair label="Total">{testAmount(BigInt(order.total))}</Pair><p className="muted">{kind==='execute'?'MetaMask will request execution of these exact payments.':'Cancel this pending on-chain approval in MetaMask.'}</p>
     <button className="primary full" disabled={busy||!account} onClick={()=>executeOrder(order,kind==='cancel')}>{busy?'Waiting for receipt…':kind==='execute'?'Execute in MetaMask':'Cancel in MetaMask'}</button>
   </div>;
   if(kind==='reset')return <div className="stack"><p>Reset demo balances, cart, activity and safeguards to their initial values?</p><button className="danger full" onClick={()=>void run(async()=>{await navigator.locks.request(paperKey,()=>localStorage.removeItem(paperKey));setPaperFills([]);setDemoBalance(1248050);setPolicy(demoPolicy);setCart(initialCart);setEntries(seedActivity);setPendingInvest(true);setWatch(['ETH','SOL']);setChat([]);close();info('Demo data reset.');})}>Reset demo</button></div>;
   return <form className="stack" onSubmit={amountForm}>
     {live&&kind==='deposit'&&<><Pair label="Wallet test USDC">{testAmount(snapshot?.walletBalance)}</Pair><p className="muted">Sepolia ETH pays the network fee. The deposit uses test USDC.</p><a className="textLink" href="https://faucet.circle.com/" target="_blank" rel="noreferrer">Get test USDC on Ethereum Sepolia</a></>}
     {live&&(walletRequired||snapshotFailed||notice?.text.includes('Switch MetaMask'))&&<button type="button" className="secondary" disabled={busy} onClick={()=>void run(async()=>{setAccount(await connectMetaMask());setMode('live');setSnapshotRetry(value=>value+1);info('Connected to Ethereum Sepolia. Review your amount to continue.');})}>Connect MetaMask on Sepolia</button>}
     {(kind==='deposit'||kind==='withdraw')&&<><p className="muted">{live?(kind==='deposit'?'Depositing may require an exact USDC allowance approval in MetaMask.':'Withdraw test USDC from your PYQO balance to your wallet.'):'Practice this action with simulated USDC.'}</p><Field label="Amount (USDC)"><input name="amount" inputMode="decimal" defaultValue={dialog.preset} placeholder="0.00" required/></Field></>}
     {kind==='limits'&&<>{live&&<Field label="Authorized agent address"><input name="agent" defaultValue={snapshot&&!inactiveAgent?snapshot.agent:''} placeholder="0x…" required/></Field>}<Field label="Per-order cap (USDC)"><input name="perOrder" inputMode="decimal" defaultValue={live?(dialog.preset??(snapshot?formatUSDC(snapshot.maxOrder):'')):policy.perOrder/100} required/></Field><Field label="Daily cap (USDC)"><input name="perDay" inputMode="decimal" defaultValue={live?(dialog.preset??(snapshot?formatUSDC(snapshot.maxDay):'')):policy.perDay/100} required/></Field></>}
     {kind==='merchant'&&<><Field label={live?'Merchant wallet address':'Merchant name'}><input name="merchant" list="merchant-list" defaultValue={dialog.preset} required/><datalist id="merchant-list">{(live?liveMerchantList:[...new Set([...demoProducts.map(item=>item.merchant),...policy.merchants])]).map(item=><option value={item} key={item}/>)}</datalist></Field><Field label="Permission"><select name="permission"><option value="allow">Allow</option><option value="block">Block</option></select></Field></>}
     <button className="primary full" disabled={busy||walletRequired}>{busy?'Waiting for confirmation…':live?'Review in MetaMask':kind==='deposit'?'Deposit demo USDC':kind==='withdraw'?'Withdraw demo USDC':'Save demo policy'}</button>
   </form>;
 };
  const pages={home,dot,invest,activity,key:keyPage,checkout:checkoutPage,settings:settingsPage,onboarding,pilot};
 return <div className={'shell '+(screen==='onboarding'?'onboardingShell':'')}>
   {screen!=='onboarding'&&<aside className="sidebar">
     <Link href="/" className="brand"><span className="brandMark">P</span><strong>PYQO</strong><Badge tone="neutral">{live?'Sepolia':'Demo'}</Badge></Link>
     {nav(false)}
     <div className="sideBottom"><Link href="/settings" className={screen==='settings'?'selected':''}><Icon name="settings"/> Profile & Settings</Link><button className="walletSide" onClick={()=>open('wallet')}><Icon name="wallet"/><span><strong>{live?(account?short(account):'Connect wallet'):settings.profile||'Demo account'}</strong><small>{live?'Ethereum Sepolia':'Demo account'}</small></span><Icon name="chevron" size={15}/></button></div>
   </aside>}
   <main>
     <header className="topbar"><div className="topTitle">{screen==='checkout'||screen==='settings'?<Link className="iconButton" aria-label="Back" href={screen==='checkout'?'/dot':'/'}><Icon name="back"/></Link>:<Link className="brandMark mobileMark" aria-label="PYQO Home" href="/">P</Link>}<h1 className="wideTitle">{title}</h1><h1 className="mobileTitle">{mobileTitle}</h1>{(screen==='home'||screen==='onboarding')&&<Badge tone="neutral">{live?'Sepolia':'Demo'}</Badge>}</div>
       <div className="topActions">{screen==='onboarding'?<Link className="bare" href="/">Skip</Link>:<button className="walletChip" onClick={()=>open('wallet')}><Icon name="wallet" size={16}/><span>{live?(account?short(account):'Connect wallet'):short(demoAddress)}</span></button>}<button className="iconButton" aria-label="Toggle color theme" onClick={()=>setSettings(value=>({...value,theme:document.documentElement.dataset.theme==='dark'?'light':'dark'}))}><Icon name={settings.theme==='dark'?'sun':'moon'} size={17}/></button>{screen!=='onboarding'&&screen!=='settings'&&<Link className="iconButton settingsIcon" aria-label="Settings" href="/settings"><Icon name="settings" size={17}/></Link>}</div>
     </header>
     <div className="workspace">
       {!dialog&&banner()}
        {screen==='home'&&<div className="actions"><Link href="/pilot" className="secondary">Try the Sepolia checkout pilot</Link></div>}
       {screen==='home'&&!live&&(settings.alerts&&demoApproved||settings.warnings&&spentToday(policy)>=policy.perDay*.8)&&<div className="notice" role="status">{settings.warnings&&spentToday(policy)>=policy.perDay*.8?'Demo spending is at 80% or more of the daily cap.':'An approved demo order is ready to execute.'}</div>}
       {pages[screen]()}
     </div>
   </main>
   {screen!=='onboarding'&&nav(true)}
   {dialog&&<Modal title={names[dialog.kind]} onClose={close} busy={busy}>{banner(true)}{dialogBody()}</Modal>}
 </div>;
}

