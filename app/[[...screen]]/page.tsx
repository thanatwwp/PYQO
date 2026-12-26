import {notFound} from 'next/navigation';
import {Dashboard} from '../dashboard';
import {screens, type Screen} from '../../lib/routes';
export default async function Page({params}: {params:Promise<{screen?:string[]}>}) {
  const {screen=[]}=await params;
  const active=screen[0]??'home';
  if(screen.length>1||!screens.includes(active as Screen)) notFound();
  return <Dashboard screen={active as Screen}/>;
}
