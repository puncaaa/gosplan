import React, { useState, useEffect } from 'react';
import { Bookmark, Search, MoreHorizontal, ChevronRight, Star, ArrowRight, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { projectService } from '../services/api';
import { useNavigate } from 'react-router-dom';

const FavoritesPage: React.FC = () => {
  const [favorites, setFavorites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    projectService.list().then(res => {
      const data = res.data;
      if (Array.isArray(data)) {
        setFavorites(data.filter((p: any) => p.priority === 'HIGH'));
      }
      setLoading(false);
    }).catch(err => {
      console.error('Failed to load favorites:', err);
      setLoading(false);
    });
  }, []);

  const filteredFavorites = favorites.filter(p => 
    p.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.unique_code?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <section className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-widest">Избранные проекты</h1>
          <p className="text-sm text-slate-500 mt-1 font-medium">Проекты, за которыми вы следите в приоритетном порядке</p>
        </div>
      </section>

      <div className="relative group">
        <Search className="w-5 h-5 absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-all" />
        <input 
          type="text" 
          placeholder="Поиск по избранным проектам..." 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-14 pr-6 py-5 bg-white border border-slate-100 rounded-3xl text-sm font-bold shadow-sm focus:outline-none focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all"
        />
      </div>

      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-4">
             <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Загрузка...</p>
          </div>
        ) : (
          <>
            {filteredFavorites.map((project) => (
              <div key={project.id} onClick={() => navigate(`/projects/${project.id}`)} className="group card p-6 border-slate-100 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-900/5 transition-all cursor-pointer relative overflow-hidden">
                <div className="absolute right-0 top-0 w-24 h-24 bg-blue-50/30 rounded-full -mr-12 -mt-12 transition-all group-hover:scale-150" />
                
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 shadow-inner group-hover:bg-blue-600 group-hover:text-white transition-all duration-500">
                      <Star className={cn("w-8 h-8", "fill-current")} />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">{project.unique_code}</span>
                        <div className="w-1 h-1 bg-slate-200 rounded-full" />
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">АО Самрук-Казына</span>
                      </div>
                      <h3 className="text-xl font-black text-enterprise-navy group-hover:text-blue-600 transition-colors">{project.title}</h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-12">
                    <div className="text-right">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Бюджет</p>
                      <p className="text-lg font-black text-enterprise-navy">{Number(project.total_budget || 0).toLocaleString('ru-RU')} <span className="text-xs">₸</span></p>
                    </div>
                    <div className="text-right w-32">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Статус</p>
                      <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                        project.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-blue-50 text-blue-600 border-blue-100'
                      }`}>
                        {project.status === 'APPROVED' ? 'Утвержден' : 'На согласовании'}
                      </span>
                    </div>
                    <button className="p-3 bg-slate-50 rounded-2xl text-slate-300 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm">
                       <ChevronRight className="w-6 h-6" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            
            {filteredFavorites.length === 0 && (
              <div className="py-20 flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-slate-100 rounded-3xl flex items-center justify-center text-slate-300 mb-6">
                   <Bookmark className="w-10 h-10" />
                </div>
                <h3 className="text-lg font-black text-enterprise-navy uppercase tracking-tight">Список пуст</h3>
                <p className="text-xs text-slate-400 font-bold mt-2 uppercase tracking-widest">Добавляйте проекты в избранное, <br/>чтобы они всегда были под рукой</p>
                <button onClick={() => navigate('/registry')} className="mt-8 px-8 py-3 bg-enterprise-navy text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 transition-all flex items-center gap-2">
                   Перейти в реестр <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default FavoritesPage;
