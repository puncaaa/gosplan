import React, { useState, useEffect } from 'react';
import { 
  Home, Briefcase, FileCheck, ClipboardList, BarChart2, 
  Settings, Users, ChevronLeft, ChevronRight, Bell, 
  Bookmark, Calendar, LayoutGrid, FileText, Database, ShieldCheck,
  Activity, Wallet, LayoutDashboard
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { NavLink, useLocation, Link } from 'react-router-dom';
import { projectService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { checkPermission } from '../../lib/permissions';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const PATH_MAP: Record<string, string> = {
  'dashboard': '/dashboard',
  'tasks': '/tasks',
  'approvals': '/my-approvals',
  'notifications': '/notifications',
  'calendar': '/calendar',
  'favorites': '/favorites',
  'registry': '/registry',
  'portfolio': '/portfolio',
  'budget': '/budget',
  'companies': '/companies',
  'vendors': '/vendors',
  'users': '/admin/users'
};

type MenuItem = { id: string; name: string; icon: any; path: string; perm?: string; };
type MenuGroup = { group: string; items: MenuItem[]; };

const MENU_ITEMS: MenuGroup[] = [
  { group: 'ЛИЧНЫЙ КАБИНЕТ', items: [
    { id: 'dashboard', name: 'Главная страница', icon: Home, path: '/dashboard' },
    { id: 'tasks', name: 'Мои задачи', icon: ClipboardList, path: '/tasks' },
    { id: 'notifications', name: 'Уведомления', icon: Bell, path: '/notifications' },
    { id: 'calendar', name: 'Календарь', icon: Calendar, path: '/calendar' },
    { id: 'favorites', name: 'Избранное', icon: Bookmark, path: '/favorites' },
  ]},
  { group: 'ПРОЕКТЫ', items: [
    { id: 'registry', name: 'Реестр проектов', icon: LayoutGrid, path: '/registry', perm: 'proj_view' },
    { id: 'portfolio', name: 'Портфель проектов', icon: Briefcase, path: '/portfolio', perm: 'proj_view' },
  ]},
  { group: 'ПО СТАТУСАМ', items: [
    { id: 'status-creation', name: 'На создании', icon: FileText, path: '/registry?tab=DRAFT', perm: 'proj_view' },
    { id: 'status-approval', name: 'На согласовании', icon: ShieldCheck, path: '/registry?tab=IN_REVIEW', perm: 'proj_view' },
    { id: 'status-revision', name: 'На доработке', icon: Settings, path: '/registry?tab=REVISION', perm: 'proj_view' },
    { id: 'status-approved', name: 'Утвержденные', icon: FileCheck, path: '/registry?tab=APPROVED', perm: 'proj_view' },
    { id: 'status-history', name: 'История изменений', icon: Database, path: '/registry?tab=history', perm: 'proj_view' },
  ]},
  { group: 'ИСПОЛНЕНИЕ', items: [
    { id: 'budget-exec', name: 'Исполнение бюджета', icon: Wallet, path: '/budget', perm: 'budget_view' },
    { id: 'budget-facts', name: 'Ввод факт. расходов', icon: Database, path: '/budget?tab=facts', perm: 'budget_facts' },
    { id: 'budget-plan-fact', name: 'План / Факт', icon: Activity, path: '/budget?tab=plan-fact', perm: 'budget_view' },
  ]},
  { group: 'ОТЧЁТНОСТЬ', items: [
    { id: 'rep-dashboards', name: 'Dashboards', icon: BarChart2, path: '/portfolio?tab=dashboards', perm: 'proj_view' },
    { id: 'rep-reports', name: 'Отчёты', icon: FileText, path: '/portfolio?tab=reports', perm: 'proj_view' },
    { id: 'rep-analytics', name: 'Аналитика', icon: Activity, path: '/portfolio?tab=analytics', perm: 'proj_view' },
  ]},
  { group: 'СПРАВОЧНИКИ', items: [
    { id: 'ref-companies', name: 'Компании', icon: Database, path: '/companies', perm: 'dict_view' },
    { id: 'ref-vendors', name: 'Вендоры', icon: Users, path: '/vendors', perm: 'dict_view' },
    { id: 'ref-budgets', name: 'Категории бюджета', icon: LayoutGrid, path: '/budget-categories', perm: 'dict_view' },
    { id: 'ref-tru', name: 'ТРУ', icon: Database, path: '/tru', perm: 'dict_view' },
  ]},
  { group: 'АДМИНИСТРИРОВАНИЕ', items: [
    { id: 'adm-users', name: 'Пользователи', icon: Users, path: '/admin/users?tab=users', perm: 'admin_users' },
    { id: 'adm-roles', name: 'Роли и права', icon: ShieldCheck, path: '/admin/users?tab=roles', perm: 'admin_roles' },
    { id: 'adm-notifications', name: 'Матрица уведомлений', icon: Settings, path: '/admin/users?tab=notifications', perm: 'admin_settings' },
    { id: 'adm-settings', name: 'Настройки', icon: Settings, path: '/admin/users?tab=settings', perm: 'admin_settings' },
  ]}
];

interface SidebarProps {
  onNavigate?: (page: any) => void;
  currentPage?: string;
}

export const Sidebar: React.FC<SidebarProps> = () => {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const [notificationCount, setNotificationCount] = useState(0);
  const [permissionsTrigger, setPermissionsTrigger] = useState(0);
  const [sidebarWidth, setSidebarWidth] = useState(256);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    const handlePermsUpdate = () => {
      setPermissionsTrigger(prev => prev + 1);
    };
    window.addEventListener('permissions-updated', handlePermsUpdate);
    return () => {
      window.removeEventListener('permissions-updated', handlePermsUpdate);
    };
  }, []);

  useEffect(() => {
    if (!isResizing) return;
    
    const handleMouseMove = (e: MouseEvent) => {
      let newWidth = e.clientX;
      if (newWidth < 200) newWidth = 200;
      if (newWidth > 600) newWidth = 600;
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.userSelect = 'none';

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  const checkActive = (itemPath: string) => {
    // If it's a URL with query params
    if (itemPath.includes('?')) {
      const [pathname, search] = itemPath.split('?');
      const params = new URLSearchParams(search);
      const locParams = new URLSearchParams(location.search);
      
      let matches = location.pathname === pathname;
      if (!matches) return false;
      
      // Check if all parameters in item's search match locParams
      for (const [key, value] of params.entries()) {
        if (locParams.get(key) !== value) {
          return false;
        }
      }
      return true;
    }
    
    // For exact match pages
    if (itemPath === '/budget') {
      const locParams = new URLSearchParams(location.search);
      const tab = locParams.get('tab') || 'exec';
      return location.pathname === '/budget' && tab === 'exec';
    }
    
    if (itemPath === '/registry') {
      const locParams = new URLSearchParams(location.search);
      const tab = locParams.get('tab');
      return location.pathname === '/registry' && !tab;
    }

    if (itemPath === '/admin/users') {
      const locParams = new URLSearchParams(location.search);
      const tab = locParams.get('tab');
      return location.pathname === '/admin/users' && !tab;
    }
    
    return location.pathname === itemPath;
  };

  useEffect(() => {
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

  return (
    <aside 
      className={cn(
        "bg-enterprise-navy flex flex-col h-screen text-slate-300 overflow-y-auto shrink-0 relative",
        !isResizing && "transition-all duration-300",
        collapsed && "w-16"
      )}
      style={{ width: collapsed ? undefined : sidebarWidth }}
    >
      {/* Resizer */}
      {!collapsed && (
        <div
          onMouseDown={(e) => {
            e.preventDefault();
            setIsResizing(true);
          }}
          className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize z-50 group flex items-center justify-center -mr-1.5"
        >
          <div className="w-1 h-full bg-blue-500/0 group-hover:bg-blue-500/50 active:bg-blue-500 transition-colors rounded-full" />
        </div>
      )}
      {/* Logo Area */}
      <Link to="/dashboard" className="h-16 flex items-center px-4 border-b border-white/10 shrink-0 hover:bg-white/5 transition-colors cursor-pointer group">
        <div className="w-8 h-8 bg-enterprise-navy rounded-lg flex items-center justify-center text-white shadow-sm border border-white/20">
          <LayoutDashboard className="w-5 h-5 text-white" />
        </div>
        {!collapsed && (
          <span className="ml-3 font-black text-white text-lg tracking-tighter uppercase group-hover:text-blue-400 transition-colors">Gosplan</span>
        )}
      </Link>

      {/* Menu Area */}
      <nav className="flex-1 py-4 overflow-y-auto custom-scrollbar">
        {MENU_ITEMS.map((group, idx) => {
          // Filter items dynamically using permission matrix
          const filteredItems = group.items.filter(item => {
            if (item.perm) {
              return checkPermission(user?.role, item.perm);
            }
            return true;
          });

          if (filteredItems.length === 0) return null;

          return (
            <div key={idx} className="mb-6">
              {!collapsed && (
                <p className="px-4 mb-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                  {group.group}
                </p>
              )}
              <div className="space-y-1">
                {filteredItems.map((item, i) => {
                  const badgeCount = item.id === 'notifications' ? notificationCount : (item as any).badge;
                  const isCurrentlyActive = checkActive(item.path);
                return (
                  <Link
                    key={i}
                    to={item.path}
                    className={cn(
                      "group flex items-center px-4 py-2 text-sm cursor-pointer transition-colors relative",
                      isCurrentlyActive 
                        ? "bg-white/10 text-white border-l-4 border-blue-500" 
                        : "hover:bg-white/5 hover:text-white text-slate-400"
                    )}
                  >
                    <item.icon className={cn("w-5 h-5 shrink-0", isCurrentlyActive ? "text-white" : "text-slate-400 group-hover:text-white")} />
                    {!collapsed && (
                      <span className="ml-3 truncate">{item.name}</span>
                    )}
                    {badgeCount > 0 && !collapsed && (
                      <span className="ml-auto bg-blue-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {badgeCount}
                      </span>
                    )}
                    {collapsed && badgeCount > 0 && (
                      <div className="absolute top-1 right-2 w-2 h-2 bg-blue-600 rounded-full border-2 border-enterprise-navy" />
                    )}
                  </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer / Toggle */}
      <div className="p-4 border-t border-white/10 shrink-0">
        <button 
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center text-slate-400 hover:text-white transition-colors"
        >
          {collapsed ? <ChevronRight className="w-5 h-5" /> : (
            <>
              <ChevronLeft className="w-5 h-5" />
              <span className="ml-2 text-xs">Свернуть меню</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
