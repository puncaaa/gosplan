import React, { useState } from 'react';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, Cell } from 'recharts';

interface HeatmapProps {
  data: Array<{
    subsidiary: string;
    department: string;
    latency_hours: number;
    friction_score: number; // 0 to 100
    category: 'CAPEX' | 'OPEX' | 'ALL';
  }>;
}

const Heatmap: React.FC<HeatmapProps> = ({ data }) => {
  const [filter, setFilter] = useState<'ALL' | 'CAPEX' | 'OPEX'>('ALL');

  // Color scale from blue (low friction) to red (high friction)
  const getColor = (friction: number) => {
    if (friction < 30) return '#3b82f6'; // Blue
    if (friction < 60) return '#fbbf24'; // Amber
    if (friction < 85) return '#ef4444'; // Red
    return '#7f1d1d'; // Dark Red (Critical)
  };

  const filteredData = data.filter(d => filter === 'ALL' || d.category === filter);

  const handleDeepDive = (point: any) => {
    // In production, this would route to /audit-history/?department=...
    alert(`Deep Dive into AuditHistory for ${point.subsidiary} - ${point.department} \nFriction Score: ${point.friction_score}`);
  };

  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">Organizational Friction Heatmap</h3>
        <div className="flex gap-2">
           <button onClick={() => setFilter('ALL')} className={`px-2 py-1 text-[10px] uppercase tracking-widest font-bold rounded border ${filter === 'ALL' ? 'bg-amber-500/20 border-amber-500 text-amber-500' : 'border-slate-700 text-slate-500'}`}>ALL</button>
           <button onClick={() => setFilter('CAPEX')} className={`px-2 py-1 text-[10px] uppercase tracking-widest font-bold rounded border ${filter === 'CAPEX' ? 'bg-amber-500/20 border-amber-500 text-amber-500' : 'border-slate-700 text-slate-500'}`}>CAPEX</button>
           <button onClick={() => setFilter('OPEX')} className={`px-2 py-1 text-[10px] uppercase tracking-widest font-bold rounded border ${filter === 'OPEX' ? 'bg-amber-500/20 border-amber-500 text-amber-500' : 'border-slate-700 text-slate-500'}`}>OPEX</button>
        </div>
      </div>
      
      <div className="flex-1 min-h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 80 }}>
            <XAxis type="category" dataKey="department" name="Department" stroke="#64748b" fontSize={10} tick={{ fill: '#64748b' }} />
            <YAxis type="category" dataKey="subsidiary" name="Subsidiary" stroke="#64748b" fontSize={10} tick={{ fill: '#64748b' }} />
            <ZAxis type="number" dataKey="friction_score" range={[100, 800]} name="Friction Score" />
            <Tooltip 
              cursor={{ strokeDasharray: '3 3' }}
              contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', color: '#fff' }}
              formatter={(value, name) => [value, name === 'friction_score' ? 'Friction Index' : name]}
            />
            <Scatter data={filteredData} shape="square" onClick={handleDeepDive} style={{ cursor: 'pointer' }}>
              {filteredData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={getColor(entry.friction_score)} opacity={0.8} />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default Heatmap;

