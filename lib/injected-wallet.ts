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

// MetaMask announces its provider even when another extension owns window.ethereum.
export function discoverMetaMask(host:EventTarget & {ethereum?:unknown}):InjectedProvider|undefined{
  let announced:InjectedProvider|undefined;
  const announce=(event:Event)=>{
    const detail=(event as CustomEvent).detail;
    if(detail?.info?.rdns==='io.metamask'&&typeof detail.provider?.request==='function')announced=detail.provider;
  };
  host.addEventListener('eip6963:announceProvider',announce);
  try{host.dispatchEvent(new Event('eip6963:requestProvider'));}
  finally{host.removeEventListener('eip6963:announceProvider',announce);}
  if(announced)return announced;
  const legacy=selectInjectedProvider(host.ethereum);
  return legacy?.isMetaMask?legacy:undefined;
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
