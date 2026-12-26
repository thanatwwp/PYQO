import type {EIP1193EventMap,EIP1193Provider} from 'viem';

export type InjectedProvider = Pick<EIP1193Provider,'request'> &
  Partial<Pick<EIP1193Provider,'on'|'removeListener'>> & {isMetaMask?:boolean};

export function selectInjectedProvider(value:unknown):InjectedProvider|undefined{
  if(!value||typeof value!=='object')return;
  const root=value as {providers?:unknown;request?:unknown};
  const isProvider=(candidate:unknown):candidate is InjectedProvider=>
    !!candidate&&typeof candidate==='object'&&typeof (candidate as {request?:unknown}).request==='function';
  const providers=Array.isArray(root.providers)?root.providers.filter(isProvider):[];
  return providers.find(candidate=>candidate.isMetaMask)??(isProvider(root)?root:providers[0]);
}

export function subscribeWalletEvents(
  provider:InjectedProvider,
  accounts:EIP1193EventMap['accountsChanged'],
  network:EIP1193EventMap['chainChanged'],
):()=>void{
  const {on,removeListener}=provider;
  if(typeof on!=='function'||typeof removeListener!=='function')return ()=>{};
  function attach<K extends 'accountsChanged'|'chainChanged'>(event:K,handler:EIP1193EventMap[K]){
    try{provider.on?.(event,handler);}catch{return ()=>{};}
    return()=>{try{provider.removeListener?.(event,handler);}catch{}};
  }
  const removeAccounts=attach('accountsChanged',accounts);
  const removeNetwork=attach('chainChanged',network);
  return()=>{removeAccounts();removeNetwork();};
}
