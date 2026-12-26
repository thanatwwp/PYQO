import { createPublicClient, createWalletClient, custom, erc20Abi, getAddress, isAddress, parseAbi, type Address, type EIP1193Provider, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { CONTRACT, USDC } from './catalog.js';

// Signatures match PYQO.sol and the existing Sepolia prototype.
// The contract stores an order in approveOrder. It has no separate createOrder function.
export const abi = parseAbi([
  'function usdc() view returns (address)',
  'function balances(address) view returns (uint256)',
  'function keys(address) view returns (address agent, uint256 maxPerOrder, uint256 maxPerDay, uint256 revision, bool paused)',
  'function remainingDailyLimit(address) view returns (uint256)',
  'function allowedMerchants(address,address) view returns (bool)',
  'function orders(address,bytes32) view returns (bytes32 paymentHash,uint256 total,uint256 deadline,uint256 policyRevision,uint8 kind,uint8 status)',
  'function deposit(uint256 amount)',
  'function withdraw(uint256 amount)',
  'function configureKey(address agent,uint256 maxPerOrder,uint256 maxPerDay)',
  'function setMerchantAllowed(address merchant,bool allowed)',
  'function setPaused(bool paused)',
  'function revokeKey()',
  'function approveOrder(bytes32 orderId,uint8 kind,address[] recipients,uint256[] amounts,uint256 deadline)',
  'function executeOrder(address user,bytes32 orderId,address[] recipients,uint256[] amounts)',
  'function cancelOrder(bytes32 orderId)',
  'function payDirect(bytes32 orderId,uint8 kind,address[] recipients,uint256[] amounts)',
]);
const contract = {address:getAddress(CONTRACT),abi};
const token = {address:getAddress(USDC),abi:erc20Abi};
type Write =
  | { functionName:'deposit'|'withdraw'; args:readonly [bigint] }
  | { functionName:'configureKey'; args:readonly [Address,bigint,bigint] }
  | { functionName:'setMerchantAllowed'; args:readonly [Address,boolean] }
  | { functionName:'setPaused'; args:readonly [boolean] }
  | { functionName:'revokeKey'; args:readonly [] }
  | { functionName:'approveOrder'; args:readonly [Hex,number,readonly Address[],readonly bigint[],bigint] }
  | { functionName:'executeOrder'; args:readonly [Address,Hex,readonly Address[],readonly bigint[]] }
  | { functionName:'cancelOrder'; args:readonly [Hex] }
  | { functionName:'payDirect'; args:readonly [Hex,number,readonly Address[],readonly bigint[]] };
export function address(value:string):Address {
  if (!isAddress(value,{strict:false}) || /^0x0{40}$/i.test(value)) throw Error('Enter a valid nonzero wallet address.');
  return getAddress(value);
}
export function paymentAddress(value:string):Address {
  const input=value.trim();
  const request=/^ethereum:(0x[0-9a-f]{40})(?:@11155111)?$/i.exec(input);
  return address(request?.[1]??input);
}
export function randomOrder():Hex {
  return ('0x'+Array.from(crypto.getRandomValues(new Uint8Array(32)), n=>n.toString(16).padStart(2,'0')).join('')) as Hex;
}
export function walletApi(provider:Pick<EIP1193Provider,'request'>) {
  const transport=custom(provider,{retryCount:0});
  const wallet=createWalletClient({chain:sepolia,transport});
  const client=createPublicClient({chain:sepolia,transport});
  async function assertAccount(account:Address) {
    if(await wallet.getChainId()!==sepolia.id) throw Error('Switch MetaMask to Ethereum Sepolia.');
    if((await wallet.getAddresses())[0]!==account) throw Error('The wallet account changed. Review the action again.');
  }
  async function verifyDeployment() {
    if(await wallet.getChainId()!==sepolia.id) throw Error('Switch MetaMask to Ethereum Sepolia.');
    if(await client.readContract({...contract,functionName:'usdc'})!==token.address) throw Error('The deployment returned a different USDC address.');
  }
  async function confirm(hash:Hex,onHash:(hash:Hex)=>void) {
    onHash(hash);
    // Read a receipt from the selected chain only. A network switch leaves the hash pending.
    for(let attempt=0;attempt<60;attempt++) {
      if(await wallet.getChainId()!==sepolia.id) break;
      const receipt=await client.getTransactionReceipt({hash}).catch(error=>{
        if(error instanceof Error && error.name==='TransactionReceiptNotFoundError') return null;
        throw error;
      });
      if(receipt) {
        if(receipt.status!=='success') throw Error('Sepolia reverted the transaction. Check the receipt before retrying.');
        return receipt;
      }
      await new Promise(resolve=>setTimeout(resolve,2000));
    }
    throw Error('Confirmation is still pending. Check the transaction in the explorer before retrying.');
  }
  return {
    async connect(){
      const [account]=await wallet.requestAddresses();
      if(!account) throw Error('Select an account in MetaMask.');
      if(await wallet.getChainId()!==sepolia.id) await wallet.switchChain({id:sepolia.id});
      await verifyDeployment();
      await assertAccount(account);
      return account;
    },
    async snapshot(account:Address,merchants:Address[]){
      await verifyDeployment();
      const [balance,walletBalance,allowance,key,remaining,permissions,gasBalance]=await Promise.all([
        client.readContract({...contract,functionName:'balances',args:[account]}),
        client.readContract({...token,functionName:'balanceOf',args:[account]}),
        client.readContract({...token,functionName:'allowance',args:[account,contract.address]}),
        client.readContract({...contract,functionName:'keys',args:[account]}),
        client.readContract({...contract,functionName:'remainingDailyLimit',args:[account]}),
        Promise.all(merchants.map(merchant=>client.readContract({...contract,functionName:'allowedMerchants',args:[account,merchant]}))),
        client.getBalance({address:account}),
      ]);
      const [agent,maxOrder,maxDay,revision,paused]=key;
      return {balance,walletBalance,allowance,agent,maxOrder,maxDay,revision,paused,remaining,permissions,gasBalance};
    },
    async orderStatus(account:Address,id:Hex){
      await verifyDeployment();
      const block=await client.getBlock();
      const [, , deadline,revision, ,status]=await client.readContract({...contract,functionName:'orders',args:[account,id],blockNumber:block.number});
      return {expired:deadline<block.timestamp,revision,status};
    },
    async approvalDeadline(){
      return (await client.getBlock()).timestamp+3600n;
    },
    async approve(account:Address,amount:bigint,onHash:(hash:Hex)=>void){
      await verifyDeployment();
      await assertAccount(account);
      const {request}=await client.simulateContract({...token,account,functionName:'approve',args:[contract.address,amount]});
      await assertAccount(account);
      return confirm(await wallet.writeContract(request),onHash);
    },
    async write(account:Address,call:Write,onHash:(hash:Hex)=>void){
      await verifyDeployment();
      await assertAccount(account);
      const {request}=await client.simulateContract({...contract,account,...call});
      await assertAccount(account);
      return confirm(await wallet.writeContract(request),onHash);
    }
  };
}
export type WalletApi=ReturnType<typeof walletApi>;
export type Snapshot=Awaited<ReturnType<WalletApi['snapshot']>>;

