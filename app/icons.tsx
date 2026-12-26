import {Activity,ArrowLeft,Check,ChevronRight,Download,ExternalLink,House,Moon,QrCode,Send,Settings,ShieldCheck,ShoppingBag,Sparkles,Sun,TrendingUp,TriangleAlert,Wallet,X} from 'lucide-react';
const icons={home:House,dot:Sparkles,invest:TrendingUp,activity:Activity,key:ShieldCheck,moon:Moon,sun:Sun,wallet:Wallet,deposit:Download,send:Send,qr:QrCode,settings:Settings,bag:ShoppingBag,check:Check,chevron:ChevronRight,back:ArrowLeft,close:X,alert:TriangleAlert,link:ExternalLink};
export function Icon({name,size=19}:{name:string;size?:number}){
  const Shape=icons[name as keyof typeof icons]??Activity;
  return <Shape size={size} strokeWidth={1.65} aria-hidden="true"/>;
}
