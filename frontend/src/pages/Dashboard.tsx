import React, { useEffect, useState } from 'react';
import { 
  ClipboardList, Bell, Calendar, Bookmark, 
  ChevronRight, ChevronLeft, MoreVertical, Plus, Upload, 
  FileCheck, Download, ExternalLink, Settings, FileText, Loader2, Users
} from 'lucide-react';
import { projectService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [openTaskMenu, setOpenTaskMenu] = useState<string | null>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setOpenTaskMenu(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await projectService.getDashboardStats();
        setData(response.data);
      } catch (error) {
        console.error('Failed to fetch dashboard stats:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="h-96 flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Загрузка данных...</p>
      </div>
    );
  }

  const SUMMARY_CARDS = [
    { title: 'Мои задачи', value: data?.counts?.tasks_count ?? '0', sub: 'активных', icon: ClipboardList, color: 'bg-blue-50 text-blue-600', link: 'Перейти к задачам', action: () => navigate('/tasks') },
    { title: 'Уведомления', value: data?.counts?.notifications_count ?? '0', sub: 'новых', icon: Bell, color: 'bg-purple-50 text-purple-600', link: 'Перейти к уведомлениям', action: () => navigate('/notifications') },
    { title: 'Календарь', value: data?.counts?.calendar_count ?? '0', sub: 'событий сегодня', icon: Calendar, color: 'bg-emerald-50 text-emerald-600', link: 'Открыть календарь', action: () => navigate('/calendar') },
    { title: 'Избранное', value: data?.counts?.favorites_count ?? '0', sub: 'объектов', icon: Bookmark, color: 'bg-amber-50 text-amber-600', link: 'Перейти к избранному', action: () => navigate('/favorites') },
  ];

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      {/* Greeting */}
      <section>
        <h1 className="text-2xl font-bold text-enterprise-navy">Личный кабинет</h1>
        <p className="text-sm text-slate-500 mt-1">Добро пожаловать, <span className="font-bold text-enterprise-navy">{user?.name}</span>!</p>
      </section>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-6">
        {SUMMARY_CARDS.map((card, i) => (
          <div key={i} onClick={card.action} className="card p-6 group cursor-pointer hover:border-blue-300 hover:shadow-lg transition-all active:scale-[0.98]">
            <div className="flex items-center justify-between mb-4">
              <div className={`w-12 h-12 rounded-2xl ${card.color} flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform`}>
                <card.icon className="w-6 h-6" />
              </div>
              <div className="text-right">
                <p className="text-2xl font-black text-enterprise-navy leading-none">{card.value}</p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{card.sub}</p>
              </div>
            </div>
            <p className="text-[11px] font-black text-enterprise-navy uppercase tracking-widest mb-3">{card.title}</p>
            <button className="text-[9px] font-black text-blue-600 uppercase tracking-widest flex items-center gap-1 hover:gap-2 transition-all">
              {card.link} <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* My Tasks Table */}
        <div className="col-span-8 card">
          <div className="px-6 py-5 border-b border-enterprise-border flex items-center justify-between bg-slate-50/50">
            <h3 className="text-xs font-black text-enterprise-navy uppercase tracking-widest">Мои задачи</h3>
            <button className="text-[10px] font-black text-blue-600 uppercase flex items-center gap-1 hover:gap-2 transition-all" onClick={() => navigate('/tasks')}>
              Все задачи <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>Название задачи</th>
                  <th>Проект</th>
                  <th>Срок</th>
                  <th>Приоритет</th>
                  <th>Статус</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data?.tasks?.map((task: any) => (
                  <tr 
                    key={task.id} 
                    className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                    onClick={() => navigate(`/tasks?taskId=${task.id.replace('SYS-', '').replace('USR-', '')}&taskType=${task.id.startsWith('SYS') ? 'system' : 'personal'}`)}
                  >
                    <td className="font-bold text-enterprise-navy">{task.name}</td>
                    <td className="text-blue-600 font-black">{task.project}</td>
                    <td className="text-slate-500 font-medium">{task.date}</td>
                    <td>
                      <span className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest ${
                        task.priority === 'Высокий' ? 'bg-rose-50 text-rose-600' :
                        task.priority === 'Средний' ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
                      }`}>
                        {task.priority}
                      </span>
                    </td>
                    <td>
                      <span className="px-2 py-1 bg-blue-50 text-blue-600 rounded text-[9px] font-black uppercase tracking-widest">
                        {task.status}
                      </span>
                    </td>
                    <td className="relative">
                      <button 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          setOpenTaskMenu(openTaskMenu === task.id ? null : task.id); 
                        }} 
                        className="p-1 text-slate-300 hover:text-blue-600 transition-colors rounded hover:bg-blue-50"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      {openTaskMenu === task.id && (
                        <div className="absolute right-0 mt-1 w-36 bg-white rounded-xl shadow-xl border border-slate-100 z-10 overflow-hidden py-1">
                          <button 
                            onClick={(e) => { 
                              e.stopPropagation();
                              navigate(`/tasks?taskId=${task.id.replace('SYS-', '').replace('USR-', '')}&taskType=${task.id.startsWith('SYS') ? 'system' : 'personal'}`);
                            }} 
                            className="w-full text-left px-4 py-2 text-xs font-bold text-enterprise-navy hover:bg-slate-50 flex items-center gap-2"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> Открыть
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Notifications List */}
        <div className="col-span-4 card">
          <div className="px-6 py-5 border-b border-enterprise-border flex items-center justify-between bg-slate-50/50">
            <h3 className="text-xs font-black text-enterprise-navy uppercase tracking-widest">Уведомления</h3>
            <button className="text-[10px] font-black text-blue-600 uppercase flex items-center gap-1 hover:gap-2 transition-all" onClick={() => navigate('/notifications')}>
              Все уведомления <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="p-6 space-y-5">
            {data?.notifications?.length > 0 ? (
              data.notifications.map((n: any) => {
                let Icon = FileText;
                let color = 'text-blue-500 bg-blue-50';
                if (n.type === 'success') {
                  Icon = FileCheck;
                  color = 'text-emerald-500 bg-emerald-50';
                } else if (n.type === 'warning') {
                  Icon = Settings;
                  color = 'text-orange-500 bg-orange-50';
                } else if (n.type === 'comment') {
                  Icon = ClipboardList;
                  color = 'text-blue-500 bg-blue-50';
                }
                return (
                  <div key={n.id} className="flex gap-4">
                    <div className={`shrink-0 w-10 h-10 rounded-xl ${color} flex items-center justify-center`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-bold text-enterprise-navy leading-tight">{n.title}</p>
                      <p className="text-[9px] font-medium text-slate-400 mt-1">{n.time} ({n.project})</p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-8 text-slate-400 text-xs">Нет новых уведомлений</div>
            )}
            <button className="w-full py-2 text-[9px] font-black text-slate-400 uppercase tracking-widest hover:text-blue-600 transition-colors" onClick={() => navigate('/notifications')}>Показать все</button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Mini Calendar */}
        <div className="col-span-4 card">
          <div className="px-6 py-5 border-b border-enterprise-border flex items-center justify-between bg-slate-50/50">
            <h3 className="text-xs font-black text-enterprise-navy uppercase tracking-widest">Календарь</h3>
            <button className="text-[10px] font-black text-blue-600 uppercase" onClick={() => navigate('/calendar')}>Все события</button>
          </div>
          <div className="p-6">
             <div className="flex items-center justify-between mb-6">
                <span className="text-sm font-black text-enterprise-navy">Май 2024</span>
                <div className="flex gap-2">
                   <button className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                   <button className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"><ChevronRight className="w-4 h-4" /></button>
                </div>
             </div>
             <div className="grid grid-cols-7 gap-2 text-center mb-4">
                {['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'].map(d => (
                  <div key={d} className="text-[10px] font-black text-slate-400 uppercase">{d}</div>
                ))}
             </div>
             <div className="grid grid-cols-7 gap-2">
                {Array.from({length: 31}, (_, i) => {
                  const day = i + 1;
                  const hasEvent = data?.calendar_days?.includes(day);
                  return (
                    <div key={i} className={`aspect-square flex items-center justify-center rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                      hasEvent 
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 scale-110' 
                        : 'hover:bg-blue-50 hover:text-blue-600 text-enterprise-navy'
                    }`} onClick={() => navigate('/calendar')}>
                      {day}
                    </div>
                  );
                })}
             </div>
          </div>
        </div>

        {/* Favorites */}
        <div className="col-span-4 card">
          <div className="px-6 py-5 border-b border-enterprise-border flex items-center justify-between bg-slate-50/50">
            <h3 className="text-xs font-black text-enterprise-navy uppercase tracking-widest">Избранное</h3>
            <button className="text-[10px] font-black text-blue-600 uppercase" onClick={() => navigate('/favorites')}>Все избранное</button>
          </div>
          <div className="p-6 space-y-4">
            {data?.recent_favorites?.length > 0 ? (
              data.recent_favorites.map((f: any, i: number) => (
                <div key={i} className="flex items-center gap-3 group cursor-pointer p-2 -mx-2 rounded-xl hover:bg-slate-50 transition-all" onClick={() => navigate(`/projects/${f.id}`)}>
                  <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 shadow-sm">
                    <Bookmark className="w-4 h-4 fill-current" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-enterprise-navy truncate">{f.name}</p>
                    <p className="text-[9px] text-slate-400 truncate mt-0.5">{f.sub}</p>
                  </div>
                  <Bookmark className="w-3.5 h-3.5 text-amber-400 fill-current opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-slate-400 text-xs font-medium">Нет избранных проектов</div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="col-span-4 card">
          <div className="px-6 py-5 border-b border-enterprise-border flex items-center justify-between bg-slate-50/50">
            <h3 className="text-xs font-black text-enterprise-navy uppercase tracking-widest">Быстрые действия</h3>
          </div>
          <div className="p-6 grid grid-cols-2 gap-4">
             <button onClick={() => navigate('/projects/create')} className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-blue-50/50 hover:bg-blue-600 hover:text-white transition-all group border border-blue-100/50">
                <Plus className="w-6 h-6 text-blue-600 group-hover:text-white" />
                <span className="text-[10px] font-black uppercase tracking-widest text-enterprise-navy group-hover:text-white">Создать проект</span>
             </button>
             <button onClick={() => navigate('/registry?import=true')} className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-emerald-50/50 hover:bg-emerald-600 hover:text-white transition-all group border border-emerald-100/50">
                <Upload className="w-6 h-6 text-emerald-600 group-hover:text-white" />
                <span className="text-[10px] font-black uppercase tracking-widest text-enterprise-navy group-hover:text-white">Импорт</span>
             </button>
             <button onClick={() => navigate('/tasks')} className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-purple-50/50 hover:bg-purple-600 hover:text-white transition-all group border border-purple-100/50">
                <ClipboardList className="w-6 h-6 text-purple-600 group-hover:text-white" />
                <span className="text-[10px] font-black uppercase tracking-widest text-enterprise-navy group-hover:text-white">Создать задачу</span>
             </button>
             <button onClick={() => navigate('/registry?tab=IN_REVIEW')} className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-amber-50/50 hover:bg-amber-600 hover:text-white transition-all group border border-amber-100/50 text-center">
                <Users className="w-6 h-6 text-amber-600 group-hover:text-white" />
                <span className="text-[10px] font-black uppercase tracking-widest text-enterprise-navy group-hover:text-white leading-tight">Запрос на согласование</span>
             </button>
             <button onClick={() => navigate('/portfolio')} className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-slate-50/50 hover:bg-slate-600 hover:text-white transition-all group border border-slate-100/50">
                <FileText className="w-6 h-6 text-slate-600 group-hover:text-white" />
                <span className="text-[10px] font-black uppercase tracking-widest text-enterprise-navy group-hover:text-white">Новый отчёт</span>
             </button>
             <button onClick={() => navigate('/calendar')} className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-indigo-50/50 hover:bg-indigo-600 hover:text-white transition-all group border border-indigo-100/50">
                <Calendar className="w-6 h-6 text-indigo-600 group-hover:text-white" />
                <span className="text-[10px] font-black uppercase tracking-widest text-enterprise-navy group-hover:text-white">Календарь</span>
             </button>
          </div>
        </div>
      </div>

      {/* Recent Documents Table */}
      <section className="card">
        <div className="px-6 py-5 border-b border-enterprise-border flex items-center justify-between bg-slate-50/50">
          <h3 className="text-xs font-black text-enterprise-navy uppercase tracking-widest">Последние документы</h3>
          <button 
            className="text-[10px] font-black text-blue-600 uppercase flex items-center gap-1 hover:gap-2 transition-all"
            onClick={() => navigate('/registry')}
          >
            Реестр проектов <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>Название</th>
                <th>Тип</th>
                <th>Проект / Объект</th>
                <th>Изменено</th>
                <th>Автор</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data?.recent_docs?.map((doc: any, i: number) => (
                <tr 
                  key={i} 
                  className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                  onClick={() => doc.project_id && navigate(`/projects/${doc.project_id}`)}
                >
                  <td className="font-bold text-enterprise-navy">
                    <div className="flex items-center gap-3">
                       <FileText className="w-4 h-4 text-blue-600" />
                       {doc.name}
                    </div>
                  </td>
                  <td>
                    <span className="px-2 py-1 bg-slate-100 rounded text-[9px] font-black uppercase tracking-widest text-slate-500">
                       {doc.type}
                    </span>
                  </td>
                  <td className="text-blue-600 font-black hover:underline">{doc.project}</td>
                  <td className="text-slate-500 font-medium">{doc.date}</td>
                  <td className="font-bold text-enterprise-navy">{doc.author}</td>
                  <td>
                    <div className="flex items-center gap-2">
                       {doc.url && (
                         <button 
                           className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                           onClick={(e) => {
                             e.stopPropagation();
                             window.open(doc.url, '_blank');
                           }}
                           title="Скачать документ"
                         >
                           <Download className="w-4 h-4" />
                         </button>
                       )}
                       <button className="p-1 text-slate-300 hover:text-blue-600" onClick={(e) => e.stopPropagation()}>
                         <MoreVertical className="w-4 h-4" />
                       </button>
                    </div>
                  </td>
                </tr>
              ))}
              {(!data?.recent_docs || data.recent_docs.length === 0) && (
                <tr>
                  <td colSpan={6} className="py-20 text-center">
                     <div className="flex flex-col items-center gap-3 opacity-20">
                        <FileText className="w-12 h-12" />
                        <p className="text-xs font-black uppercase tracking-widest">Документы отсутствуют</p>
                     </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
