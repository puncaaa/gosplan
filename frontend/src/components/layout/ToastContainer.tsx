import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, X, Calendar, ClipboardList, CheckCircle, AlertCircle, ArrowRight } from 'lucide-react';
import { notificationService } from '../../services/api';
import { cn } from '../../lib/utils';

interface Toast {
  id: number;
  action: string;
  details: string;
  project_id?: number | null;
  task_id?: number | null;
  task_type?: string | null;
  time: string;
}

export const ToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seenIdsRef = useRef<Set<number>>(new Set());
  const isInitialMountRef = useRef<boolean>(true);

  // Poll for new notifications
  useEffect(() => {
    const checkNotifications = async () => {
      try {
        const res = await notificationService.list();
        const serverNotifications: Toast[] = res.data.notifications || [];
        
        if (isInitialMountRef.current) {
          // Store all initial notifications as seen so we don't display them on load
          serverNotifications.forEach(n => seenIdsRef.current.add(n.id));
          isInitialMountRef.current = false;
          return;
        }

        const newToasts: Toast[] = [];
        serverNotifications.forEach(n => {
          if (!seenIdsRef.current.has(n.id)) {
            seenIdsRef.current.add(n.id);
            newToasts.push(n);
          }
        });

        if (newToasts.length > 0) {
          // Play a elegant subtle notification sound if desired, or just show the toasts
          setToasts(prev => [...prev, ...newToasts]);
          
          // Dispatch global custom event so Header & Sidebar update their badges reactively
          window.dispatchEvent(new Event('notifications-updated'));
        }
      } catch (err) {
        console.error('Failed to poll notifications for toast:', err);
      }
    };

    // Initial check
    checkNotifications();

    // Check every 5 seconds (fallback)
    const interval = setInterval(checkNotifications, 5000);

    // WebSocket Notification Listener
    const handleWsNotification = (e: Event) => {
      const customEvent = e as CustomEvent;
      const data = customEvent.detail;
      const newToast: Toast = {
        id: Date.now(), // generate a temporary ID
        action: 'Системное уведомление (Real-time)',
        details: data.message,
        time: new Date().toISOString()
      };
      setToasts(prev => [...prev, newToast]);
      window.dispatchEvent(new Event('notifications-updated'));
    };

    window.addEventListener('ws-notification', handleWsNotification);

    return () => {
      clearInterval(interval);
      window.removeEventListener('ws-notification', handleWsNotification);
    };
  }, []);

  const removeToast = (id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  return (
    <div className="fixed top-6 right-6 z-50 flex flex-col gap-4 max-w-sm w-full pointer-events-none">
      {toasts.map(toast => (
        <ToastCard 
          key={toast.id} 
          toast={toast} 
          onClose={() => removeToast(toast.id)} 
        />
      ))}
    </div>
  );
};

interface ToastCardProps {
  toast: Toast;
  onClose: () => void;
}

