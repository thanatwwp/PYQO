import {Area,AreaChart,CartesianGrid,ResponsiveContainer} from 'recharts';
export const periods={'1D':[15,17,16,19,18,22,21,24],'7D':[11,14,13,18,18,23,22,27],'1M':[11,13,12,17,17,23,22,29,30,34],'1Y':[4,7,6,12,11,18,17,25,23,36]};
export function Chart({period}:{period:keyof typeof periods}){
  return <div className="chart" role="img" aria-label={period+' simulated portfolio performance'}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <AreaChart data={periods[period].map(value=>({value}))} margin={{top:8,right:4,bottom:6,left:4}} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 5"/>
        <Area dataKey="value" stroke="var(--primary)" strokeWidth={2.5} fill="var(--accent)" fillOpacity={0.55} isAnimationActive={false}/>
      </AreaChart>
    </ResponsiveContainer>
  </div>;
}
