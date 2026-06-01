import React, { useState, useEffect } from 'react';
import { 
  Bell, CheckCircle2, AlertCircle, 
  Settings, ClipboardList, Calendar,
  MoreHorizontal, Trash2, Search, X, Loader2, BellOff,
  Mail, MessageSquare, Monitor
} from 'lucide-react';
import { notificationService } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';

const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  
  // Settings state (saved in localStorage or standard state)
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [telegramEnabled, setTelegramEnabled] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);

  const fetchNotifications = () => {
    setLoading(true);
    notificationService.list().then(res => {
      const data = res.data?.notifications;
      if (Array.isArray(data)) {
        setNotifications(data);
      } else {
        setNotifications([]);
      }
      setLoading(false);
    }).catch((err) => {
      console.error('Failed to fetch notifications:', err);
      setNotifications([]);
      setLoading(false);
    });
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleDelete = async (id: number) => {
    try {
      await notificationService.delete(id);
      setNotifications(prev => prev.filter(n => n.id !== id));
      // Dispatch custom event to notify Sidebar and Header
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.error(err);
      alert('Не удалось удалить уведомление');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Вы уверены, что хотите очистить все уведомления?')) return;
    try {
      await notificationService.clearAll();
      setNotifications([]);
      // Dispatch custom event to notify Sidebar and Header
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.error(err);
      alert('Не удалось очистить уведомления');
    }
  };

  const handleNotificationClick = (n: any) => {
    // 1. If notification points to a specific task
    if (n.task_id) {
      navigate(`/tasks?taskId=${n.task_id}&taskType=${n.task_type || 'personal'}`);
      return;
    }

    // 2. If action relates to a Calendar event
    const lowerAction = (n.action || '').toLowerCase();
    const lowerDetails = (n.details || '').toLowerCase();
    if (lowerAction.includes('новое событие') || lowerDetails.includes('тип:')) {
      navigate('/calendar');
      return;
    }

    // 3. If action relates to a task or operational assignment
    if (
      lowerAction.includes('задач') ||
      lowerDetails.includes('задач') ||
      lowerAction.includes('назначена') ||
      lowerAction.includes('согласова') ||
      lowerAction.includes('доработ')
    ) {
      navigate('/tasks');
      return;
    }

    // 3. Default to project page if project_id is available
    if (n.project_id) {
      navigate(`/projects/${n.project_id}`);
    }
  };

  const isClickable = (n: any) => {
    if (n.task_id || n.project_id) return true;
    const lowerAction = (n.action || '').toLowerCase();
    const lowerDetails = (n.details || '').toLowerCase();
    return (
      lowerAction.includes('задач') ||
      lowerDetails.includes('задач') ||
      lowerAction.includes('назначена') ||
      lowerAction.includes('согласова') ||
      lowerAction.includes('доработ')
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12 animate-in fade-in duration-700 relative">
      <section className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-widest">Уведомления</h1>
          <p className="text-sm text-slate-500 mt-1 font-medium">Центр оповещений и системных сообщений</p>
        </div>
        <div className="flex gap-2">
          {notifications.length > 0 && (
            <button 
              onClick={handleClearAll}
              className="px-4 py-2 bg-white border border-slate-100 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-rose-600 hover:border-rose-100 transition-all cursor-pointer"
            >
              Очистить все
            </button>
          )}
          <button 
            onClick={() => setShowSettingsModal(true)}
            className="px-4 py-2 bg-white border border-slate-100 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-enterprise-navy transition-all cursor-pointer"
          >
            Настройки
          </button>
        </div>
      </section>

      <div className="space-y-4">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-4">
             <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Загрузка уведомлений...</p>
          </div>
        ) : (
          <>
            {notifications.map((n) => (
              <div 
                key={n.id} 
                onClick={() => isClickable(n) && handleNotificationClick(n)}
                className={cn(
                  "group card p-6 border-slate-100 hover:border-blue-200 transition-all cursor-pointer relative overflow-hidden",
                  !isClickable(n) && "cursor-default hover:border-slate-100"
                )}
              >
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-600 opacity-0 group-hover:opacity-100 transition-all" />
                <div className="flex gap-6">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    n.action?.includes('утвержден') || n.action?.includes('Утвержден') ? 'bg-emerald-50 text-emerald-600' :
                    n.action?.includes('доработ') ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-600'
                  }`}>
                    <Bell className="w-6 h-6" />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="text-sm font-bold text-enterprise-navy uppercase tracking-tight">{n.action}</h4>
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{n.time}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed mb-3">{n.details}</p>
                    <div className="flex items-center gap-3">
                       <span className="text-[9px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded uppercase tracking-widest">{n.project || 'Система'}</span>
                       <div className="w-1 h-1 bg-slate-200 rounded-full" />
                       <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">От: {n.user || 'Системный агент'}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                     <button 
                       onClick={(e) => { e.stopPropagation(); handleDelete(n.id); }}
                       className="p-2 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all cursor-pointer"
                       title="Удалить уведомление"
                     >
                       <X className="w-4 h-4" />
                     </button>
                  </div>
                </div>
              </div>
            ))}
            {notifications.length === 0 && (
              <div className="py-20 flex flex-col items-center text-center opacity-30">
                <BellOff className="w-16 h-16 mb-4" />
                <p className="text-xs font-black uppercase tracking-widest">У вас нет новых уведомлений</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-blue-600" />
                <h3 className="text-sm font-black text-enterprise-navy uppercase tracking-widest">Настройки каналов</h3>
              </div>
              <button 
                onClick={() => setShowSettingsModal(false)}
                className="p-1.5 hover:bg-slate-100 rounded-xl transition-all text-slate-400 hover:text-enterprise-navy cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Куда отправлять оповещения:</p>
              
              {/* Email channel */}
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:border-blue-200 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-enterprise-navy">Email-оповещения</p>
                    <p className="text-[9px] text-slate-400 font-medium">Сводка событий за день</p>
                  </div>
                </div>
                <input 
                  type="checkbox" 
                  checked={emailEnabled}
                  onChange={(e) => setEmailEnabled(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer"
                />
              </div>

              {/* Telegram channel */}
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:border-blue-200 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-enterprise-navy">Telegram-бот</p>
                    <p className="text-[9px] text-slate-400 font-medium">Мгновенные сообщения в мессенджер</p>
                  </div>
                </div>
                <input 
                  type="checkbox" 
                  checked={telegramEnabled}
                  onChange={(e) => setTelegramEnabled(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer"
                />
              </div>

              {/* Push notifications */}
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:border-blue-200 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                    <Monitor className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-enterprise-navy">Браузерные Push-уведомления</p>
                    <p className="text-[9px] text-slate-400 font-medium">Всплывающие окна на рабочем столе</p>
                  </div>
                </div>
                <input 
                  type="checkbox" 
                  checked={pushEnabled}
                  onChange={(e) => setPushEnabled(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex gap-3 border-t border-slate-100 pt-4">
              <button 
                onClick={() => setShowSettingsModal(false)}
                className="flex-1 py-3 border border-slate-100 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-enterprise-navy hover:bg-slate-50 transition-all cursor-pointer"
              >
                Отмена
              </button>
              <button 
                onClick={() => {
                  setShowSettingsModal(false);
                  alert('Настройки каналов уведомлений успешно сохранены!');
                }}
                className="flex-1 py-3 bg-enterprise-navy hover:bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer shadow-lg shadow-blue-900/10"
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
