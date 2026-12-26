import {catalog} from './catalog.js';
import {makePlan} from './backend.js';
import {DEMO_CHECKOUT_FEE_CENTS,demoProducts} from './demo.ts';

const demoCatalog=demoProducts.map(product=>({...product,amount:product.cents*10000}));
export const shoppingCatalog=mode=>mode==='demo'?demoCatalog:catalog;
export const demoOrderFee=mode=>mode==='demo'?DEMO_CHECKOUT_FEE_CENTS*10000:0;
export function shoppingBudget(message){
  const budget=message.match(/\b(?:under|up to|budget(?: of)?|max(?:imum)?)\s*\$?\s*((?:\d{1,3}(?:,\d{3}){1,2}|\d{1,9})(?:\.\d{1,6})?)(?=\s|[.!?]|$)/i)?.[1];
  return budget===undefined?null:Math.round(Number(budget.replaceAll(',',''))*1e6);
}
export function validatePlan(items,products,mode){
  if(!Array.isArray(items)||items.length>products.length)throw Error('Invalid proposal');
  const used=new Set();
  const picks=items.map(item=>{
    if(!item||!products.some(product=>product.id===item.id)||used.has(item.id)||
      !Number.isInteger(item.quantity)||item.quantity<1||item.quantity>5)throw Error('Invalid product or quantity');
    used.add(item.id);
    return {id:item.id,quantity:item.quantity};
  });
  if(mode==='sepolia'){
    const plan=makePlan(picks);
    return {...plan,items:picks};
  }
  const total=picks.reduce((sum,item)=>sum+products.find(product=>product.id===item.id).amount*item.quantity,0);
  return {items:picks,total};
}
