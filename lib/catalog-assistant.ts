import {formatUSDC} from './catalog.js';
import {demoOrderFee,shoppingBudget,shoppingCatalog,validatePlan} from './shopping-plan.js';

type Mode='demo'|'sepolia';
type Product=ReturnType<typeof shoppingCatalog>[number];

const productTerms:Record<string,RegExp>={
  'buds-a':/\b(earbuds?|earphones?|headphones?)\b/i,
  'buds-b':/\b(earbuds?|earphones?|headphones?)\b/i,
  'cable-b':/\b(cables?|cords?|charg(?:e|er|ers|ing)|usb[ -]?c)\b/i,
  'case-a':/\b(cases?|covers?)\b/i,
  adapter:/\b(adapters?|charg(?:e|er|ers|ing)|gan|usb[ -]?c)\b/i,
  balm:/\b(balms?|lotions?|moisturi[sz]ers?)\b/i,
  cable:/\b(cables?|cords?)\b/i,
};

const productType=(id:string)=>id.startsWith('buds-')?'earbuds':id;
const twoStores=/\b(?:two|2|multiple|different|both)[ -](?:stores?|merchants?)\b/i;
const browseRequest=/^(?:please )?(?:(?:show|list|browse|find|build|make|create|suggest) )?(?:me )?(?:a |the |some )?(?:(?:available|demo|test|sepolia|sample|cheap|small|affordable) )*(?:cart|order|products?|catalog|items?|shop)(?:[.!?]*$| (?:under|up to|with a budget of)\b)/i;

export function catalogReply(message:string,mode:Mode){
  const products=shoppingCatalog(mode);
  const fee=demoOrderFee(mode);
  const budget=shoppingBudget(message);
  const limit=budget??Infinity;
  const amount=(units:number)=>formatUSDC(units)+(mode==='sepolia'?' test USDC':' USDC');
  const label=mode==='sepolia'?'Sepolia test catalog':'demo catalog';
  const requested=products.filter(product=>productTerms[product.id]?.test(message));
  const acrossStores=twoStores.test(message);
  const browse=browseRequest.test(message);
  const empty=(answer:string)=>({answer,items:[]});

  if(!requested.length&&!acrossStores&&!browse){
    const names=[...new Set(products.map(product=>product.name))].join(', ');
    return empty(`I couldn't find a match in the ${label}. Available products include ${names}. Try “Find a two-store cart” to see a sample order.`);
  }

  const candidates=requested.length?requested:products;
  const affordable=candidates.filter(product=>product.amount+fee<=limit);
  if(!affordable.length)return empty(`No matching products in the ${label} fit your budget of ${amount(limit)}.`);

  let selected:Product[];
  if(acrossStores){
    const pairs=affordable.flatMap((first,index)=>affordable.slice(index+1)
      .filter(second=>first.merchant!==second.merchant&&first.amount+second.amount+fee<=limit)
      .map(second=>[first,second]));
    const pair=pairs.find(([first,second])=>productType(first.id)!==productType(second.id))??pairs[0];
    if(!pair)return empty(`I couldn't build a two-store cart from those matches in the ${label} within the request. Try “Find a two-store cart” to compare more products.`);
    selected=pair;
  }else{
    const bestByType=new Map<string,Product>();
    for(const product of [...affordable].sort((first,second)=>first.amount-second.amount)){
      const type=productType(product.id);
      if(!bestByType.has(type))bestByType.set(type,product);
    }
    selected=[...bestByType.values()];
    if(selected.reduce((sum,product)=>sum+product.amount,fee)>limit){
      const choices=affordable.map(product=>`${product.name} from ${product.merchant} at ${amount(product.amount)}`).join('; ');
      return empty(`These options fit individually: ${choices}. The combined cart exceeds your budget.`);
    }
  }

  const {items,total}=validatePlan(selected.map(product=>({id:product.id,quantity:1})),products,mode);
  const comparison=(acrossStores?selected:affordable).map(product=>`${product.name} from ${product.merchant} at ${amount(product.amount)}`).join('; ');
  return {items,answer:`I found ${comparison}. The proposed cart totals ${amount(total+fee)}${fee?' including the demo fee':''}.`};
}
