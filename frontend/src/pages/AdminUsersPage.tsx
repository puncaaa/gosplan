import React, { useState, useEffect } from 'react';
import { 
  Users, Search, Plus, Filter, Shield, Mail, 
  Loader2, RefreshCw, Pencil, Trash2, X, AlertTriangle, Check, CheckSquare, Square, Trash, ShieldAlert,
  Settings, ShieldCheck, Key, Lock, ToggleLeft, ToggleRight, CheckCircle2, Server, Save
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { userService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { checkPermission } from '../lib/permissions';

// Default configuration for Roles and Permissions Matrix
const DEFAULT_PERMISSIONS = [
  // Проекты
  { id: 'proj_view', name: 'Просмотр реестра проектов', category: 'Реестр проектов', admin: true, approver: true, initiator: true },
  { id: 'proj_create', name: 'Создание новых проектов', category: 'Реестр проектов', admin: true, approver: false, initiator: true },
  { id: 'proj_edit', name: 'Редактирование проектов', category: 'Реестр проектов', admin: true, approver: false, initiator: true },
  { id: 'proj_approve', name: 'Утверждение / Согласование этапов', category: 'Реестр проектов', admin: true, approver: true, initiator: false },
  // Бюджет
  { id: 'budget_view', name: 'Просмотр исполнения бюджета', category: 'Исполнение бюджета', admin: true, approver: true, initiator: false },
  { id: 'budget_facts', name: 'Ввод фактических расходов', category: 'Исполнение бюджета', admin: true, approver: true, initiator: false },
  { id: 'budget_edit', name: 'Перераспределение бюджетов', category: 'Исполнение бюджета', admin: true, approver: true, initiator: false },
  // Справочники
  { id: 'dict_view', name: 'Просмотр справочников (Компании, Вендоры)', category: 'Справочники', admin: true, approver: true, initiator: true },
  { id: 'dict_edit', name: 'Редактирование справочников', category: 'Справочники', admin: true, approver: false, initiator: false },
  // Администрирование
  { id: 'admin_users', name: 'Управление пользователями', category: 'Администрирование', admin: true, approver: false, initiator: false },
  { id: 'admin_roles', name: 'Настройка ролей и полномочий', category: 'Администрирование', admin: true, approver: false, initiator: false },
  { id: 'admin_settings', name: 'Изменение системных настроек', category: 'Администрирование', admin: true, approver: false, initiator: false },
];

// Default configuration for System Settings
const DEFAULT_SETTINGS = {
  currency: 'KZT',
  vatRate: 12,
  autoApproveThreshold: 5000000,
  samrukSyncEnabled: true,
  syncFrequency: 'daily',
  syncUrl: 'https://api.samruk-kazyna.kz/v1/registry',
  mfaEnforced: false,
  sessionTimeout: 30,
  auditRetentionDays: 90,
};

const AccessDenied: React.FC<{ title: string; message: string }> = ({ title, message }) => (
  <div className="card p-12 text-center flex flex-col items-center justify-center space-y-6 bg-white/80 backdrop-blur-xl border border-rose-100 rounded-3xl">
    <div className="w-16 h-16 rounded-3xl bg-rose-50 text-rose-500 flex items-center justify-center shadow-lg shadow-rose-100">
      <ShieldAlert className="w-8 h-8" />
    </div>
    <div className="space-y-2">
      <h3 className="text-lg font-black text-enterprise-navy uppercase tracking-wider">{title}</h3>
      <p className="text-slate-500 text-sm max-w-md mx-auto">{message}</p>
    </div>
  </div>
);

const AdminUsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Tab State
  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'users';

  // Permission Matrix State (loaded from localStorage or fallback to defaults)
  const [matrix, setMatrix] = useState<any[]>(() => {
    const saved = localStorage.getItem('permissions_matrix');
    return saved ? JSON.parse(saved) : DEFAULT_PERMISSIONS;
  });

  // System Settings State (loaded from localStorage or fallback to defaults)
  const [settings, setSettings] = useState<any>(() => {
    const saved = localStorage.getItem('system_settings');
    return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
  });

  // Saving states and dynamic feedback
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [showToast, setShowToast] = useState(false);
  
  // Notification Matrix
  const [notificationMatrix, setNotificationMatrix] = useState<any[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  
  // Samruk-Kazyna Sync Simulation
  const [syncing, setSyncing] = useState(false);
  const [syncLogs, setSyncLogs] = useState<string[]>([]);

  // Selection state
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedUser, setSelectedUser] = useState<any>(null);
  
  // Form states
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('INITIATOR');
  const [password, setPassword] = useState('');
  
  // Feedback states
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Delete modal states
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<any>(null);
  
  // Bulk actions states
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [bulkRoleValue, setBulkRoleValue] = useState('INITIATOR');
  const [isBulkRoleConfirmOpen, setIsBulkRoleConfirmOpen] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await userService.list();
      setUsers(response.data);
      setSelectedIds([]); // Reset selection on refresh
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    if (currentTab === 'notifications') {
       fetchNotificationMatrix();
    }
  }, [currentTab]);

  const fetchNotificationMatrix = async () => {
     try {
        setLoadingNotifications(true);
        const { default: api } = await import('../services/api');
        const res = await api.get('/notifications/matrix/');
        setNotificationMatrix(res.data);
     } catch (e) {
        console.error(e);
     } finally {
        setLoadingNotifications(false);
     }
  };

  const handleToggleNotification = async (id: number, channel: 'in_app' | 'email' | 'telegram') => {
     const matrix = notificationMatrix.find(m => m.id === id);
     if (!matrix) return;
     const newValue = !matrix[channel];
     
     // Optimistic update
     setNotificationMatrix(prev => prev.map(m => m.id === id ? { ...m, [channel]: newValue } : m));
     
     try {
        const { default: api } = await import('../services/api');
        await api.patch(`/notifications/matrix/${id}/`, { [channel]: newValue });
     } catch (e) {
        console.error('Failed to update matrix', e);
        // Revert
        setNotificationMatrix(prev => prev.map(m => m.id === id ? { ...m, [channel]: !newValue } : m));
     }
  };

  // System toast notification helper
  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setShowToast(true);
    setTimeout(() => {
      setShowToast(false);
    }, 3000);
  };

  // Toggle roles Matrix cell
  const handleTogglePermission = (id: string, roleKey: 'admin' | 'approver' | 'initiator') => {
    setMatrix(prev => prev.map(p => {
      if (p.id === id) {
        return { ...p, [roleKey]: !p[roleKey] };
      }
      return p;
    }));
  };

  // Save roles permissions matrix to localStorage
  const handleSaveMatrix = () => {
    setSavingMatrix(true);
    setTimeout(() => {
      localStorage.setItem('permissions_matrix', JSON.stringify(matrix));
      setSavingMatrix(false);
      triggerToast('Матрица ролей и полномочий успешно сохранена!');
      window.dispatchEvent(new Event('permissions-updated'));
    }, 1000);
  };

  // Save system configuration parameters to localStorage
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setTimeout(() => {
      localStorage.setItem('system_settings', JSON.stringify(settings));
      setSavingSettings(false);
      triggerToast('Системная конфигурация успешно сохранена!');
    }, 1000);
  };

  // Run a manual mock synchronization with active logs
  const handleManualSync = () => {
    if (syncing) return;
    setSyncing(true);
    setSyncLogs([
      `[${new Date().toLocaleTimeString()}] Инициализация шлюза синхронизации...`,
      `[${new Date().toLocaleTimeString()}] Подключение к шлюзу Самрук-Казына API по адресу ${settings.syncUrl}...`
    ]);

    setTimeout(() => {
      setSyncLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Авторизация успешна. Чтение изменений в ИС Реестр Проектов...`]);
    }, 800);

    setTimeout(() => {
      setSyncLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Обработка записей... Импортировано кодов ТРУ: 24, спецификаций CAPEX: 12.`]);
    }, 1600);

    setTimeout(() => {
      setSyncLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Синхронизация завершена успешно. База данных проектов обновлена.`]);
      setSyncing(false);
      triggerToast('Синхронизация с реестром завершена успешно!');
    }, 2400);
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'ADMIN': return 'Администратор';
      case 'APPROVER': return 'Утверждающий / Согласующий';
      case 'INITIATOR': return 'Инициатор проекта';
      default: return role;
    }
  };

  const getDepartment = (role: string) => {
    switch (role) {
      case 'ADMIN': return 'Администрация / ИТ';
      case 'APPROVER': return 'Финансовый департамент';
      case 'INITIATOR': return 'Департамент развития';
      default: return 'Департамент ИТ';
    }
  };

  const getInitials = (fullName: string) => {
    if (!fullName) return '??';
    const parts = fullName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  };

  const openCreateModal = () => {
    setModalMode('create');
    setSelectedUser(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setRole('INITIATOR');
    setPassword('');
    setErrorMsg('');
    setSuccessMsg('');
    setIsModalOpen(true);
  };

  const openEditModal = (user: any) => {
    setModalMode('edit');
    setSelectedUser(user);
    setFirstName(user.first_name || '');
    setLastName(user.last_name || '');
    setEmail(user.email || '');
    setRole(user.role || 'INITIATOR');
    setPassword(''); // leave blank to keep unchanged
    setErrorMsg('');
    setSuccessMsg('');
    setIsModalOpen(true);
  };

  const openDeleteConfirm = (user: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setUserToDelete(user);
    setIsDeleteOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!email) {
      setErrorMsg('Электронная почта обязательна');
      return;
    }

    if (modalMode === 'create' && !password) {
      setErrorMsg('Пароль обязателен при создании нового пользователя');
      return;
    }

    try {
      setSubmitting(true);
      const payload: any = {
        first_name: firstName,
        last_name: lastName,
        email: email,
        role: role
      };
      if (password) {
        payload.password = password;
      }

      if (modalMode === 'create') {
        await userService.create(payload);
        setSuccessMsg('Пользователь успешно создан!');
      } else {
        await userService.update(selectedUser.id, payload);
        setSuccessMsg('Пользователь успешно изменен!');
      }

      // Refresh list
      await fetchUsers();

      // Close modal on success delay
      setTimeout(() => {
        setIsModalOpen(false);
      }, 1200);

    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.response?.data?.error || 'Произошла ошибка при сохранении пользователя');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!userToDelete) return;
    try {
      setSubmitting(true);
      await userService.delete(userToDelete.id);
      setIsDeleteOpen(false);
      setUserToDelete(null);
      await fetchUsers();
      triggerToast('Пользователь успешно удален');
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Не удалось удалить пользователя');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredUsers = users.filter(user => {
    const term = searchQuery.toLowerCase();
    const nameMatch = user.full_name?.toLowerCase().includes(term);
    const emailMatch = user.email?.toLowerCase().includes(term);
    const roleMatch = getRoleLabel(user.role).toLowerCase().includes(term);
    const deptMatch = getDepartment(user.role).toLowerCase().includes(term);
    return nameMatch || emailMatch || roleMatch || deptMatch;
  });

  // Checkbox toggling
  const handleSelectRow = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (String(id) === String(currentUser?.id)) return; // Can't select oneself

    if (selectedIds.includes(id)) {
      setSelectedIds(prev => prev.filter(item => item !== id));
    } else {
      setSelectedIds(prev => [...prev, id]);
    }
  };

  const handleSelectAll = () => {
    // Select all visible users except the currently logged-in user
    const selectableUsers = filteredUsers.filter(u => String(u.id) !== String(currentUser?.id));
    const selectableIds = selectableUsers.map(u => u.id);

    // If already all selected, deselect
    const allSelected = selectableIds.every(id => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(prev => prev.filter(id => !selectableIds.includes(id)));
    } else {
      // Add only missing visible ones
      setSelectedIds(prev => {
        const unique = new Set([...prev, ...selectableIds]);
        return Array.from(unique);
      });
    }
  };

  // Bulk deletion
  const handleBulkDelete = async () => {
    try {
      setSubmitting(true);
      // Delete all selected users sequentially
      await Promise.all(selectedIds.map(id => userService.delete(id)));
      setIsBulkDeleteOpen(false);
      setSelectedIds([]);
      await fetchUsers();
      triggerToast('Выделенные пользователи успешно удалены');
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Не удалось выполнить групповое удаление');
    } finally {
      setSubmitting(false);
    }
  };

  // Bulk role modification
  const handleBulkRoleUpdate = async () => {
    try {
      setSubmitting(true);
      // Update role for all selected users sequentially
      await Promise.all(selectedIds.map(id => userService.update(id, { role: bulkRoleValue })));
      setIsBulkRoleConfirmOpen(false);
      setSelectedIds([]);
      await fetchUsers();
      triggerToast('Роли пользователей успешно изменены');
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Не удалось применить роли группой');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedUsersList = users.filter(u => selectedIds.includes(u.id));

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-tight">
            {currentTab === 'users' && 'Управление пользователями'}
            {currentTab === 'roles' && 'Матрица полномочий'}
            {currentTab === 'notifications' && 'Матрица уведомлений'}
            {currentTab === 'settings' && 'Системные настройки'}
          </h1>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">
            {currentTab === 'users' && 'Администрирование учетных записей и ролевой модели'}
            {currentTab === 'roles' && 'Настройка доступов и ограничений ролевой модели системы'}
            {currentTab === 'notifications' && 'Настройка каналов доставки уведомлений'}
            {currentTab === 'settings' && 'Управление глобальными параметрами ИТ-бюджетирования и интеграциями'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {currentTab === 'users' && checkPermission(currentUser?.role, 'admin_users') && (
            <>
              <button 
                onClick={fetchUsers}
                disabled={loading}
                className="p-3 bg-white border border-slate-100 rounded-2xl text-slate-400 hover:text-enterprise-navy transition-all shadow-sm disabled:opacity-50"
                title="Обновить список"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button 
                onClick={openCreateModal}
                className="btn-primary flex items-center gap-2 px-6 shadow-lg shadow-blue-900/10"
              >
                <Plus className="w-4 h-4" /> Добавить пользователя
              </button>
            </>
          )}
          {currentTab === 'roles' && checkPermission(currentUser?.role, 'admin_roles') && (
            <button 
              onClick={handleSaveMatrix}
              disabled={savingMatrix}
              className="btn-primary flex items-center gap-2 px-6 shadow-lg shadow-blue-900/10"
            >
              {savingMatrix ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Сохранить матрицу</span>
            </button>
          )}
          {currentTab === 'settings' && checkPermission(currentUser?.role, 'admin_settings') && (
            <button 
              form="settings-form"
              type="submit"
              disabled={savingSettings}
              className="btn-primary flex items-center gap-2 px-6 shadow-lg shadow-blue-900/10"
            >
              {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Сохранить конфигурацию</span>
            </button>
          )}
        </div>
      </div>

      {/* USER LIST DIRECTORY TAB */}
      {currentTab === 'users' && (
        !checkPermission(currentUser?.role, 'admin_users') ?
          <AccessDenied 
            title="Доступ ограничен" 
            message="У вашей роли нет прав на управление пользователями системы." 
          />
        :
          <>
          <div className="flex gap-4 items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Поиск по ФИО, роли или департаменту..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm placeholder:text-slate-300" 
              />
            </div>
            <button className="p-3 bg-white border border-slate-100 rounded-2xl text-slate-400 hover:text-enterprise-navy transition-all shadow-sm">
              <Filter className="w-4 h-4" />
            </button>
          </div>

          {/* BULK ACTIONS FLOATING PANEL */}
          {selectedIds.length > 0 && (
            <div className="bg-enterprise-navy text-white rounded-3xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl border border-blue-950 animate-in slide-in-from-top-4 duration-300">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/10 rounded-2xl flex items-center justify-center text-blue-400">
                  <CheckSquare className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm uppercase leading-tight">Групповые операции</p>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Выделено пользователей: <span className="text-white font-black">{selectedIds.length}</span></p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Bulk Change Role Dropdown */}
                <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-2xl pl-3 pr-1 py-1.5">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Роль:</span>
                  <select 
                    value={bulkRoleValue}
                    onChange={(e) => setBulkRoleValue(e.target.value)}
                    className="bg-transparent border-none text-xs font-bold text-white outline-none cursor-pointer pr-4"
                  >
                    <option value="INITIATOR" className="text-enterprise-navy">Инициатор</option>
                    <option value="APPROVER" className="text-enterprise-navy">Согласующий</option>
                    <option value="ADMIN" className="text-enterprise-navy">Администратор</option>
                  </select>
                  <button 
                    onClick={() => setIsBulkRoleConfirmOpen(true)}
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md shadow-blue-600/10"
                  >
                    Применить
                  </button>
                </div>

                {/* Bulk Delete Button */}
                <button 
                  onClick={() => setIsBulkDeleteOpen(true)}
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-red-600/10 flex items-center gap-2"
                >
                  <Trash className="w-3.5 h-3.5" />
                  <span>Удалить выделенных</span>
                </button>

                {/* Clear Selection */}
                <button 
                  onClick={() => setSelectedIds([])}
                  className="px-4 py-2.5 bg-white/10 hover:bg-white/15 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all"
                >
                  Снять выделение
                </button>
              </div>
            </div>
          )}

          <div className="card overflow-hidden">
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-4">
                <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Получение списка пользователей...</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="enterprise-table">
                  <thead>
                    <tr>
                      <th className="w-12 text-center">
                        <button 
                          type="button" 
                          onClick={handleSelectAll} 
                          className="text-slate-400 hover:text-enterprise-navy transition-all"
                          disabled={filteredUsers.filter(u => String(u.id) !== String(currentUser?.id)).length === 0}
                        >
                          {filteredUsers.filter(u => String(u.id) !== String(currentUser?.id)).every(u => selectedIds.includes(u.id)) && filteredUsers.filter(u => String(u.id) !== String(currentUser?.id)).length > 0 ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </th>
                      <th>Пользователь</th>
                      <th>Роль</th>
                      <th>Департамент</th>
                      <th>Статус</th>
                      <th>Email</th>
                      <th className="w-24 text-right pr-6">Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((user) => {
                      const isCurrent = String(user.id) === String(currentUser?.id);
                      const isSelected = selectedIds.includes(user.id);

                      return (
                        <tr 
                          key={user.id} 
                          className={`transition-colors group cursor-pointer ${
                            isSelected ? 'bg-blue-50/30 hover:bg-blue-50/50' : 'hover:bg-slate-50/50'
                          }`}
                          onClick={() => openEditModal(user)}
                        >
                          <td className="text-center" onClick={(e) => e.stopPropagation()}>
                            {!isCurrent ? (
                              <button 
                                type="button" 
                                onClick={(e) => handleSelectRow(user.id, e)} 
                                className="text-slate-400 hover:text-enterprise-navy transition-all"
                              >
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4 text-blue-600 animate-in zoom-in-50 duration-200" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            ) : (
                              <div className="w-4 h-4" /> // Blank for currently logged-in user
                            )}
                          </td>
                          <td>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 font-black text-xs uppercase group-hover:bg-blue-600 group-hover:text-white transition-all shrink-0">
                                 {getInitials(user.full_name)}
                              </div>
                              <div>
                                 <div className="flex items-center gap-2">
                                   <p className="font-black text-enterprise-navy leading-tight">{user.full_name || user.email}</p>
                                   {isCurrent && (
                                     <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-100 text-[8px] font-black text-blue-600 uppercase tracking-wide">Вы</span>
                                   )}
                                 </div>
                                 <p className="text-[9px] text-slate-400 uppercase font-black mt-0.5 tracking-widest">ID: {user.id * 1000}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                             <div className="flex items-center gap-2">
                                <Shield className="w-3.5 h-3.5 text-blue-500" />
                                <span className="text-xs font-bold text-slate-600">{getRoleLabel(user.role)}</span>
                             </div>
                          </td>
                          <td><span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{getDepartment(user.role)}</span></td>
                          <td>
                             <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border bg-emerald-50 text-emerald-600 border-emerald-100">
                               Активен
                             </span>
                          </td>
                          <td className="text-xs text-slate-500 font-medium">{user.email}</td>
                          <td>
                             <div className="flex items-center justify-end gap-2 pr-4">
                                <button 
                                  onClick={(e) => { e.stopPropagation(); openEditModal(user); }}
                                  className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                                  title="Редактировать"
                                >
                                   <Pencil className="w-4 h-4" />
                                </button>
                                {!isCurrent ? (
                                  <button 
                                    onClick={(e) => openDeleteConfirm(user, e)}
                                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                                    title="Удалить"
                                  >
                                     <Trash2 className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <div className="w-8 h-8" />
                                )}
                             </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-20 text-center text-slate-400 text-xs font-bold uppercase tracking-wider">
                          Пользователи не найдены
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ROLES AND PERMISSIONS MATRIX TAB */}
      {currentTab === 'roles' && (
        !checkPermission(currentUser?.role, 'admin_roles') ?
          <AccessDenied 
            title="Доступ ограничен" 
            message="У вашей роли нет прав на настройку ролей и полномочий." 
          />
        :
          <div className="card overflow-hidden">
          <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
            <div>
              <h3 className="font-black text-sm text-enterprise-navy uppercase tracking-tight">Глобальная таблица разрешений</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Включение и отключение полномочий для основных ролей</p>
            </div>
            <div className="flex gap-2">
              <span className="flex items-center gap-1.5 text-[9px] font-black text-emerald-600 bg-emerald-50 border border-emerald-100 px-3 py-1 rounded-full uppercase tracking-wider">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 animate-pulse" /> Синк с базой активен
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th className="w-2/5">Разрешение / Операция</th>
                  <th className="w-1/5 text-center">Инициатор</th>
                  <th className="w-1/5 text-center">Согласующий</th>
                  <th className="w-1/5 text-center">Администратор</th>
                </tr>
              </thead>
              <tbody>
                {['Реестр проектов', 'Исполнение бюджета', 'Справочники', 'Администрирование'].map((cat) => {
                  const catItems = matrix.filter(p => p.category === cat);
                  return (
                    <React.Fragment key={cat}>
                      <tr className="bg-slate-50/70 border-y border-slate-100">
                        <td colSpan={4} className="py-2.5 px-4">
                          <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">{cat}</span>
                        </td>
                      </tr>
                      {catItems.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 px-4">
                            <div>
                              <p className="text-xs font-bold text-enterprise-navy">{p.name}</p>
                              <p className="text-[9px] text-slate-400 mt-0.5 uppercase tracking-wide font-mono">ID: {p.id}</p>
                            </div>
                          </td>
                          <td className="text-center">
                            <button
                              type="button"
                              onClick={() => handleTogglePermission(p.id, 'initiator')}
                              className="mx-auto flex items-center justify-center p-2 rounded-xl transition-all"
                            >
                              {p.initiator ? (
                                <ToggleRight className="w-8 h-8 text-blue-600 animate-in zoom-in-50 duration-200" />
                              ) : (
                                <ToggleLeft className="w-8 h-8 text-slate-300" />
                              )}
                            </button>
                          </td>
                          <td className="text-center">
                            <button
                              type="button"
                              onClick={() => handleTogglePermission(p.id, 'approver')}
                              className="mx-auto flex items-center justify-center p-2 rounded-xl transition-all"
                            >
                              {p.approver ? (
                                <ToggleRight className="w-8 h-8 text-blue-600 animate-in zoom-in-50 duration-200" />
                              ) : (
                                <ToggleLeft className="w-8 h-8 text-slate-300" />
                              )}
                            </button>
                          </td>
                          <td className="text-center">
                            <button
                              type="button"
                              onClick={() => handleTogglePermission(p.id, 'admin')}
                              className="mx-auto flex items-center justify-center p-2 rounded-xl transition-all"
                            >
                              {p.admin ? (
                                <ToggleRight className="w-8 h-8 text-blue-600 animate-in zoom-in-50 duration-200" />
                              ) : (
                                <ToggleLeft className="w-8 h-8 text-slate-300" />
                              )}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              Изменения вступают в силу немедленно после перезаписи полномочий.
            </span>
            <button
              onClick={handleSaveMatrix}
              disabled={savingMatrix}
              className="btn-primary flex items-center gap-2 px-8 py-3 shadow-lg shadow-blue-900/10"
            >
              {savingMatrix ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Сохранить матрицу прав</span>
            </button>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS MATRIX TAB */}
      {currentTab === 'notifications' && (
        <div className="card overflow-hidden">
          <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
            <div>
              <h3 className="font-black text-sm text-enterprise-navy uppercase tracking-tight">Матрица уведомлений</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Настройка каналов получения уведомлений для каждой роли</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            {loadingNotifications ? (
               <div className="p-12 flex justify-center"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>
            ) : (
               <table className="enterprise-table">
                 <thead>
                   <tr>
                     <th className="w-2/5">Событие</th>
                     <th className="w-1/5 text-center">Роль</th>
                     <th className="w-1/5 text-center">In-App (Система)</th>
                     <th className="w-1/5 text-center">Email</th>
                     <th className="w-1/5 text-center">Telegram</th>
                   </tr>
                 </thead>
                 <tbody>
                   {notificationMatrix.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 px-4">
                           <p className="text-xs font-bold text-enterprise-navy">{m.event_display}</p>
                           <p className="text-[9px] text-slate-400 uppercase tracking-widest font-mono mt-0.5">{m.event}</p>
                        </td>
                        <td className="text-center font-bold text-xs text-slate-600">{m.role_display}</td>
                        <td className="text-center">
                          <button onClick={() => handleToggleNotification(m.id, 'in_app')} className="p-2">
                             {m.in_app ? <ToggleRight className="w-8 h-8 text-blue-600" /> : <ToggleLeft className="w-8 h-8 text-slate-300" />}
                          </button>
                        </td>
                        <td className="text-center">
                          <button onClick={() => handleToggleNotification(m.id, 'email')} className="p-2">
                             {m.email ? <ToggleRight className="w-8 h-8 text-blue-600" /> : <ToggleLeft className="w-8 h-8 text-slate-300" />}
                          </button>
                        </td>
                        <td className="text-center">
                          <button onClick={() => handleToggleNotification(m.id, 'telegram')} className="p-2">
                             {m.telegram ? <ToggleRight className="w-8 h-8 text-blue-600" /> : <ToggleLeft className="w-8 h-8 text-slate-300" />}
                          </button>
                        </td>
                      </tr>
                   ))}
                 </tbody>
               </table>
            )}
          </div>
        </div>
      )}

      {/* SYSTEM CONFIGURATION SETTINGS TAB */}
      {currentTab === 'settings' && (
        !checkPermission(currentUser?.role, 'admin_settings') ?
          <AccessDenied 
            title="Доступ ограничен" 
            message="У вашей роли нет прав на изменение системных настроек." 
          />
        :
          <form id="settings-form" onSubmit={handleSaveSettings} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1. FINANCIAL LIMITS & GENERALS */}
            <div className="card p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-enterprise-navy uppercase tracking-tight">Финансовые лимиты</h3>
                    <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mt-0.5">Параметры бюджетирования</p>
                  </div>
                </div>
                <div className="h-px bg-slate-100" />
                
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Основная валюта учета</label>
                    <select
                      value={settings.currency}
                      onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none"
                    >
                      <option value="KZT">KZT (₸) — Казахстанский тенге</option>
                      <option value="USD">USD ($) — Доллар США</option>
                      <option value="EUR">EUR (€) — Евро</option>
                      <option value="RUB">RUB (₽) — Российский рубль</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ставка НДС по умолчанию (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={settings.vatRate}
                      onChange={(e) => setSettings({ ...settings, vatRate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Порог автосогласования (₸)</label>
                    <input
                      type="number"
                      min="0"
                      value={settings.autoApproveThreshold}
                      onChange={(e) => setSettings({ ...settings, autoApproveThreshold: parseInt(e.target.value) || 0 })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none"
                      required
                    />
                    <p className="text-[9px] text-slate-400 italic">Суммы договоров ниже этой величины одобряются системой автоматически.</p>
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t border-slate-100 text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                Влияет на расчет смет проектов
              </div>
            </div>

            {/* 2. SAMRUK-KAZYNA SYNC */}
            <div className="card p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Server className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-enterprise-navy uppercase tracking-tight">Синхронизация Самрук-Казына</h3>
                    <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mt-0.5">Внешние интеграции данных</p>
                  </div>
                </div>
                <div className="h-px bg-slate-100" />
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <div>
                      <p className="text-xs font-bold text-enterprise-navy">Автоматический импорт</p>
                      <p className="text-[9px] text-slate-400">Периодический опрос API реестра</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSettings({ ...settings, samrukSyncEnabled: !settings.samrukSyncEnabled })}
                      className="transition-all"
                    >
                      {settings.samrukSyncEnabled ? (
                        <ToggleRight className="w-8 h-8 text-blue-600" />
                      ) : (
                        <ToggleLeft className="w-8 h-8 text-slate-300" />
                      )}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Периодичность синхронизации</label>
                    <select
                      value={settings.syncFrequency}
                      onChange={(e) => setSettings({ ...settings, syncFrequency: e.target.value })}
                      disabled={!settings.samrukSyncEnabled}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none disabled:opacity-50"
                    >
                      <option value="6h">Каждые 6 часов</option>
                      <option value="12h">Каждые 12 часов</option>
                      <option value="daily">Раз в сутки (по умолчанию)</option>
                      <option value="weekly">Раз в неделю</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Адрес API реестра (URL)</label>
                    <input
                      type="url"
                      value={settings.syncUrl}
                      onChange={(e) => setSettings({ ...settings, syncUrl: e.target.value })}
                      disabled={!settings.samrukSyncEnabled}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none disabled:opacity-50"
                      required={settings.samrukSyncEnabled}
                    />
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncing}
                  className="w-full py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                >
                  {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>Запустить синхронизацию</span>
                </button>
                {syncLogs.length > 0 && (
                  <div className="p-3 bg-slate-900 text-slate-300 rounded-xl font-mono text-[9px] max-h-24 overflow-y-auto space-y-1 custom-scrollbar">
                    {syncLogs.map((log, i) => (
                      <p key={i} className="leading-normal">{log}</p>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3. SECURITY AND AUTHENTICATION */}
            <div className="card p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-enterprise-navy uppercase tracking-tight">Безопасность и Сессии</h3>
                    <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mt-0.5">Политика авторизации</p>
                  </div>
                </div>
                <div className="h-px bg-slate-100" />
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <div>
                      <p className="text-xs font-bold text-enterprise-navy">Двухфакторная авторизация</p>
                      <p className="text-[9px] text-slate-400">Требовать MFA при входе администратора</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSettings({ ...settings, mfaEnforced: !settings.mfaEnforced })}
                      className="transition-all"
                    >
                      {settings.mfaEnforced ? (
                        <ToggleRight className="w-8 h-8 text-blue-600" />
                      ) : (
                        <ToggleLeft className="w-8 h-8 text-slate-300" />
                      )}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Таймаут сессии неактивности</label>
                    <select
                      value={settings.sessionTimeout}
                      onChange={(e) => setSettings({ ...settings, sessionTimeout: parseInt(e.target.value) || 30 })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none"
                    >
                      <option value="15">15 минут</option>
                      <option value="30">30 минут (рекомендуется)</option>
                      <option value="60">60 минут (1 час)</option>
                      <option value="120">120 минут (2 часа)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Хранение логов аудита</label>
                    <select
                      value={settings.auditRetentionDays}
                      onChange={(e) => setSettings({ ...settings, auditRetentionDays: parseInt(e.target.value) || 90 })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none"
                    >
                      <option value="30">30 дней</option>
                      <option value="90">90 дней (рекомендуется)</option>
                      <option value="180">180 дней</option>
                      <option value="365">365 дней (1 год)</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t border-slate-100 text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                Соответствует стандартам ИБ ФНБ
              </div>
            </div>
          </div>

          <div className="card p-6 flex justify-between items-center">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              Для сохранения всех параметров нажмите кнопку «Сохранить системную конфигурацию».
            </span>
            <button
              type="submit"
              disabled={savingSettings}
              className="btn-primary flex items-center gap-2 px-8 py-3 shadow-lg shadow-blue-900/10"
            >
              {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Сохранить настройки</span>
            </button>
          </div>
        </form>
      )}

      {/* CREATE OR EDIT USER MODAL (for users tab) */}
      {isModalOpen && currentTab === 'users' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-100 animate-in slide-in-from-bottom-8 duration-300">
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-black text-lg text-enterprise-navy uppercase tracking-tight">
                  {modalMode === 'create' ? 'Добавить пользователя' : 'Редактировать профиль'}
                </h3>
                <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mt-0.5">
                  {modalMode === 'create' ? 'Регистрация новой учетной записи' : `Пользователь ID: ${selectedUser?.id * 1000}`}
                </p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-enterprise-navy rounded-xl hover:bg-slate-100 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-xs font-bold">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center gap-3 text-emerald-600 text-xs font-bold">
                  <Check className="w-5 h-5 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Имя</label>
                  <input 
                    type="text" 
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Например, Иван"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none placeholder:text-slate-300"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Фамилия</label>
                  <input 
                    type="text" 
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Например, Иванов"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none placeholder:text-slate-300"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Электронная почта (Логин)</label>
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@sk.kz"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none placeholder:text-slate-300"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Роль в системе</label>
                <select 
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none"
                >
                  <option value="INITIATOR">Инициатор проекта</option>
                  <option value="APPROVER">Утверждающий / Согласующий</option>
                  <option value="ADMIN">Администратор</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Пароль</label>
                  {modalMode === 'edit' && (
                    <span className="text-[9px] text-slate-400 uppercase font-black tracking-widest">Оставьте пустым для сохранения</span>
                  )}
                </div>
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={modalMode === 'create' ? "Минимум 6 символов" : "••••••••"}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:ring-2 focus:ring-blue-500/20 outline-none placeholder:text-slate-300"
                  required={modalMode === 'create'}
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100 mt-6">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-3 border border-slate-100 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-all"
                >
                  Отмена
                </button>
                <button 
                  type="submit"
                  disabled={submitting}
                  className="btn-primary px-8 py-3 flex items-center gap-2 shadow-lg shadow-blue-900/10"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{modalMode === 'create' ? 'Создать пользователя' : 'Сохранить'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SINGLE DELETE CONFIRMATION MODAL */}
      {isDeleteOpen && currentTab === 'users' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-100 animate-in slide-in-from-bottom-8 duration-300">
            <div className="p-6 text-center space-y-4">
              <div className="w-16 h-16 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-black text-lg text-enterprise-navy uppercase tracking-tight">Подтверждение удаления</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Вы уверены, что хотите удалить пользователя?</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left">
                <p className="text-xs font-black text-enterprise-navy">{userToDelete?.full_name}</p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{userToDelete?.email}</p>
                <p className="text-[9px] text-blue-600 font-black uppercase tracking-widest mt-2">Роль: {getRoleLabel(userToDelete?.role)}</p>
              </div>
              <p className="text-[10px] text-red-500 font-medium leading-relaxed">
                Это действие необратимо. Пользователь потеряет доступ к системе, и все его активные задачи по согласованию потребуют переназначения.
              </p>
              <div className="pt-4 flex items-center gap-3">
                <button 
                  onClick={() => setIsDeleteOpen(false)}
                  disabled={submitting}
                  className="flex-1 py-3 border border-slate-100 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-all"
                >
                  Отмена
                </button>
                <button 
                  onClick={handleDeleteConfirm}
                  disabled={submitting}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-red-600/10 flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Удалить</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BULK DELETE CONFIRMATION MODAL */}
      {isBulkDeleteOpen && currentTab === 'users' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-100 animate-in slide-in-from-bottom-8 duration-300">
            <div className="p-6 text-center space-y-4">
              <div className="w-16 h-16 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-black text-lg text-enterprise-navy uppercase tracking-tight">Групповое удаление</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Вы уверены, что хотите удалить {selectedIds.length} пользователей?</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left max-h-40 overflow-y-auto space-y-2 custom-scrollbar">
                {selectedUsersList.map(u => (
                  <div key={u.id} className="border-b border-slate-200/50 last:border-0 pb-1.5 last:pb-0">
                    <p className="text-xs font-black text-enterprise-navy leading-tight">{u.full_name}</p>
                    <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest">{u.email}</p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-red-500 font-medium leading-relaxed">
                Это действие удалит ВСЕХ выбранных пользователей навсегда. Их активные сессии будут мгновенно аннулированы.
              </p>
              <div className="pt-4 flex items-center gap-3">
                <button 
                  onClick={() => setIsBulkDeleteOpen(false)}
                  disabled={submitting}
                  className="flex-1 py-3 border border-slate-100 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-all"
                >
                  Отмена
                </button>
                <button 
                  onClick={handleBulkDelete}
                  disabled={submitting}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-red-600/10 flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Удалить всех ({selectedIds.length})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BULK ROLE UPDATE CONFIRMATION MODAL */}
      {isBulkRoleConfirmOpen && currentTab === 'users' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-100 animate-in slide-in-from-bottom-8 duration-300">
            <div className="p-6 text-center space-y-4">
              <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-2xl flex items-center justify-center mx-auto">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-black text-lg text-enterprise-navy uppercase tracking-tight">Изменение ролей</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Применить новую роль к {selectedIds.length} пользователям?</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left">
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Целевая роль:</p>
                <p className="text-xs font-black text-blue-600 uppercase tracking-widest mt-0.5">{getRoleLabel(bulkRoleValue)}</p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-3">Для кого изменится:</p>
                <div className="max-h-24 overflow-y-auto space-y-1.5 mt-1.5 custom-scrollbar">
                  {selectedUsersList.map(u => (
                    <p key={u.id} className="text-xs font-bold text-enterprise-navy">{u.full_name}</p>
                  ))}
                </div>
              </div>
              <div className="pt-4 flex items-center gap-3">
                <button 
                  onClick={() => setIsBulkRoleConfirmOpen(false)}
                  disabled={submitting}
                  className="flex-1 py-3 border border-slate-100 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-all"
                >
                  Отмена
                </button>
                <button 
                  onClick={handleBulkRoleUpdate}
                  disabled={submitting}
                  className="flex-1 btn-primary py-3 rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-600/10 flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Применить роль</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SYSTEM FEEDBACK TOAST */}
      {showToast && (
        <div className="fixed bottom-6 right-6 bg-enterprise-navy text-white px-6 py-4 rounded-2xl shadow-2xl border border-blue-900/30 flex items-center gap-3 z-50 animate-in slide-in-from-bottom-5 fade-in duration-300">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-black uppercase tracking-wider">Уведомление системы</p>
            <p className="text-[10px] text-slate-300 mt-0.5">{toastMsg}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsersPage;