const ToastCard: React.FC<ToastCardProps> = ({ toast, onClose }) => {
  const navigate = useNavigate();
  const timeoutId = useRef<any>(null);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const startTimer = () => {
    if (timeoutId.current) clearTimeout(timeoutId.current);
    timeoutId.current = setTimeout(() => {
      handleClose();
    }, 7500); // Disappear after 7.5 seconds (a bit later!)
  };

  const handleClose = () => {
    setIsFadingOut(true);
    setTimeout(() => {
      onClose();
    }, 500); // 500ms transition time
  };

  const clearTimer = () => {
    if (timeoutId.current) clearTimeout(timeoutId.current);
  };

  useEffect(() => {
    startTimer();
    return () => {
      if (timeoutId.current) clearTimeout(timeoutId.current);
    };
  }, []);

  const isClickable = () => {
    if (toast.task_id || toast.project_id) return true;
    const lowerAction = (toast.action || '').toLowerCase();
    const lowerDetails = (toast.details || '').toLowerCase();
    return (
      lowerAction.includes('задач') ||
      lowerDetails.includes('задач') ||
      lowerAction.includes('назначена') ||
      lowerAction.includes('согласова') ||
      lowerAction.includes('доработ') ||
      lowerAction.includes('новое событие') ||
      lowerDetails.includes('тип:')
    );
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isClickable()) return;

    // 1. If notification points to a specific task
    if (toast.task_id) {
      navigate(`/tasks?taskId=${toast.task_id}&taskType=${toast.task_type || 'personal'}`);
      handleClose();
      return;
    }

    // 2. If action relates to Calendar (contains "Новое событие" or details contain type)
    const lowerAction = (toast.action || '').toLowerCase();
    const lowerDetails = (toast.details || '').toLowerCase();
    if (lowerAction.includes('новое событие') || lowerDetails.includes('тип:')) {
      navigate('/calendar');
      handleClose();
      return;
    }

    // 3. If action relates to task listing or assignment
    if (
      lowerAction.includes('задач') ||
      lowerDetails.includes('задач') ||
      lowerAction.includes('назначена') ||
      lowerAction.includes('согласова') ||
      lowerAction.includes('доработ')
    ) {
      navigate('/tasks');
      handleClose();
      return;
    }

    // 4. Default to project view
    if (toast.project_id) {
      navigate(`/projects/${toast.project_id}`);
      handleClose();
    }
  };

  const getDetailsText = () => {
    const text = toast.details || '';
    if (text.trim().startsWith('{') && text.trim().endsWith('}')) {
      try {
        const js = JSON.parse(text);
        if (js.text) return js.text;
        if (js.description) {
          const desc = js.description || 'Без описания';
          const due = js.due;
          const priority = js.priority;
          const prioMap: any = { HIGH: 'Высокий', MEDIUM: 'Средний', LOW: 'Низкий' };
          const prioStr = prioMap[priority] || priority;
          let fmt = desc;
          if (due && due !== 'Не задано') {
            try {
              const parts = due.split('-');
              if (parts.length === 3) fmt += ` (Срок: ${parts[2]}.${parts[1]}.${parts[0]})`;
              else fmt += ` (Срок: {due})`;
            } catch {
              fmt += ` (Срок: ${due})`;
            }
          }
          if (priority) fmt += `, Приоритет: ${prioStr}`;
          return fmt;
        }
      } catch {
        // ignore and return raw
      }
    }
    return text;
  };

  const isCalendar = (toast.action || '').toLowerCase().includes('событие') || (toast.details || '').toLowerCase().includes('тип:');
  const isTask = (toast.action || '').toLowerCase().includes('задач') || (toast.action || '').toLowerCase().includes('назначена');
  const isCheck = (toast.action || '').toLowerCase().includes('выполн') || (toast.action || '').toLowerCase().includes('успешно');

  return (
    <div 
      onMouseEnter={clearTimer}
      onMouseLeave={startTimer}
      onClick={handleClick}
      className={cn(
        "bg-white border border-slate-100 rounded-2xl p-5 shadow-2xl pointer-events-auto transition-all duration-500 transform relative overflow-hidden flex gap-4 select-none animate-in slide-in-from-right",
        isFadingOut ? "opacity-0 translate-x-12 scale-95 pointer-events-none" : "opacity-100 translate-x-0 scale-100 hover:scale-102",
        isClickable() ? "cursor-pointer hover:border-blue-200" : "cursor-default"
      )}
    >
      {/* Visual Accent Left Line */}
      <div className={cn("absolute left-0 top-0 bottom-0 w-1",
        isCalendar ? "bg-amber-500" :
        isTask ? "bg-blue-600" :
        isCheck ? "bg-emerald-500" :
        "bg-slate-400"
      )} />

      {/* Icon */}
      <div className={cn("w-10 h-10 rounded-xl shrink-0 flex items-center justify-center shadow-xs",
        isCalendar ? "bg-amber-50 text-amber-600" :
        isTask ? "bg-blue-50 text-blue-600" :
        isCheck ? "bg-emerald-50 text-emerald-600" :
        "bg-slate-50 text-slate-400"
      )}>
        {isCalendar ? <Calendar className="w-5 h-5" /> :
         isTask ? <ClipboardList className="w-5 h-5" /> :
         isCheck ? <CheckCircle className="w-5 h-5" /> :
         <Bell className="w-5 h-5" />}
      </div>

      <div className="flex-1 min-w-0 pr-4">
        <h4 className="text-[10px] font-black text-enterprise-navy uppercase tracking-widest leading-none mb-1">
          {toast.action}
        </h4>
        <p className="text-[9.5px] font-semibold text-slate-500 leading-snug line-clamp-2">
          {getDetailsText()}
        </p>
        {isClickable() && (
          <span className="text-[7.5px] font-black text-blue-600 uppercase tracking-widest mt-2 flex items-center gap-1">
            Открыть подробнее <ArrowRight className="w-2.5 h-2.5" />
          </span>
        )}
      </div>

      <button 
        onClick={(e) => {
          e.stopPropagation();
          handleClose();
        }}
        className="text-slate-300 hover:text-slate-500 p-1 rounded-lg shrink-0 self-start hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
