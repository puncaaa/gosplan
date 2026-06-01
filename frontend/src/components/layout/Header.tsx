import React from 'react';
import { HelpCircle, Bell, Search, User as UserIcon, LogOut } from 'lucide-react';
import { useAuth, UserRole } from '../../context/AuthContext';
import { cn } from '../../lib/utils';

import { useNavigate, useLocation } from 'react-router-dom';
import { projectService } from '../../services/api';
import { OmniSearch } from '../common/OmniSearch';

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Личный кабинет',
  '/registry': 'Реестр проектов',
  '/projects/create': 'Создание проекта',
  '/portfolio': 'Портфель проектов',
  '/budget': 'Исполнение бюджета',
  '/tasks': 'Мои задачи',
  '/notifications': 'Уведомления',
  '/calendar': 'Календарь',
  '/favorites': 'Избранное',
  '/companies': 'Компании',
  '/vendors': 'Вендоры',
  '/admin/users': 'Пользователи'
};

export const Header: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [notificationCount, setNotificationCount] = React.useState(0);

  React.useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await projectService.getDashboardStats();
        setNotificationCount(response.data.counts?.notifications_count || 0);
      } catch (error) {
        console.error(error);
      }
    };
    fetchStats();

    window.addEventListener('notifications-updated', fetchStats);
    return () => {
      window.removeEventListener('notifications-updated', fetchStats);
    };
  }, [location.pathname]);
  
  // Handle dynamic routes like /projects/:id
  let displayTitle = ROUTE_TITLES[location.pathname] || 'Личный кабинет';
  if (location.pathname.startsWith('/projects/') && location.pathname !== '/projects/create') {
    displayTitle = 'Карточка проекта';
  }

  return (
    <header className="h-16 bg-white border-b border-enterprise-border flex items-center justify-between px-6 shrink-0 z-40">
      {/* Breadcrumbs */}
      <div className="flex items-center text-[10px] text-enterprise-text-primary gap-2 font-black uppercase tracking-widest">
        <span className="opacity-60">Главная</span>
        <span className="opacity-30">/</span>
        <span className="opacity-60">Проекты</span>
        <span className="opacity-30">/</span>
        <span className="text-enterprise-blue">{displayTitle}</span>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-8">
        <div className="flex items-center gap-4">
           <button 
             onClick={() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))} 
             className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-slate-400 hover:text-enterprise-blue hover:border-blue-100 transition-all group"
           >
             <Search className="w-4 h-4" />
             <span className="text-[10px] font-bold">Поиск...</span>
             <kbd className="ml-2 px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[9px] font-bold group-hover:border-blue-200">⌘K</kbd>
           </button>
           <button onClick={() => alert('Служба поддержки Gosplan:\nТел: +7 (7172) 55-55-55\nEmail: support@gosplan.kz\nРежим работы: Пн-Пт, 09:00 - 18:30')} className="text-enterprise-text-secondary hover:text-enterprise-blue transition-colors">
             <HelpCircle className="w-5 h-5" />
           </button>
           <div className="relative">
             <button onClick={() => navigate('/notifications')} className="text-enterprise-text-secondary hover:text-enterprise-blue transition-colors">
               <Bell className="w-5 h-5" />
             </button>
             {notificationCount > 0 && (
               <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-rose-500 text-white text-[8px] font-black flex items-center justify-center rounded-full border-2 border-white animate-pulse">
                 {notificationCount}
               </span>
             )}
           </div>
        </div>
        
        {/* User Profile */}
        <div className="flex items-center gap-3 pl-8 border-l border-enterprise-border">
          <div className="text-right">
            <p className="text-[11px] font-black text-enterprise-text-primary uppercase tracking-tight leading-none mb-1">{user?.name}</p>
            <p className="text-[9px] font-bold text-enterprise-blue uppercase tracking-widest leading-none">{user?.role}</p>
          </div>
          <div className="w-10 h-10 rounded-xl overflow-hidden border-2 border-slate-50 shadow-sm group relative cursor-pointer">
            <img 
              src={user?.avatar} 
              alt="User" 
              className="w-full h-full object-cover"
            />
            <div 
              onClick={logout}
              className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center"
            >
               <LogOut className="w-4 h-4 text-white" />
            </div>
          </div>
        </div>
      </div>
      <OmniSearch />
    </header>
  );
};
