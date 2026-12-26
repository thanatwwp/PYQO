import {authorized} from './backend.js';
import {demoOrderFee,shoppingBudget,shoppingCatalog,validatePlan} from './shopping-plan.js';
import {paperProducts,parsePaperBuy} from './paper.ts';

export async function discoveryHandler(request,env=process.env,fetcher=fetch){
  if(!authorized(request,env))return Response.json({error:'Enter the demo access token.'},{status:401});
  if(!env.N8N_DISCOVERY_URL||!env.N8N_WEBHOOK_SECRET)return Response.json({error:'n8n discovery is unavailable.'},{status:503});
  try{
    const {query,catalogMode='sepolia'}=await request.json();
    if(typeof query!=='string'||!query.trim()||query.length>1200)return Response.json({error:'Enter a search under 1,200 characters.'},{status:400});
    if(!['demo','sepolia','paper'].includes(catalogMode))return Response.json({error:'Invalid catalog mode.'},{status:400});
    const order=catalogMode==='paper'?parsePaperBuy(query):null;
    if(catalogMode==='paper'&&!order?.quantity)return Response.json({error:'Enter an explicit paper buy for a supported instrument.'},{status:400});
    const url=new URL(env.N8N_DISCOVERY_URL);
    if(url.protocol!=='https:'||!url.pathname.includes('/webhook/'))throw Error('Invalid webhook configuration');
    // An executable paper command names exactly one instrument. Only that
    // instrument is eligible for this order, even when aliases are used.
    const catalog=order?paperProducts.filter(product=>product.id===order.instrument.id):shoppingCatalog(catalogMode);
    const products=catalog.map(({id,name,merchant,detail,amount})=>({id,name,merchant,detail:detail+' Display price: '+(amount/1e6)+' USDC.',amount,priceUSDC:amount/1e6}));
    const budget=shoppingBudget(query);
    const fee=demoOrderFee(catalogMode);
    const response=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json','x-pyqo-secret':env.N8N_WEBHOOK_SECRET},body:JSON.stringify({query,products,catalogMode,budget,fee}),signal:AbortSignal.timeout(30000),redirect:'error'});
    if(response.status===429)return Response.json({error:'The hosted model is rate limited. Try the order again shortly.'},{status:429});
    if(!response.ok)throw Error('Webhook failed');
    const result=await response.json();
    const plan=validatePlan(result.items,catalog,catalogMode);
    if(order&&(plan.items.length!==1||plan.items[0].id!==order.instrument.id||plan.items[0].quantity!==order.quantity))return Response.json({error:'Model selection differs from requested paper order.'},{status:422});
    const exceedsBudget=plan.items.length&&budget!==null&&plan.total+fee>budget;
    const answer=exceedsBudget?'The proposed cart exceeded your budget. Try a narrower request or a different budget.':typeof result.answer==='string'?result.answer.slice(0,2000):'Review the merchant comparison in the order preview.';
    const displayAnswer=answer.replace(/\b(\d[\d,]*(?:\.\d+)?)\s+((?:test )?USDC)\b/gi,(original,number,currency)=>{
      const units=Number(number.replaceAll(',',''));
      return catalog.some(product=>product.amount===units)?(units/1e6)+' '+currency:original;
    });
    return Response.json({answer:displayAnswer,catalogMode,plan:exceedsBudget?{items:[],total:0}:plan},{headers:{'Cache-Control':'no-store'}});
  }catch{
    return Response.json({error:'The n8n discovery workflow could not prepare a valid cart.'},{status:502});
  }
}
