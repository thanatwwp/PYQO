export const CONTRACT='0xe965c5c766f18b17fcba54b31d986d8ba1b92112';
export const USDC='0x1c7d4b196cb0c7b01d743fbc6116a902379c7238';
export const DEMO_OWNER='0x4b58ea4b6f520a2385de87b5c1a978f81aac926c';
export const DEMO_AGENT='0x2442dc32c7c5dd37c40926c41cd880d04648d2d3';
export const A='0xafabe33db62b370aa21a329e0a1059f260771160';
export const B='0xb9a2c0ec156c1de47113a8a8bdec9c30a9b90ed0';
export const catalog=[
 {id:'buds-a',name:'Wireless earbuds',merchant:'North Store',recipient:A,amount:2000000,detail:'1-year demo warranty · 2-day demo delivery'},
 {id:'buds-b',name:'Wireless earbuds',merchant:'Peak Store',recipient:B,amount:2500000,detail:'2-year demo warranty · 1-day demo delivery'},
 {id:'cable-b',name:'USB-C charging cable',merchant:'Peak Store',recipient:B,amount:1000000,detail:'Braided cable · demo stock'},
 {id:'case-a',name:'Protective travel case',merchant:'North Store',recipient:A,amount:1000000,detail:'Compact case · demo stock'}
];
export const simulations=[{id:'index',name:'Index fund simulation',ticker:'IDX',recipient:A,detail:'Diversified placeholder instrument'},{id:'tech',name:'Technology portfolio simulation',ticker:'TECH',recipient:B,detail:'Illustrative portfolio, not a real security'}];
export const formatUSDC=(amount)=>{const v=BigInt(amount); const whole=v/1000000n, fraction=(v%1000000n).toString().padStart(6,'0').replace(/0+$/,'');return `${whole}${fraction?'.'+fraction:''}`};
export function parseUSDC(value){const s=String(value).trim();if(!/^\d+(\.\d{1,6})?$/.test(s))throw Error('Enter a positive USDC amount with up to 6 decimals.');const [w,f='']=s.split('.');const n=BigInt(w)*1000000n+BigInt(f.padEnd(6,'0'));if(n===0n)throw Error('Amount must be greater than zero.');return n;}
export const validAddress=a=>/^0x[0-9a-f]{40}$/i.test(a)&&!/^0x0{40}$/i.test(a);
