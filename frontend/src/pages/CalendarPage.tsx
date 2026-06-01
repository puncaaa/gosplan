import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, ChevronRight, 
  Clock, MapPin, Users,
  Plus, Filter, Search, X, Trash2, ArrowRight,
  Bookmark, Award, Flame, CalendarDays
} from 'lucide-react';
import { calendarService, projectService, workflowService } from '../services/api';
import { cn } from '../lib/utils';

const CalendarPage: React.FC = () => {
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modals state
  const [showModal, setShowModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  
  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  
  const [newEvent, setNewEvent] = useState({ 
    title: '', 
    date: '', 
    type: 'milestone',
    project_id: ''
  });

  const fetchEvents = useCallback(() => {
    setLoading(true);
    calendarService.getEvents().then(res => {
      setEvents(res.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchEvents();
    projectService.list().then(res => setProjects(res.data)).catch(console.error);
  }, [fetchEvents]);

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvent.title || !newEvent.date) return;
    
    try {
      await calendarService.createEvent(newEvent);
      setNewEvent({ title: '', date: '', type: 'milestone', project_id: '' });
      setShowModal(false);
      fetchEvents();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!window.confirm('Вы уверены, что хотите удалить это событие из календаря?')) return;
    
    // Extract database ID (prefix is event- or task-)
    const cleanId = eventId.split('-')[1];
    if (!cleanId) return;

    try {
      await workflowService.deleteTask(Number(cleanId), 'personal');
      setSelectedEvent(null);
      fetchEvents();
    } catch (err) {
      console.error(err);
      alert('Не удалось удалить событие');
    }
  };

  const daysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const firstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const monthNames = [
    "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
    "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
  ];

  // Memoized Filtered Events for searching/filtering
  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      const matchSearch = e.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (e.project || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchType = typeFilter === 'all' || e.type === typeFilter;
      const matchProject = projectFilter === 'all' || 
                           (projectFilter === 'personal' && !e.project_id) ||
                           (String(e.project_id) === String(projectFilter));
      
      return matchSearch && matchType && matchProject;
    });
  }, [events, searchQuery, typeFilter, projectFilter]);

  const renderDays = () => {
    const days = [];
    const totalDays = daysInMonth(currentDate);
    const startDay = firstDayOfMonth(currentDate);
    
    // Adjusted for Monday start (0=Sun, 1=Mon... in JS getDay())
    const adjustedStart = startDay === 0 ? 6 : startDay - 1;

    // Empty slots before first day
    for (let i = 0; i < adjustedStart; i++) {
      days.push(<div key={`empty-${i}`} className="h-32 border-b border-r border-slate-100 bg-slate-50/20" />);
    }

    // Days of the month
    for (let d = 1; d <= totalDays; d++) {
      const isToday = d === new Date().getDate() && 
                      currentDate.getMonth() === new Date().getMonth() && 
                      currentDate.getFullYear() === new Date().getFullYear();
      
      const dayEvents = filteredEvents.filter(e => {
        const eventDate = new Date(e.date);
        return eventDate.getDate() === d && 
               eventDate.getMonth() === currentDate.getMonth() && 
               eventDate.getFullYear() === currentDate.getFullYear();
      });

      days.push(
        <div 
          key={d} 
          onClick={() => {
            const monthStr = String(currentDate.getMonth() + 1).padStart(2, '0');
            const dayStr = String(d).padStart(2, '0');
            const fullDate = `${currentDate.getFullYear()}-${monthStr}-${dayStr}`;
            setNewEvent({ ...newEvent, date: fullDate });
            setShowModal(true);
          }}
          className={cn(
            "h-32 border-b border-r border-slate-100 p-2 transition-all hover:bg-slate-50/60 cursor-pointer relative group flex flex-col justify-between",
            isToday && "bg-blue-50/10"
          )}
        >
          <div className="flex justify-between items-center">
            <span className={cn(
              "text-[10px] font-black w-6 h-6 flex items-center justify-center rounded-lg transition-all",
              isToday ? "bg-blue-600 text-white shadow-md shadow-blue-200" : "text-slate-400 group-hover:text-enterprise-navy font-bold"
            )}>
              {d}
            </span>
            {dayEvents.length > 0 && (
              <span className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest bg-slate-100 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                {dayEvents.length} соб.
              </span>
            )}
          </div>
          
          <div className="flex-1 mt-2 space-y-1 overflow-y-auto max-h-[85px] no-scrollbar" onClick={(e) => e.stopPropagation()}>
            {dayEvents.map((event, i) => {
              const isMilestone = event.type === 'milestone';
              const isDeadline = event.type === 'deadline';
              
              return (
                <div 
                  key={i} 
                  onClick={() => setSelectedEvent(event)}
                  className={cn(
                    "px-2 py-1 rounded text-[8.5px] font-black truncate border shadow-xs cursor-pointer hover:scale-102 hover:shadow-xs transition-all flex items-center gap-1",
                    isMilestone ? "bg-emerald-50/80 text-emerald-800 border-emerald-100 hover:bg-emerald-100" : 
                    isDeadline ? "bg-rose-50/80 text-rose-800 border-rose-100 hover:bg-rose-100" :
                    "bg-amber-50/80 text-amber-800 border-amber-100 hover:bg-amber-100"
                  )}
                >
                  <span className="w-1 h-1 rounded-full shrink-0 bg-current" />
                  {event.title}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // Fill remaining grid spaces to make calendar grid neat
    const totalSlots = adjustedStart + totalDays;
    const remaining = totalSlots % 7 === 0 ? 0 : 7 - (totalSlots % 7);
    for (let i = 0; i < remaining; i++) {
      days.push(<div key={`empty-end-${i}`} className="h-32 border-b border-r border-slate-100 bg-slate-50/20" />);
    }

    return days;
  };

  const getUpcomingEvents = useMemo(() => {
    return [...events]
      .filter(e => new Date(e.date) >= new Date(new Date().setHours(0,0,0,0)))
      .sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 4);
  }, [events]);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-widest">Календарь событий</h1>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">График вех, дедлайнов и контрольных точек по портфелю</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => {
              setSearchQuery('');
              setTypeFilter('all');
              setProjectFilter('all');
            }} 
            className="btn-secondary px-4 py-2 flex items-center gap-2 hover:bg-slate-100"
          >
            Сбросить фильтры
          </button>
          <button 
            onClick={() => {
              const todayStr = new Date().toISOString().split('T')[0];
              setNewEvent({ title: '', date: todayStr, type: 'milestone', project_id: '' });
              setShowModal(true);
            }}
            className="btn-primary px-6 py-2 flex items-center gap-2 shadow-lg shadow-blue-900/10 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Добавить событие
          </button>
        </div>
      </div>

      {/* Enhanced Filters Bar */}
      <div className="card p-4 border-slate-100 bg-slate-50/50 flex flex-col md:flex-row items-center gap-4">
        <div className="relative w-full md:w-72 shrink-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Поиск событий..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-100 rounded-xl text-xs font-bold text-enterprise-navy placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full">
          {/* Type Filter */}
          <div className="flex items-center gap-1.5 bg-white border border-slate-100 rounded-xl p-1 shadow-xs">
            <button 
              onClick={() => setTypeFilter('all')} 
              className={cn("px-3 py-1.5 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all", 
                typeFilter === 'all' ? "bg-enterprise-navy text-white" : "text-slate-400 hover:text-enterprise-navy"
              )}
            >
              Все
            </button>
            <button 
              onClick={() => setTypeFilter('milestone')} 
              className={cn("px-3 py-1.5 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all", 
                typeFilter === 'milestone' ? "bg-emerald-600 text-white" : "text-emerald-600/80 hover:bg-emerald-50"
              )}
            >
              Вехи
            </button>
            <button 
              onClick={() => setTypeFilter('deadline')} 
              className={cn("px-3 py-1.5 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all", 
                typeFilter === 'deadline' ? "bg-rose-600 text-white" : "text-rose-600/80 hover:bg-rose-50"
              )}
            >
              Дедлайны
            </button>
            <button 
              onClick={() => setTypeFilter('meeting')} 
              className={cn("px-3 py-1.5 text-[9px] font-black uppercase tracking-widest rounded-lg transition-all", 
                typeFilter === 'meeting' ? "bg-amber-600 text-white" : "text-amber-600/80 hover:bg-amber-50"
              )}
            >
              Встречи
            </button>
          </div>

          {/* Project Filter */}
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-4 py-2 bg-white border border-slate-100 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500 focus:outline-hidden"
          >
            <option value="all">Все проекты</option>
            <option value="personal">Личные задачи</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.unique_code} - {p.title}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Calendar Body */}
      <div className="card overflow-hidden border-slate-100 shadow-md">
        {/* Calendar Navigation Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-black text-enterprise-navy uppercase tracking-tighter">
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>
            <div className="flex items-center bg-slate-50 rounded-xl p-1 border border-slate-100 shadow-xs">
              <button onClick={prevMonth} className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all text-slate-400 hover:text-enterprise-navy cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-blue-600 cursor-pointer">Сегодня</button>
              <button onClick={nextMonth} className="p-1.5 hover:bg-white hover:shadow-xs rounded-lg transition-all text-slate-400 hover:text-enterprise-navy cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="flex items-center gap-3">
             {loading && (
               <div className="flex items-center gap-2">
                 <span className="w-2 h-2 rounded-full bg-blue-600 animate-ping" />
                 <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Обновление...</span>
               </div>
             )}
          </div>
        </div>

        {/* Days Header */}
        <div className="grid grid-cols-7 bg-slate-50/50 border-b border-slate-100">
          {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(day => (
            <div key={day} className="py-3 text-center text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 bg-white">
          {renderDays()}
        </div>
      </div>

      {/* Legend & Upcoming Events Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
         {/* Upcoming Events list */}
         <div className="card p-6 border-slate-100 col-span-2 shadow-xs">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ближайшие события портфеля</h3>
              <span className="text-[8px] font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-2.5 py-1 rounded-full">График вех</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               {getUpcomingEvents.map((e) => {
                 const isMilestone = e.type === 'milestone';
                 const isDeadline = e.type === 'deadline';
                 
                 return (
                   <div 
                     key={e.id} 
                     onClick={() => setSelectedEvent(e)}
                     className="p-4 rounded-2xl border border-slate-50 bg-slate-50/20 hover:border-blue-100 hover:bg-white hover:shadow-md transition-all group cursor-pointer flex gap-4"
                   >
                      <div className={cn("w-12 h-12 rounded-xl shrink-0 flex items-center justify-center shadow-xs transition-all group-hover:scale-105", 
                        isMilestone ? "bg-emerald-50 text-emerald-600" : 
                        isDeadline ? "bg-rose-50 text-rose-600" : 
                        "bg-amber-50 text-amber-600"
                      )}>
                         {isMilestone ? <Award className="w-5 h-5" /> : 
                          isDeadline ? <Flame className="w-5 h-5" /> : 
                          <CalendarDays className="w-5 h-5" />}
                      </div>
                      <div className="overflow-hidden">
                         <p className="text-[10.5px] font-black text-enterprise-navy leading-tight uppercase group-hover:text-blue-600 transition-colors truncate">{e.title}</p>
                         <p className="text-[9px] text-slate-400 font-bold mt-1.5 uppercase tracking-wider">{e.date}</p>
                         <p className="text-[8px] text-blue-600 font-black mt-0.5 uppercase tracking-wider truncate">💼 {e.project}</p>
                      </div>
                   </div>
                 );
               })}
               {getUpcomingEvents.length === 0 && (
                 <div className="col-span-2 py-8 flex flex-col items-center justify-center gap-2">
                   <CalendarIcon className="w-8 h-8 text-slate-200" />
                   <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest text-center">Ближайших событий не запланировано</p>
                 </div>
               )}
            </div>
         </div>

         {/* Legend Map */}
         <div className="card p-6 border-slate-100 shadow-xs flex flex-col justify-between">
            <div>
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Цветовая разметка вех</h3>
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                  <div className="w-4 h-4 rounded-lg bg-emerald-500 shadow-md shadow-emerald-100" />
                  <div>
                    <p className="text-[10px] font-black text-enterprise-navy uppercase">Веха проекта (Milestone)</p>
                    <p className="text-[8.5px] text-slate-400 font-medium">Старты, ключевые завершения и точки утверждений</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                  <div className="w-4 h-4 rounded-lg bg-rose-500 shadow-md shadow-rose-100" />
                  <div>
                    <p className="text-[10px] font-black text-enterprise-navy uppercase">Крайний срок (Deadline)</p>
                    <p className="text-[8.5px] text-slate-400 font-medium">Сроки сдачи этапов, бюджетные лимиты, финишные вехи</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                  <div className="w-4 h-4 rounded-lg bg-amber-500 shadow-md shadow-amber-100" />
                  <div>
                    <p className="text-[10px] font-black text-enterprise-navy uppercase">Встреча / Задача (Meeting)</p>
                    <p className="text-[8.5px] text-slate-400 font-medium">Совещания, звонки, личные задачи и поручения сотрудников</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="pt-6 border-t border-slate-100 mt-6 flex items-center justify-between">
              <span className="text-[8.5px] font-black uppercase text-slate-400 tracking-wider">Всего в базе данных:</span>
              <span className="text-xs font-black text-enterprise-navy px-2 py-1 bg-slate-100 rounded-lg">{events.length} событий</span>
            </div>
         </div>
      </div>

      {/* Gorgeous Event Details Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 bg-enterprise-navy/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-3xl w-full max-w-md p-8 shadow-2xl animate-in zoom-in duration-200 relative overflow-hidden">
              <button 
                onClick={() => setSelectedEvent(null)}
                className="absolute right-6 top-6 text-slate-400 hover:text-enterprise-navy p-1 hover:bg-slate-50 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="flex items-center gap-2 mb-6">
                <span className={cn("text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full",
                  selectedEvent.type === 'milestone' ? "bg-emerald-50 text-emerald-700" :
                  selectedEvent.type === 'deadline' ? "bg-rose-50 text-rose-700" :
                  "bg-amber-50 text-amber-700"
                )}>
                  {selectedEvent.type === 'milestone' ? 'Веха' :
                   selectedEvent.type === 'deadline' ? 'Дедлайн' : 'Встреча / Задача'}
                </span>
                
                {selectedEvent.project_id ? (
                  <span className="text-[9px] font-black text-blue-600 bg-blue-50 px-3 py-1 rounded-full uppercase tracking-widest">
                    Проектное событие
                  </span>
                ) : (
                  <span className="text-[9px] font-black text-slate-500 bg-slate-100 px-3 py-1 rounded-full uppercase tracking-widest">
                    Личная задача
                  </span>
                )}
              </div>
              
              <h2 className="text-xl font-black text-enterprise-navy uppercase tracking-tight mb-4 leading-snug">
                {selectedEvent.title}
              </h2>
              
              <div className="space-y-4 mb-8">
                 <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl">
                    <Clock className="w-5 h-5 text-slate-400 shrink-0" />
                    <div>
                       <p className="text-[8.5px] font-black text-slate-400 uppercase tracking-widest">Дата и время выполнения</p>
                       <p className="text-xs font-bold text-enterprise-navy mt-0.5">{selectedEvent.date}</p>
                    </div>
                 </div>
                 
                 <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl">
                    <Bookmark className="w-5 h-5 text-slate-400 shrink-0" />
                    <div className="overflow-hidden">
                       <p className="text-[8.5px] font-black text-slate-400 uppercase tracking-widest">Связано с проектом / объектом</p>
                       <p className="text-xs font-bold text-enterprise-navy mt-0.5 truncate">{selectedEvent.project || 'Личное пространство'}</p>
                    </div>
                 </div>
              </div>
              
              <div className="flex flex-col gap-2">
                 {/* Navigation buttons */}
                 {selectedEvent.project_id && (
                    <button 
                      onClick={() => {
                        navigate(`/projects/${selectedEvent.project_id}`);
                        setSelectedEvent(null);
                      }}
                      className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-md shadow-blue-100 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      Перейти к проекту <ArrowRight className="w-4 h-4" />
                    </button>
                 )}
                 
                 {(selectedEvent.id.startsWith('task-') || selectedEvent.id.startsWith('sys-')) && (
                    <button 
                      onClick={() => {
                        const cleanId = selectedEvent.id.split('-')[1];
                        const type = selectedEvent.id.startsWith('sys-') ? 'system' : 'personal';
                        navigate(`/tasks?taskId=${cleanId}&taskType=${type}`);
                        setSelectedEvent(null);
                      }}
                      className="w-full py-3 bg-slate-900 hover:bg-black text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      Открыть задачу <ArrowRight className="w-4 h-4" />
                    </button>
                 )}
                 
                 {/* Delete button (Only for manual events or personal tasks) */}
                 {(selectedEvent.id.startsWith('event-') || selectedEvent.id.startsWith('task-')) && (
                    <button 
                      onClick={() => handleDeleteEvent(selectedEvent.id)}
                      className="w-full py-3 border border-rose-100 hover:bg-rose-50 text-rose-600 rounded-xl font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
                    >
                      <Trash2 className="w-4 h-4" /> Удалить событие
                    </button>
                 )}
                 
                 <button 
                   onClick={() => setSelectedEvent(null)}
                   className="w-full py-3 text-xs font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 rounded-xl transition-all cursor-pointer text-center"
                 >
                   Закрыть
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Create Event Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-enterprise-navy/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-3xl w-full max-w-md p-8 shadow-2xl animate-in zoom-in duration-300 relative">
              <button 
                onClick={() => setShowModal(false)}
                className="absolute right-6 top-6 text-slate-400 hover:text-enterprise-navy p-1 hover:bg-slate-50 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h2 className="text-xl font-black text-enterprise-navy uppercase tracking-widest mb-6">Новое событие</h2>
              <form onSubmit={handleAddEvent} className="space-y-6">
                 <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Название события</label>
                    <input 
                      autoFocus
                      required
                      type="text" 
                      value={newEvent.title}
                      onChange={(e) => setNewEvent({...newEvent, title: e.target.value})}
                      placeholder="Например: Сдача чертежей или Финальный отчет" 
                      className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs font-bold text-enterprise-navy focus:bg-white focus:border-blue-500/20 focus:outline-hidden transition-all placeholder:text-slate-300" 
                    />
                 </div>
                 
                 <div className="grid grid-cols-2 gap-4">
                   <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Дата выполнения</label>
                      <input 
                        required
                        type="date" 
                        value={newEvent.date}
                        onChange={(e) => setNewEvent({...newEvent, date: e.target.value})}
                        className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs font-bold text-enterprise-navy focus:bg-white focus:border-blue-500/20 focus:outline-hidden transition-all" 
                      />
                   </div>
                   
                   <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Тип события</label>
                      <select 
                        value={newEvent.type}
                        onChange={(e) => setNewEvent({...newEvent, type: e.target.value})}
                        className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs font-bold text-enterprise-navy focus:bg-white focus:border-blue-500/20 focus:outline-hidden transition-all"
                      >
                         <option value="milestone">🚀 Веха</option>
                         <option value="deadline">🔥 Дедлайн</option>
                         <option value="meeting">📅 Встреча</option>
                      </select>
                   </div>
                 </div>
                 
                 <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Связать с проектом</label>
                    <select 
                      value={newEvent.project_id}
                      onChange={(e) => setNewEvent({...newEvent, project_id: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs font-bold text-enterprise-navy focus:bg-white focus:border-blue-500/20 focus:outline-hidden transition-all"
                    >
                       <option value="">Личная задача (Без проекта)</option>
                       {projects.map(p => (
                          <option key={p.id} value={p.id}>[{p.unique_code}] {p.title}</option>
                       ))}
                    </select>
                 </div>
                 
                 <div className="flex gap-3 pt-4">
                    <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-3 text-xs font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 rounded-xl transition-all cursor-pointer">Отмена</button>
                    <button type="submit" className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 cursor-pointer">Создать</button>
                 </div>
              </form>
           </div>
        </div>
      )}
    </div>
  );
};

export default CalendarPage;
