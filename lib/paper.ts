import {demoPolicy,type Policy} from './demo.ts';

export const paperStartingCash=100000; // cents
export const groups=['Stocks','Commodities','Crypto'] as const;
type Group=typeof groups[number];
function asset(symbol:string,name:string,group:Group,unit:string,unitCents:number,aliases:string[]=[]){
  const names=[...new Set([symbol.toLowerCase(),name.toLowerCase(),...aliases])].join('|');
  const units=group==='Stocks'?'shares?|stocks?':unit==='troy ounce'?'(?:troy )?ounces?|oz':unit+'s?';
  const command=new RegExp('^(?:buy|purchase)(?: me)? (?:(\\d+|a|an|one|two|three|four|five) )?(?:(?:paper )?(?:'+units+') (?:of |in )?)?(?:'+names+')(?: (?:paper )?(?:'+units+'))?(?: \\(paper\\)| as a paper trade)?$','i');
  const mention=new RegExp('\\b(?:'+names+')\\b','i');
  return {id:symbol.toLowerCase(),symbol,name,group,unit,unitCents,command,mention};
}
export const instruments=[
  asset('NVDA','NVIDIA','Stocks','share',10000,['nvdia','nvida']),
  asset('AAPL','Apple','Stocks','share',12500),
  asset('MSFT','Microsoft','Stocks','share',18000),
  asset('AMZN','Amazon','Stocks','share',9500),
  asset('GOOGL','Alphabet','Stocks','share',13500,['google']),
  asset('TSLA','Tesla','Stocks','share',16000),
  asset('META','Meta Platforms','Stocks','share',15000),
  asset('AMD','Advanced Micro Devices','Stocks','share',8500),
  asset('GOLD','Gold','Commodities','gram',7500),
  asset('SILVER','Silver','Commodities','troy ounce',2500),
  asset('WTI','Crude Oil','Commodities','barrel',6500,['oil','wti crude']),
  asset('COPPER','Copper','Commodities','pound',400),
  asset('BTC','Bitcoin','Crypto','coin',25000),
  asset('ETH','Ethereum','Crypto','coin',15000,['ether']),
  asset('SOL','Solana','Crypto','coin',6000),
  asset('BNB','BNB','Crypto','coin',8000),
  asset('XRP','XRP','Crypto','coin',200),
  asset('ADA','Cardano','Crypto','coin',100),
  asset('DOGE','Dogecoin','Crypto','coin',25)
];
export const instrumentById=(id:string)=>instruments.find(item=>item.id===id);
export const paperProducts=instruments.map(item=>({
  id:item.id,name:item.name+' ('+item.symbol+')',merchant:'PYQO Paper Desk',
  detail:'Fixed fictional quote per '+item.unit,amount:item.unitCents*10000
}));
export const paperKey='pyqo-paper-fills-v1';
export type PaperFill={id:string;time:string;quantity:number;unitCents:number;source:string;instrumentId?:string};
export function fillInstrument(fill:PaperFill){
  const item=instrumentById(fill.instrumentId??'nvda');
  if(!item)throw Error('Unknown instrument in paper receipt.');
  return item;
}
export const unitsLabel=(unit:string,quantity:number)=>quantity===1?unit:unit+'s';

export function parsePaperBuy(text:string){
  const clean=text.toLowerCase().trim().replace(/^please\s+/,'').replace(/\s+please[.!]?$/,'').replace(/[.!]$/,'').replace(/\s+/g,' ');
  const words:Record<string,number>={a:1,an:1,one:1,two:2,three:3,four:4,five:5};
  for(const instrument of instruments){
    const match=instrument.command.exec(clean);
    if(!match)continue;
    const amount=match[1]??'one';
    const quantity=words[amount]??Number(amount);
    return {instrument,quantity:Number.isInteger(quantity)&&quantity>=1&&quantity<=5?quantity:0};
  }
  return null;
}

export function paperAccount(fills:PaperFill[]){
  const positions:Record<string,number>={};
  let cash=paperStartingCash;
  for(const fill of fills){
    const id=fillInstrument(fill).id;
    positions[id]=(positions[id]??0)+fill.quantity;
    cash-=fill.quantity*fill.unitCents;
  }
  return {cash,positions};
}

export function fillPaperOrder(fills:PaperFill[],id:string,quantity:number,source:string,policy:Policy,time:string,instrumentId='nvda'){
  if(fills.some(fill=>fill.id===id))return fills;
  const instrument=instrumentById(instrumentId);
  if(!instrument)throw Error('Unknown paper instrument.');
  if(!Number.isInteger(quantity)||quantity<1||quantity>5)throw Error('Choose between one and five whole units.');
  if(policy.paused||!policy.invest)throw Error('Paper trading is paused in the demo PYQO Key.');
  const cost=instrument.unitCents*quantity;
  const todaysSpend=fills.filter(fill=>fill.time.slice(0,10)===time.slice(0,10)).reduce((sum,fill)=>sum+fill.quantity*fill.unitCents,0);
  if(cost>policy.perOrder||cost+todaysSpend>policy.perDay)throw Error('This paper order exceeds your demo spending limits.');
  if(cost>paperAccount(fills).cash)throw Error('Insufficient paper buying power.');
  return [{id,quantity,instrumentId,unitCents:instrument.unitCents,source,time},...fills];
}

export const readFills=():PaperFill[]=>JSON.parse(localStorage.getItem(paperKey)??'[]');
export async function executePaperOrder(id:string,quantity:number,source:string,instrumentId:string){
  return navigator.locks.request(paperKey,()=>{
    const policy=JSON.parse(localStorage.getItem('pyqo-stitch-policy')??'null')??demoPolicy;
    const fills=fillPaperOrder(readFills(),id,quantity,source,policy,new Date().toISOString(),instrumentId);
    localStorage.setItem(paperKey,JSON.stringify(fills));
    return fills;
  });
}
