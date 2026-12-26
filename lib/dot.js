import {authorized} from './backend.js';
import {formatUSDC} from './catalog.js';
import {shoppingCatalog,shoppingBudget,demoOrderFee,validatePlan} from './shopping-plan.js';

const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=(error,status)=>reply({error},status);

function responseSchema(products){
  return {
    type:'object',additionalProperties:false,required:['answer','items'],
    properties:{
      answer:{type:'string'},
      items:{type:'array',items:{
        type:'object',additionalProperties:false,required:['id','quantity'],
        properties:{id:{type:'string',enum:products.map(product=>product.id)},quantity:{type:'integer',minimum:1,maximum:5}}
      }}
    }
  };
}



export async function dotHandler(request,env=process.env,fetcher=fetch){
  if(request.method!=='POST')return fail('POST required.',405);
  if(!authorized(request,env))return fail('Enter your PYQO app access token in Settings.',401);
  if(!env.OPENAI_API_KEY)return fail('Set OPENAI_API_KEY on the PYQO server to enable GPT Dot.',503);
  let input;
  try{
    const text=await request.text();
    if(text.length>16000)return fail('Dot request is too large.',413);
    input=JSON.parse(text);
  }catch{return fail('Invalid Dot request.',400);}
  const message=typeof input?.message==='string'?input.message.trim():'';
  if(!message||message.length>1200)return fail('Enter a request of up to 1,200 characters.',400);
  const catalogMode=input.catalogMode??'sepolia';
  if(catalogMode!=='demo'&&catalogMode!=='sepolia')return fail('Invalid catalog mode.',400);
  const products=shoppingCatalog(catalogMode);
  const history=Array.isArray(input.history)?input.history.slice(-6)
    .filter(item=>item&&(item.role==='user'||item.role==='assistant')&&typeof item.content==='string')
    .map(({role,content})=>({role,content:content.slice(0,1500)})):[];
  const budgetUnits=shoppingBudget(message);
  const catalogText=products.map(product=>`${product.id}: ${product.name}, ${product.merchant}, ${formatUSDC(product.amount)} USDC. ${product.detail}`).join('\n');
  const fee=demoOrderFee(catalogMode);
  const model=env.OPENAI_MODEL||'gpt-6.3-astra';
  const modelSettings=model==='gpt-6.3-astra'?{reasoning:{effort:'low'}}:{};
  try{
    const response=await fetcher('https://api.openai.com/v1/responses',{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.OPENAI_API_KEY},
      body:JSON.stringify({model,...modelSettings,store:false,
        instructions:`You are PYQO’s Dot shopping assistant for the ${catalogMode} catalog. Use only the listed products, which are simulated. Compare prices and delivery estimates as demo data. Respect the budget and request, including requests for distinct stores. The demo checkout fee is 0.02 USDC; Sepolia network gas is estimated separately by the wallet. If the user only asks a question, or there is no suitable cart, return an empty items array. You can prepare a draft for review. Never claim you checked out, moved funds, queried a wallet, contacted a merchant, or verified shipping. Do not ask for secrets.\n${catalogText}`,
        input:[...history,{role:'user',content:message}],
        text:{format:{type:'json_schema',name:'pyqo_shopping_plan',strict:true,schema:responseSchema(products)}},
        max_output_tokens:1600
      }),signal:AbortSignal.timeout(40000)
    });
    if(response.status===429)return fail('GPT is rate-limited or the project has reached its quota. Try again or check API usage.',503);
    if(!response.ok)return fail('GPT Dot could not connect. Check the server API key and model access.',502);
    const result=await response.json();
    if(result.status&&result.status!=='completed')return fail('GPT Dot did not complete this reply. Try a shorter request.',502);
    const parts=result.output?.filter(item=>item.type===undefined||item.type==='message').flatMap(item=>item.content??[])??[];
    if(parts.some(part=>part.type==='refusal'))return reply({answer:'Dot could not help with that request. Try a shopping or product comparison question.',catalogMode,plan:{items:[],total:0}});
    const output=JSON.parse(parts.filter(part=>part.type==='output_text').map(part=>part.text).join(''));
    if(typeof output.answer!=='string'||!output.answer.trim())throw Error('Missing reply');
    const plan=validatePlan(output.items,products,catalogMode);
    if(plan.items.length&&budgetUnits!==null&&plan.total+fee>budgetUnits){
      return reply({answer:'The proposed cart exceeded your budget. Try a narrower request or a different budget.',catalogMode,plan:{items:[],total:0}});
    }
    return reply({catalogMode,answer:output.answer.trim().slice(0,4000),plan:{items:plan.items,total:plan.total}});
  }catch{return fail('GPT Dot could not prepare a valid reply. Try again.',502);}
}

