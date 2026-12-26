import {walletApi} from './chain';
import {discoverMetaMask,type InjectedProvider} from './injected-wallet';

let selected:InjectedProvider|undefined;

export function provider(){
  selected??=discoverMetaMask(window);
  return selected;
}

export function getApi(){
  const injected=provider();
  if(!injected)throw Error('MetaMask is unavailable. Install or unlock it, then try again.');
  return walletApi(injected);
}

export function connectMetaMask(){
  return getApi().connect();
}
