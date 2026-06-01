import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  ShieldCheck, Search, Filter, Calendar, 
  ChevronRight, Loader2, CheckCircle2, Clock, 
  AlertCircle, Wallet, Folder, ArrowRight
} from 'lucide-react';
import { projectService } from '../services/api';

const MyApprovals: React.FC = () => {
  const [approvals, setApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'pending' | 'completed'>('pending');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchApprovals = async () => {
      try {
        const res = await projectService.myApprovals();
        setApprovals(res.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchApprovals();
  }, []);

  const filteredApprovals = approvals.filter(item => {
    const isPending = item.status === 'IN_PROGRESS';
    const tabMatch = activeTab === 'pending' ? isPending : !isPending;
    
    const searchLower = searchQuery.toLowerCase();
    const queryMatch = 
      item.project_title.toLowerCase().includes(searchLower) ||
      item.project_code.toLowerCase().includes(searchLower) ||
      item.step_name.toLowerCase().includes(searchLower);

    return tabMatch && queryMatch;
  });

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in">
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-blue-700 via-indigo-800 to-enterprise-navy rounded-3xl p-8 text-white shadow-2xl">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.1),transparent_50%)]" />
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full text-xs font-black uppercase tracking-widest text-blue-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              Контроль и комплаенс
            </div>
            <h1 className="text-3xl font-black tracking-tight uppercase">Мои согласования</h1>
            <p className="text-sm text-blue-100 max-w-xl font-medium">
              Управляйте процессами рассмотрения и согласования инвестиционных проектов Gosplan. Ниже представлены проекты, ожидающие вашего экспертного заключения.
            </p>
          </div>
          
          <div className="flex gap-4">
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-center min-w-[120px] border border-white/5">
              <p className="text-2xl font-black">{approvals.filter(a => a.status === 'IN_PROGRESS').length}</p>
              <p className="text-[9px] font-black uppercase text-blue-200 tracking-wider mt-1">Ожидают</p>
            </div>
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-center min-w-[120px] border border-white/5">
              <p className="text-2xl font-black">{approvals.filter(a => a.status === 'COMPLETED').length}</p>
              <p className="text-[9px] font-black uppercase text-blue-200 tracking-wider mt-1">Согласовано</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs and Search Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex bg-slate-50 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('pending')}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all duration-200 ${
              activeTab === 'pending' 
                ? 'bg-white text-blue-600 shadow-sm font-black' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Clock className="w-4 h-4" />
            Ожидают решения ({approvals.filter(a => a.status === 'IN_PROGRESS').length})
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all duration-200 ${
              activeTab === 'completed' 
                ? 'bg-white text-blue-600 shadow-sm font-black' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            История решений ({approvals.filter(a => a.status === 'COMPLETED').length})
          </button>
        </div>

        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Поиск по названию или коду..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Main Container */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-slate-50 shadow-sm space-y-4">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Загрузка данных...</p>
        </div>
      ) : filteredApprovals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-slate-50 shadow-sm text-center px-4 space-y-4">
          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-black text-enterprise-navy uppercase">Нет доступных согласований</h3>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              По вашему запросу ничего не найдено. Здесь появятся проекты, когда вас добавят в маршрут согласования.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredApprovals.map((item) => (
            <div 
              key={item.id}
              className="group bg-white border border-slate-100 rounded-3xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between relative overflow-hidden"
            >
              {/* Top Accent Bar */}
              <div className={`absolute top-0 left-0 right-0 h-1.5 ${
                item.status === 'IN_PROGRESS' ? 'bg-amber-400' : 'bg-emerald-500'
              }`} />

              <div className="space-y-4">
                {/* Meta details */}
                <div className="flex justify-between items-center">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-600 rounded-xl text-[9px] font-black uppercase tracking-wider">
                    {item.project_code}
                  </span>
                  
                  <span className={`px-2.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest ${
                    item.priority === 'HIGH' || item.priority === 'URGENT' 
                      ? 'bg-rose-50 text-rose-600' 
                      : 'bg-slate-50 text-slate-500'
                  }`}>
                    {item.priority === 'HIGH' ? 'Высокий' : item.priority === 'URGENT' ? 'Срочный' : 'Средний'}
                  </span>
                </div>

                {/* Project Title */}
                <div>
                  <h3 className="text-sm font-black text-enterprise-navy group-hover:text-blue-600 transition-colors line-clamp-2">
                    {item.project_title}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-widest flex items-center gap-1.5">
                    <Folder className="w-3 h-3 opacity-60" />
                    Бюджет: {item.total_budget.toLocaleString()} ₸
                  </p>
                </div>

                {/* Active Step Details */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                  <div className="flex justify-between items-center text-[9px] font-black uppercase text-slate-400 tracking-widest">
                    <span>Текущий этап</span>
                    <span>Шаг {item.step_order}</span>
                  </div>
                  <p className="text-xs font-bold text-enterprise-navy truncate">
                    {item.step_name}
                  </p>
                  
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                    <Calendar className="w-3.5 h-3.5 opacity-60" />
                    <span>Назначено: {item.assigned_at}</span>
                  </div>
                  
                  {item.status === 'COMPLETED' && (
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 border-t border-slate-200/60 pt-2 mt-2">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Согласовано: {item.completed_at}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-6 pt-4 border-t border-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className={`w-2.5 h-2.5 rounded-full ${
                    item.project_status === 'APPROVED' 
                      ? 'bg-emerald-500' 
                      : item.project_status === 'IN_REVIEW' 
                        ? 'bg-amber-400 animate-pulse' 
                        : 'bg-slate-400'
                  }`} />
                  <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">
                    {item.project_status === 'APPROVED' ? 'Утвержден' : item.project_status === 'IN_REVIEW' ? 'На согласовании' : 'Черновик'}
                  </span>
                </div>

                <Link
                  to={`/projects/${item.project_id}`}
                  className="inline-flex items-center gap-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md hover:shadow-lg active:scale-95"
                >
                  Паспорт
                  <ArrowRight className="w-3 h-3 ml-0.5 group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyApprovals;
