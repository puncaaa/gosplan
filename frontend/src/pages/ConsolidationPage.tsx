import React, { useState, useEffect } from 'react';
import { Layers, Loader2, ArrowRight, CheckSquare, AlertCircle, TrendingUp } from 'lucide-react';
import api from '../services/api';

interface Item {
  id: number;
  name: string;
  tru_code: string;
  total_amount: number;
  project_title: string;
  company: string;
}

interface Cluster {
  id: string;
  representative_name: string;
  items: Item[];
}

interface ConsolidationResponse {
  clusters: Cluster[];
  total_items: number;
}

const ConsolidationPage: React.FC = () => {
  const [data, setData] = useState<ConsolidationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedClusters, setExpandedClusters] = useState<Set<string>>(new Set());
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set());
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await api.get('/projects/api/consolidation/analyze/');
      setData(response.data);
      const allIds = response.data.clusters.map((c: any) => c.id);
      setExpandedClusters(new Set(allIds));
    } catch (err) {
      console.error(err);
      setError('Ошибка при загрузке данных консолидации.');
    } finally {
      setLoading(false);
    }
  };

  const toggleCluster = (id: string) => {
    const newExpanded = new Set(expandedClusters);
    if (newExpanded.has(id)) newExpanded.delete(id);
    else newExpanded.add(id);
    setExpandedClusters(newExpanded);
  };

  const toggleItem = (id: number) => {
    const newSelected = new Set(selectedItems);
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
    setSelectedItems(newSelected);
  };

  const toggleClusterItems = (cluster: Cluster) => {
    const clusterItemIds = cluster.items.map(i => i.id);
    const allSelected = clusterItemIds.every(id => selectedItems.has(id));
    const newSelected = new Set(selectedItems);
    
    if (allSelected) clusterItemIds.forEach(id => newSelected.delete(id));
    else clusterItemIds.forEach(id => newSelected.add(id));
    setSelectedItems(newSelected);
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('kk-KZ', { style: 'currency', currency: 'KZT', maximumFractionDigits: 0 }).format(val);
  };

  const initiateJointProcurement = async () => {
    if (selectedItems.size === 0) return;
    setActionLoading(true);
    try {
      await new Promise(r => setTimeout(r, 1000));
      alert(`Совместная закупка инициирована для ${selectedItems.size} позиций.`);
      setSelectedItems(new Set());
    } catch (e) {
      alert('Ошибка');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-gray-400">
        <Loader2 className="w-12 h-12 animate-spin mb-4 text-blue-500" />
        <p className="text-xl font-light tracking-wider">Анализ закупок и поиск дубликатов...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-4 rounded-xl flex items-center">
          <AlertCircle className="w-6 h-6 mr-3" />
          {error}
        </div>
      </div>
    );
  }

  const clusters = data?.clusters || [];
  const hasClusters = clusters.length > 0;
  const estimatedSavings = selectedItems.size * 500000;

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 mb-2 flex items-center">
            <Layers className="w-10 h-10 mr-4 text-blue-400" />
            Консолидация закупок
          </h1>
          <p className="text-gray-400 text-lg">
            Умный поиск дублирующихся ТРУ для объединения в совместные закупки.
          </p>
        </div>
        
        {selectedItems.size > 0 && (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center gap-6 animate-in fade-in slide-in-from-bottom-4 shadow-xl backdrop-blur-md">
            <div>
              <div className="text-sm text-gray-400 mb-1">Выбрано позиций</div>
              <div className="text-2xl font-bold text-white">{selectedItems.size}</div>
            </div>
            <div>
              <div className="text-sm text-gray-400 mb-1 flex items-center gap-1"><TrendingUp className="w-4 h-4"/> Оценка экономии</div>
              <div className="text-2xl font-bold text-green-400">~{formatCurrency(estimatedSavings)}</div>
            </div>
            <button
              onClick={initiateJointProcurement}
              disabled={actionLoading}
              className="ml-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-6 py-3 rounded-xl font-medium transition-all shadow-lg shadow-blue-500/25 flex items-center gap-2 disabled:opacity-50"
            >
              {actionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckSquare className="w-5 h-5" />}
              Инициировать закупку
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      {hasClusters ? (
        <div className="space-y-6 mt-8">
          {clusters.map((cluster) => {
            const isExpanded = expandedClusters.has(cluster.id);
            const count = cluster.items.length;
            
            let badgeColor = 'bg-gray-500/20 text-gray-400 border-gray-500/30';
            if (count >= 5) badgeColor = 'bg-red-500/20 text-red-400 border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.2)]';
            else if (count >= 3) badgeColor = 'bg-orange-500/20 text-orange-400 border-orange-500/30';
            else if (count >= 2) badgeColor = 'bg-green-500/20 text-green-400 border-green-500/30';

            const allSelected = cluster.items.every(i => selectedItems.has(i.id));
            const someSelected = cluster.items.some(i => selectedItems.has(i.id)) && !allSelected;

            return (
              <div key={cluster.id} className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden transition-all duration-300 hover:border-white/20">
                <div 
                  className="px-6 py-4 flex items-center justify-between cursor-pointer bg-white/[0.02] hover:bg-white/[0.04] transition-colors"
                  onClick={() => toggleCluster(cluster.id)}
                >
                  <div className="flex items-center gap-4">
                    <div onClick={(e) => { e.stopPropagation(); toggleClusterItems(cluster); }} className="p-1">
                      <div className={`w-6 h-6 rounded flex items-center justify-center border transition-colors ${allSelected ? 'bg-blue-500 border-blue-500' : someSelected ? 'bg-blue-500/50 border-blue-500' : 'border-gray-500 hover:border-blue-400'}`}>
                        {(allSelected || someSelected) && <CheckSquare className="w-4 h-4 text-white" />}
                      </div>
                    </div>
                    <h3 className="text-xl font-semibold text-white tracking-wide flex items-center gap-3">
                      {cluster.representative_name}
                      <span className={`text-xs px-3 py-1 rounded-full border font-bold ${badgeColor}`}>
                        {count} совпадений
                      </span>
                    </h3>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-gray-400 text-sm font-medium">
                      Общая сумма: <span className="text-gray-200">{formatCurrency(cluster.items.reduce((sum, item) => sum + item.total_amount, 0))}</span>
                    </div>
                    <ArrowRight className={`w-5 h-5 text-gray-400 transition-transform duration-300 ${isExpanded ? 'rotate-90' : ''}`} />
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-white/10 bg-black/20 p-4">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm text-gray-300">
                        <thead className="text-xs uppercase text-gray-500 bg-white/5">
                          <tr>
                            <th className="px-4 py-3 rounded-l-lg w-12"></th>
                            <th className="px-4 py-3">Наименование</th>
                            <th className="px-4 py-3">Код ТРУ</th>
                            <th className="px-4 py-3">Проект</th>
                            <th className="px-4 py-3">Компания</th>
                            <th className="px-4 py-3 text-right rounded-r-lg">Сумма</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cluster.items.map(item => (
                            <tr key={item.id} className="border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors group">
                              <td className="px-4 py-3">
                                <div onClick={(e) => { e.stopPropagation(); toggleItem(item.id); }} className={`w-5 h-5 rounded flex items-center justify-center border cursor-pointer transition-colors ${selectedItems.has(item.id) ? 'bg-blue-500 border-blue-500' : 'border-gray-500 group-hover:border-blue-400'}`}>
                                  {selectedItems.has(item.id) && <CheckSquare className="w-3 h-3 text-white" />}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-medium text-gray-200">{item.name}</td>
                              <td className="px-4 py-3"><span className="font-mono text-xs bg-black/40 px-2 py-1 rounded text-gray-400">{item.tru_code}</span></td>
                              <td className="px-4 py-3 text-blue-300">{item.project_title}</td>
                              <td className="px-4 py-3">
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/10 text-gray-300 border border-white/10">
                                  {item.company}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-gray-300">{formatCurrency(item.total_amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white/5 border border-white/10 rounded-3xl p-16 flex flex-col items-center justify-center text-center">
          <div className="w-24 h-24 bg-green-500/10 rounded-full flex items-center justify-center mb-6 border border-green-500/20">
            <CheckSquare className="w-12 h-12 text-green-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Дубликаты не найдены</h2>
          <p className="text-gray-400 max-w-md">Все закупки в портфеле уникальны. Необходимости в консолидации на данный момент нет.</p>
        </div>
      )}
    </div>
  );
};

export default ConsolidationPage;
