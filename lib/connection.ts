import {createConfig,http,injected} from '@wagmi/core';
import {sepolia} from 'viem/chains';
import {walletApi} from './chain';

const config=createConfig({
  chains:[sepolia],
  connectors:[injected({target:'metaMask',shimDisconnect:false})],
  transports:{[sepolia.id]:http()},
  storage:null,
  ssr:true
});

export async function connectMetaMask(){
  const connector=config.connectors[0];
  const provider=await connector.getProvider();
  if(!provider)throw Error('MetaMask is unavailable. Install or unlock it, then try again.');
  return walletApi(provider).connect();
}
