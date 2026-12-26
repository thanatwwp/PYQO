import { Apple, Bitcoin, Cable, CandlestickChart, CircleDollarSign, CircuitBoard, Cpu, Diamond, Dog, Droplet, Gem, Hexagon, Infinity as InfinityMark, Landmark, Layers, Orbit, Package, PanelsTopLeft, Search, Waves, Zap, type LucideIcon } from 'lucide-react';

const marks: Record<string, [LucideIcon, string]> = {
  NVDA: [Cpu, 'green'], AAPL: [Apple, 'slate'], MSFT: [PanelsTopLeft, 'blue'],
  AMZN: [Package, 'amber'], GOOGL: [Search, 'blue'], TSLA: [Zap, 'rose'],
  META: [InfinityMark, 'blue'], AMD: [CircuitBoard, 'rose'],
  GOLD: [Layers, 'amber'], SILVER: [Gem, 'slate'], WTI: [Droplet, 'slate'], COPPER: [Cable, 'amber'],
  BTC: [Bitcoin, 'amber'], ETH: [Diamond, 'violet'], SOL: [Layers, 'green'],
  BNB: [Hexagon, 'amber'], XRP: [Waves, 'slate'], ADA: [Orbit, 'blue'], DOGE: [Dog, 'amber'],
  USDC: [CircleDollarSign, 'blue'], OUSG: [Landmark, 'green'],
};

export function AssetIcon({symbol}: {symbol: string}) {
  const [Shape, tone] = marks[symbol] ?? [CandlestickChart, 'violet'];
  return <span aria-hidden="true" data-asset={symbol} className={'assetMark asset-' + tone}>
    <Shape size={17} strokeWidth={1.9} />
  </span>;
}
