import {catalog} from './catalog.js';
import type {Snapshot} from './chain';

export const pilotProducts=catalog.filter(product=>['buds-a','cable-b'].includes(product.id));
export const pilotTotal=pilotProducts.reduce((total,product)=>total+BigInt(product.amount),0n);

export function pilotReadiness(snapshot:Snapshot,merchants:string[]){
  return {
    gas:snapshot.gasBalance>0n,
    deposit:snapshot.balance>=pilotTotal,
    policy:!/^0x0{40}$/i.test(snapshot.agent)&&snapshot.maxOrder>=pilotTotal&&snapshot.remaining>=pilotTotal,
    merchants:pilotProducts.map(product=>snapshot.permissions[merchants.indexOf(product.recipient)]===true),
    active:!snapshot.paused,
  };
}
