
import React from 'react';
import { formatMinutesToHHMM } from '../utils/timeUtils';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface SummaryCardProps {
  totalMinutes: number;
  count: number;
}

const SummaryCard: React.FC<SummaryCardProps> = ({ totalMinutes, count }) => {
  const data = [
    { name: 'Ore Servizio', value: totalMinutes },
    { name: 'Riposo/Altro', value: Math.max(0, 40 * 60 - totalMinutes) }
  ];
  const COLORS = ['#fbbf24', '#1e293b']; // Gold e Navy

  const decimalHours = (totalMinutes / 60).toFixed(2);

  return (
    <div className="bg-[#0f172a] rounded-2xl p-6 shadow-xl border border-slate-800 h-full text-white">
      <h3 className="text-slate-400 text-xs font-bold mb-4 uppercase tracking-[0.2em]">Rapporto Servizio Cumulativo</h3>
      
      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-6">
          <div>
            <div className="text-6xl font-black text-amber-400 leading-tight tracking-tighter">
              {formatMinutesToHHMM(totalMinutes)}
            </div>
            <p className="text-slate-400 text-xs mt-1 uppercase font-semibold tracking-wider">Totale Ore Operative</p>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/5 p-4 rounded-xl border border-white/10">
              <span className="block text-white font-black text-2xl">{count}</span>
              <span className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Montate</span>
            </div>
            <div className="bg-white/5 p-4 rounded-xl border border-white/10 relative group">
              <span className="block text-amber-400 font-black text-2xl">{decimalHours}</span>
              <span className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Decimale</span>
              <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block bg-slate-800 text-white text-[10px] p-2 rounded shadow-2xl w-48 z-20 border border-slate-700">
                Valore per computo indennità e busta paga (Minuti/60).
              </div>
            </div>
          </div>
        </div>

        <div className="w-44 h-44 shrink-0 bg-white/5 rounded-full p-2 border border-white/5">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                innerRadius={55}
                outerRadius={75}
                paddingAngle={8}
                dataKey="value"
                stroke="none"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ backgroundColor: '#1e293b', borderRadius: '12px', border: '1px solid #334155', color: '#fff' }}
                itemStyle={{ color: '#fbbf24' }}
                formatter={(value: number) => formatMinutesToHHMM(value)}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default SummaryCard;
