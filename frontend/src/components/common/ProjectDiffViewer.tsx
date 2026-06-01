import React from 'react';
import { ArrowRight, Trash2, Plus } from 'lucide-react';

interface ProjectDiffViewerProps {
  versionA: { version_number: number; snapshot_data: any; created_at: string; created_by?: string };
  versionB: { version_number: number; snapshot_data: any; created_at: string; created_by?: string };
}

const ProjectDiffViewer: React.FC<ProjectDiffViewerProps> = ({ versionA, versionB }) => {
  const dataA = versionA.snapshot_data;
  const dataB = versionB.snapshot_data;

  const renderFieldDiff = (label: string, valA: any, valB: any) => {
    if (valA === valB) {
      return (
        <div className="flex flex-col mb-4">
          <span className="text-sm text-gray-500">{label}</span>
          <span className="text-gray-300">{valA || '-'}</span>
        </div>
      );
    }
    return (
      <div className="flex flex-col mb-4 bg-white/5 p-3 rounded-lg border border-white/10">
        <span className="text-sm text-gray-500 mb-1">{label} (Изменено)</span>
        <div className="flex items-center gap-3">
          <span className="text-red-400 bg-red-500/10 px-2 py-1 rounded line-through decoration-red-500/50">{valA || '-'}</span>
          <ArrowRight className="w-4 h-4 text-gray-400" />
          <span className="text-green-400 bg-green-500/10 px-2 py-1 rounded">{valB || '-'}</span>
        </div>
      </div>
    );
  };

  const getBudgetItemDiffs = () => {
    const budgetA = dataA.budget_items || [];
    const budgetB = dataB.budget_items || [];
    
    const itemsA = new Map(budgetA.map((i: any) => [i.tru_code, i]));
    const itemsB = new Map(budgetB.map((i: any) => [i.tru_code, i]));
    
    const allCodes = new Set([...itemsA.keys(), ...itemsB.keys()]);
    const result: any[] = [];
    
    allCodes.forEach(code => {
      const a: any = itemsA.get(code);
      const b: any = itemsB.get(code);
      
      if (!a && b) {
        result.push({ type: 'added', data: b });
      } else if (a && !b) {
        result.push({ type: 'deleted', data: a });
      } else if (a && b) {
        if (a.vendor_name !== b.vendor_name || a.total_amount !== b.total_amount) {
          result.push({ type: 'changed', dataA: a, dataB: b });
        } else {
          result.push({ type: 'unchanged', data: a });
        }
      }
    });
    
    return result;
  };

  const formatMoney = (val: number) => {
    return new Intl.NumberFormat('kk-KZ', { style: 'currency', currency: 'KZT', maximumFractionDigits: 0 }).format(val || 0);
  };

  const budgetDiffs = getBudgetItemDiffs();

  return (
    <div className="bg-[#0f172a] rounded-xl border border-slate-700/50 shadow-2xl p-6 text-slate-200">
      <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-700/50">
        <div>
          <h2 className="text-xl font-bold text-white mb-1">Сравнение версий</h2>
          <div className="text-sm text-slate-400">
            Версия {versionA.version_number} vs Версия {versionB.version_number}
          </div>
        </div>
        <div className="flex gap-4 text-sm text-slate-400">
          <div className="bg-slate-800/50 px-3 py-2 rounded-lg">
            <div className="font-medium text-slate-300">V{versionA.version_number}</div>
            <div className="text-xs">{new Date(versionA.created_at).toLocaleString('ru-RU')}</div>
          </div>
          <div className="flex items-center text-slate-500"><ArrowRight className="w-4 h-4"/></div>
          <div className="bg-slate-800/50 px-3 py-2 rounded-lg">
            <div className="font-medium text-slate-300">V{versionB.version_number}</div>
            <div className="text-xs">{new Date(versionB.created_at).toLocaleString('ru-RU')}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div>
          <h3 className="text-lg font-semibold text-slate-300 mb-4 pb-2 border-b border-slate-700">Основные данные</h3>
          {renderFieldDiff('Название', dataA.title, dataB.title)}
          {renderFieldDiff('Статус', dataA.status, dataB.status)}
          {renderFieldDiff('Общий бюджет', formatMoney(dataA.total_budget), formatMoney(dataB.total_budget))}
          {renderFieldDiff('Описание', dataA.description, dataB.description)}
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-slate-300 mb-4 pb-2 border-b border-slate-700">Изменения в бюджете</h3>
        <div className="overflow-x-auto rounded-lg border border-slate-700/50">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-800/50 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Статус</th>
                <th className="px-4 py-3 font-medium">Код ТРУ</th>
                <th className="px-4 py-3 font-medium">Поставщик</th>
                <th className="px-4 py-3 font-medium text-right">Сумма</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {budgetDiffs.map((diff, i) => {
                if (diff.type === 'unchanged') return null; // hide unchanged to save space
                
                if (diff.type === 'added') {
                  return (
                    <tr key={i} className="bg-emerald-500/10 hover:bg-emerald-500/20 transition-colors">
                      <td className="px-4 py-3 text-emerald-400 flex items-center gap-2"><Plus className="w-4 h-4"/> Добавлено</td>
                      <td className="px-4 py-3 text-slate-300 font-mono text-xs">{diff.data.tru_code}</td>
                      <td className="px-4 py-3 text-slate-300">{diff.data.vendor_name}</td>
                      <td className="px-4 py-3 text-emerald-400 font-medium text-right">{formatMoney(diff.data.total_amount)}</td>
                    </tr>
                  );
                }
                
                if (diff.type === 'deleted') {
                  return (
                    <tr key={i} className="bg-rose-500/10 hover:bg-rose-500/20 transition-colors">
                      <td className="px-4 py-3 text-rose-400 flex items-center gap-2"><Trash2 className="w-4 h-4"/> Удалено</td>
                      <td className="px-4 py-3 text-slate-400 font-mono text-xs line-through">{diff.data.tru_code}</td>
                      <td className="px-4 py-3 text-slate-400 line-through">{diff.data.vendor_name}</td>
                      <td className="px-4 py-3 text-rose-400 line-through text-right">{formatMoney(diff.data.total_amount)}</td>
                    </tr>
                  );
                }
                
                // Changed
                return (
                  <tr key={i} className="bg-amber-500/10 hover:bg-amber-500/20 transition-colors">
                    <td className="px-4 py-3 text-amber-400 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-amber-400"></div> Изменено</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-300">{diff.dataB.tru_code}</td>
                    <td className="px-4 py-3">
                      {diff.dataA.vendor_name !== diff.dataB.vendor_name ? (
                        <div className="flex flex-col">
                          <span className="text-rose-400/80 line-through text-xs">{diff.dataA.vendor_name}</span>
                          <span className="text-emerald-400">{diff.dataB.vendor_name}</span>
                        </div>
                      ) : (
                        <span className="text-slate-300">{diff.dataB.vendor_name}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {diff.dataA.total_amount !== diff.dataB.total_amount ? (
                        <div className="flex flex-col items-end">
                          <span className="text-rose-400/80 line-through text-xs">{formatMoney(diff.dataA.total_amount)}</span>
                          <span className="text-emerald-400 font-medium">{formatMoney(diff.dataB.total_amount)}</span>
                        </div>
                      ) : (
                        <span className="text-slate-300">{formatMoney(diff.dataB.total_amount)}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {budgetDiffs.filter(d => d.type !== 'unchanged').length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    Изменений в бюджете нет
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ProjectDiffViewer;
