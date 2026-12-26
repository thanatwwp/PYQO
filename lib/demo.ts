export const DEMO_CHECKOUT_FEE_CENTS=2;
export const demoProducts = [
  {id:'adapter',name:'70W USB-C GaN Adapter',merchant:'Apple Store',detail:'Compact USB-C wall charger · demo catalog',cents:9900},
  {id:'balm',name:'Resurrection Hand Balm',merchant:'Aesop',detail:'75 mL · demo catalog',cents:4300},
  {id:'cable',name:'Braided USB-C Cable',merchant:'Nothing Tech Store',detail:'1.8 m · demo catalog',cents:1800},
];
export const assets = [
  {symbol:'ETH',name:'Ethereum',value:8914.45,change:'+4.32%',color:'#7C3AED'},
  {symbol:'SOL',name:'Solana',value:5365.20,change:'+6.08%',color:'#A78BFA'},
  {symbol:'USDC',name:'Base Vault',value:12360.50,change:'+4.21% APY',color:'#6366F1'},
  {symbol:'OUSG',name:'Tokenized T-Bills',value:2300,change:'+4.85% APY',color:'#C4B5FD'}
];
export type Category='Payments'|'Orders'|'Investments';
export type Status='Pending'|'Approved'|'Completed'|'Failed'|'Cancelled';
export type Entry={id:string;assetSymbol?:string;name:string;category:Category;status:Status;cents:number;date:string;detail:string;fee?:number;hash?:`0x${string}`;gasWei?:string;owner?:string;allocation?:Record<string,number>};
export function portfolioHoldings(entries:Entry[]){
  const holdings=assets.map(asset=>({...asset,cents:Math.round(asset.value*100)}));
  for(const entry of entries){
    if(entry.category!=='Investments'||entry.status!=='Completed'||entry.name!=='Simulated allocation approved')continue;
    for(const holding of holdings){
      // Older receipts store each allocation as "SYMBOL amount USDC".
      const legacyLine=entry.detail.split(' · ').find(line=>line.startsWith(holding.symbol+' '));
      const cents=entry.allocation?.[holding.symbol]??Math.round(Number(legacyLine?.split(' ')[1])*100);
      if(Number.isSafeInteger(cents)&&cents>0)holding.cents+=cents;
    }
  }
  return holdings;
}
export const seedActivity:Entry[]=[
  {id:'cart',name:'Apple Store & Aesop',category:'Orders',status:'Pending',cents:14200,date:'Dec 26, 11:42 AM',detail:'Multi-merchant cart checkout'},
  {id:'nothing',name:'Nothing Tech Store',category:'Payments',status:'Completed',cents:19500,date:'Dec 26, 11:14 AM',detail:'Demo payment',fee:2},
  {id:'eth',assetSymbol:'ETH',name:'ETH DCA Purchase',category:'Investments',status:'Completed',cents:80000,date:'Dec 25, 4:05 PM',detail:'Simulated portfolio allocation'},
  {id:'blocked',name:'Blocked Payment Attempt',category:'Payments',status:'Failed',cents:72000,date:'Dec 24, 5:18 PM',detail:'Merchant outside the demo allowlist'},
  {id:'deposit',name:'USDC Deposit (Base)',category:'Payments',status:'Completed',cents:135000,date:'Dec 24, 10:20 AM',detail:'Simulated demo deposit'},
];
export const defaults={theme:'light',alerts:true,warnings:true,profile:'Alex Rivera'};
export const utcDay=()=>new Date().toISOString().slice(0,10);
export const demoPolicy={paused:false,perOrder:100000,perDay:150000,spent:0,spentDay:utcDay(),shopping:true,invest:true,merchants:['Apple Store','Aesop','Nothing Tech Store']};
export type Policy=typeof demoPolicy;
export const spentToday=(policy:Policy)=>!policy.spentDay||policy.spentDay===utcDay()?policy.spent:0;
export const addSpending=(policy:Policy,cents:number)=>({...policy,spentDay:utcDay(),spent:spentToday(policy)+cents});
export type Product=(typeof demoProducts)[number];
export type Line={product:Product;quantity:number};
export const initialCart=demoProducts.slice(0,2).map(product=>({product,quantity:1}));
export const demoAddress='0x71c2000000000000000000000000000000009a4f';
export const money=(cents:number)=>new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(cents/100);
export const totalOf=(lines:Line[])=>lines.reduce((sum,{product,quantity})=>sum+product.cents*quantity,0);
export const groupCart=(lines:Line[])=>{
  const groups=new Map<string,{merchant:string;lines:Line[];cents:number}>();
  for(const line of lines){
    const merchant=line.product.merchant;
    const group=groups.get(merchant)??{merchant,lines:[],cents:0};
    group.lines.push(line);
    group.cents+=line.product.cents*line.quantity;
    groups.set(merchant,group);
  }
  return [...groups.values()];
};
export function demoAmount(raw:string) {
  if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(raw.trim())) throw Error('Enter a USDC amount with up to two decimal places.');
  const [whole,fraction='']=raw.trim().split('.');
  const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(cents<=0) throw Error('Enter an amount greater than zero.');
  return cents;
}
export function guardShopping(policy:Policy,lines:Line[],balance:number,fee:number){
  const total=totalOf(lines)+fee;
  if(!lines.length) return 'Add at least one item to your cart.';
  if(policy.paused||!policy.shopping) return 'Shopping is paused in PYQO Key.';
  if(groupCart(lines).some(group=>!policy.merchants.includes(group.merchant))) return 'A merchant is outside your approved list.';
  if(total>policy.perOrder||total+spentToday(policy)>policy.perDay) return 'This order exceeds a PYQO Key spending limit.';
  if(total>balance) return 'Your demo USDC balance is too low.';
  return '';
}

