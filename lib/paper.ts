import {demoPolicy,type Policy} from './demo.ts';

export const paperStartingCash=100000; // cents
export const paperPrice=10000;
export const paperProduct={id:'nvda',name:'NVIDIA (NVDA) paper share',merchant:'PYQO Paper Desk',detail:'Fictional fixed fill price: 100.00 paper USDC per share.',amount:paperPrice*10000};
export const paperKey='pyqo-paper-fills-v1';
export type PaperFill={id:string;time:string;quantity:number;unitCents:number;source:string};

export function paperQuantity(text:string){
  const clean=text.toLowerCase().trim().replace(/^please\s+/,'').replace(/\s+please[.!]?$/,'').replace(/[.!]$/,'').replace(/\s+/g,' ');
  const match=/^(?:buy|purchase)(?: me)? (?:(\d+|a|an|one|two|three|four|five) )?(?:(?:paper )?(?:shares?|stocks?) (?:of |in )?)?(?:nvidia|nvdia|nvda|nvida)(?: (?:paper )?(?:shares?|stocks?))?(?: \(paper\)| as a paper trade)?$/.exec(clean);
  if(!match)return null;
  const words:Record<string,number>={a:1,an:1,one:1,two:2,three:3,four:4,five:5};
  const amount=match[1]??'one';
  const quantity=words[amount]??Number(amount);
  return Number.isInteger(quantity)&&quantity>=1&&quantity<=5?quantity:null;
}

export function paperAccount(fills:PaperFill[]){
  return fills.reduce((account,fill)=>({shares:account.shares+fill.quantity,cash:account.cash-fill.quantity*fill.unitCents}),{shares:0,cash:paperStartingCash});
}

export function fillPaperOrder(fills:PaperFill[],id:string,quantity:number,source:string,policy:Policy,time:string){
  if(fills.some(fill=>fill.id===id))return fills;
  if(!Number.isInteger(quantity)||quantity<1||quantity>5)throw Error('Choose between one and five whole NVDA shares.');
  if(policy.paused||!policy.invest)throw Error('Paper trading is paused in the demo PYQO Key.');
  const cost=paperPrice*quantity;
  const todaysSpend=fills.filter(fill=>fill.time.slice(0,10)===time.slice(0,10)).reduce((sum,fill)=>sum+fill.quantity*fill.unitCents,0);
  if(cost>policy.perOrder||cost+todaysSpend>policy.perDay)throw Error('This paper order exceeds your demo spending limits.');
  if(cost>paperAccount(fills).cash)throw Error('Insufficient paper buying power.');
  return [{id,quantity,unitCents:paperPrice,source,time},...fills];
}

export const readFills=():PaperFill[]=>JSON.parse(localStorage.getItem(paperKey)??'[]');
export async function executePaperOrder(id:string,quantity:number,source:string){
  return navigator.locks.request(paperKey,()=>{
    const policy=JSON.parse(localStorage.getItem('pyqo-stitch-policy')??'null')??demoPolicy;
    const fills=fillPaperOrder(readFills(),id,quantity,source,policy,new Date().toISOString());
    localStorage.setItem(paperKey,JSON.stringify(fills));
    return fills;
  });
}
