import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  TrendingUp, Wallet, Search, Filter, Download, 
  MoreVertical, Calendar, CreditCard, Loader2, Plus, 
  Trash2, Edit, FileText, CheckCircle, AlertTriangle, X, DollarSign,
  ChevronLeft, ChevronRight
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { cn } from '../lib/utils';
import { budgetService, projectService } from '../services/api';

const BudgetExecution: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'exec';

  const [stats, setStats] = useState<any>(null);
  const [facts, setFacts] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectFilter, setSelectedProjectFilter] = useState('');
  const [planFactSearchQuery, setPlanFactSearchQuery] = useState('');
  const [planFactPage, setPlanFactPage] = useState(1);
  const [planFactPageSize, setPlanFactPageSize] = useState(10);

  // Dropdown menus state
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedFactId, setSelectedFactId] = useState<number | null>(null);

  // Form states
  const [formProjectId, setFormProjectId] = useState('');
  const [formBudgetItemId, setFormBudgetItemId] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formBudgetItems, setFormBudgetItems] = useState<any[]>([]);

  // Feedback states
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const [statsRes, factsRes, projectsRes] = await Promise.all([
        budgetService.getStats(),
        budgetService.getFacts(),
        projectService.list()
      ]);
      setStats(statsRes.data);
      setFacts(factsRes.data);
      setProjects(projectsRes.data);
    } catch (error) {
      console.error('Error fetching budget data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [activeTab]);

  // Dynamic budget items loading in modal when project changes
  useEffect(() => {
    if (formProjectId) {
      budgetService.getBudget(formProjectId).then((res) => {
        setFormBudgetItems(res.data);
        if (res.data.length > 0 && modalMode === 'create') {
          setFormBudgetItemId(res.data[0].id.toString());
        }
      }).catch((err) => console.error('Error loading budget items:', err));
    } else {
      setFormBudgetItems([]);
      setFormBudgetItemId('');
    }
  }, [formProjectId]);

  // Reset pagination on search or page size change
  useEffect(() => {
    setPlanFactPage(1);
  }, [planFactSearchQuery, planFactPageSize]);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg(null);
    }, 4000);
  };

  const handleExportRegistry = async () => {
    try {
      const response = await budgetService.exportRegistry();
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'budget_registry_export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      triggerToast('Реестр транзакций успешно экспортирован в CSV!');
    } catch (error) {
      console.error('Export failed:', error);
      triggerToast('Не удалось экспортировать реестр.');
    }
  };

  const handleRequestRedistribution = async () => {
    try {
      const response = await budgetService.requestRedistribution();
      triggerToast(response.data.message);
    } catch (error) {
      console.error('Request failed:', error);
      triggerToast('Не удалось отправить запрос на перераспределение.');
    }
  };

  const handleDownloadInvoice = async (id: number) => {
    try {
      const response = await budgetService.downloadFact(id);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `invoice_${String(id).padStart(3, '0')}.txt`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      triggerToast(`Квитанция по транзакции #${id} успешно скачана!`);
    } catch (error) {
      console.error('Download failed:', error);
      triggerToast('Не удалось скачать файл квитанции.');
    }
  };

  const openCreateModal = () => {
    setModalMode('create');
    setSelectedFactId(null);
    setFormProjectId(projects.length > 0 ? projects[0].id.toString() : '');
    setFormBudgetItemId('');
    setFormAmount('');
    setFormDate(new Date().toISOString().substring(0, 10));
    setFormDescription('');
    setIsModalOpen(true);
  };

  const openEditModal = (fact: any) => {
    setModalMode('edit');
    setSelectedFactId(fact.id);
    setFormProjectId(fact.project_id ? fact.project_id.toString() : '');
    setFormBudgetItemId(fact.budget_item_id ? fact.budget_item_id.toString() : '');
    setFormAmount(fact.amount_raw ? fact.amount_raw.toString() : '');
    setFormDate(fact.date_raw || new Date().toISOString().substring(0, 10));
    setFormDescription(fact.description || '');
    setIsModalOpen(true);
    setActiveMenuId(null);
  };

  const handleDeleteFact = async (id: number) => {
    if (!window.confirm('Вы действительно хотите удалить эту транзакцию?')) return;
    try {
      await budgetService.deleteFact(id);
      triggerToast('Транзакция успешно удалена!');
      fetchAllData();
    } catch (error) {
      console.error('Delete failed:', error);
      triggerToast('Не удалось удалить транзакцию.');
    }
    setActiveMenuId(null);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formProjectId || !formAmount || !formDate) {
      alert('Заполните обязательные поля');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        project_id: parseInt(formProjectId),
        budget_item_id: formBudgetItemId ? parseInt(formBudgetItemId) : null,
        amount_actual: parseFloat(formAmount),
        transaction_date: formDate,
        description: formDescription
      };

      if (modalMode === 'create') {
        await budgetService.createFact(payload);
        triggerToast('Фактический расход успешно добавлен!');
      } else if (selectedFactId) {
        await budgetService.updateFact(selectedFactId, payload);
        triggerToast('Транзакция успешно отредактирована!');
      }
      setIsModalOpen(false);
      fetchAllData();
    } catch (error) {
      console.error('Save failed:', error);
      triggerToast('Не удалось сохранить данные.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !stats) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Загрузка финансовых данных...</p>
      </div>
    );
  }

  const formatM = (val: number) => {
    return `${(val / 1000000).toFixed(2)}M ₸`;
  };

  const formatRawKZT = (val: number) => {
    return `${int(val).toLocaleString('ru-RU')} ₸`;
  };

  function int(v: any) {
    return parseInt(v) || 0;
  }

  const cards = [
    { label: 'Общий бюджет', value: formatM(stats.total_budget), icon: DollarSign, color: 'text-blue-600 bg-blue-50' },
    { label: 'Оплачено (Факт)', value: formatM(stats.total_actual), icon: Wallet, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Зарезервировано', value: formatM(stats.total_reserved), icon: CreditCard, color: 'text-amber-600 bg-amber-50' },
    { label: 'Свободный остаток', value: formatM(stats.free_balance), icon: TrendingUp, color: 'text-purple-600 bg-purple-50' },
  ];

  // Client-side filtering of facts list
  const filteredFacts = facts.filter(f => {
    const matchesSearch = f.vendor.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          f.description.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          f.display_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          f.project_title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesProject = selectedProjectFilter === '' || f.project_id.toString() === selectedProjectFilter;
    return matchesSearch && matchesProject;
  });

  return (
    <div className="space-y-8 pb-12">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 bg-enterprise-navy text-white px-5 py-3.5 rounded-xl shadow-2xl flex items-center gap-3 z-50 animate-in slide-in-from-bottom duration-300">
          <CheckCircle className="w-5 h-5 text-emerald-400" />
          <span className="text-xs font-bold">{toastMsg}</span>
        </div>
      )}

      {/* Header section with tabs */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-enterprise-border pb-6">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-tight">Исполнение Бюджета ИТ</h1>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Детальный контроль финансовых потоков и освоения средств</p>
        </div>
        <div className="flex gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button 
            onClick={() => setSearchParams({})} 
            className={cn("px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all", activeTab === 'exec' ? "bg-white text-enterprise-navy shadow-sm" : "text-slate-500 hover:text-slate-800")}
          >
            Исполнение бюджета
          </button>
          <button 
            onClick={() => setSearchParams({ tab: 'facts' })} 
            className={cn("px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all", activeTab === 'facts' ? "bg-white text-enterprise-navy shadow-sm" : "text-slate-500 hover:text-slate-800")}
          >
            Ввод факт. расходов
          </button>
          <button 
            onClick={() => setSearchParams({ tab: 'plan-fact' })} 
            className={cn("px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all", activeTab === 'plan-fact' ? "bg-white text-enterprise-navy shadow-sm" : "text-slate-500 hover:text-slate-800")}
          >
            План / Факт
          </button>
        </div>
      </section>

      {/* RENDER VIEW ACCORDING TO THE ACTIVE TAB */}
      {activeTab === 'exec' && (
        <>
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {cards.map((stat, i) => (
              <div key={i} className="card p-6 flex items-start justify-between hover:shadow-md transition-shadow">
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
                  <p className="text-2xl font-black text-enterprise-navy mt-2 tracking-tight">{stat.value}</p>
                </div>
                <div className={`p-3 rounded-xl ${stat.color}`}>
                  <stat.icon className="w-6 h-6" />
                </div>
              </div>
            ))}
          </div>

          {/* Main Content Area */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 card p-6">
               <div className="flex items-center justify-between mb-8">
                 <h3 className="font-black text-xs text-enterprise-navy uppercase tracking-widest">Тренды освоения (План / Факт)</h3>
                 <div className="flex items-center gap-3">
                   <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400"><div className="w-2 h-2 bg-blue-600 rounded-full" /> План</div>
                   <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400"><div className="w-2 h-2 bg-emerald-500 rounded-full" /> Факт</div>
                 </div>
               </div>
               <div className="h-[300px]">
                 <ResponsiveContainer width="100%" height="100%">
                   <BarChart data={stats.monthly_trend}>
                     <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                     <XAxis dataKey="month" fontSize={10} axisLine={false} tickLine={false} />
                     <YAxis fontSize={10} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}M`} />
                     <Tooltip formatter={(value) => [`${value}M ₸`, '']} />
                     <Bar dataKey="plan" fill="#0055FF" radius={[4, 4, 0, 0]} barSize={30} />
                     <Bar dataKey="fact" fill="#10B981" radius={[4, 4, 0, 0]} barSize={30} />
                   </BarChart>
                 </ResponsiveContainer>
               </div>
            </div>

            <div className="lg:col-span-4 card p-6 flex flex-col justify-between">
               <div>
                 <h3 className="font-black text-xs text-enterprise-navy uppercase tracking-widest mb-6">Остаток по категориям</h3>
                 <div className="space-y-6">
                   {stats.category_distribution.map((cat: any, i: number) => {
                     const pct = Math.min(100, Math.round((cat.used / cat.total) * 100) || 0);
                     return (
                       <div key={i}>
                         <div className="flex justify-between text-[10px] font-bold mb-2">
                           <span className="text-enterprise-navy uppercase tracking-widest">{cat.name === 'Hardware' ? 'Оборудование' : cat.name === 'Software' ? 'Лицензии ПО' : cat.name === 'IT Services' ? 'IT Услуги' : 'Прочее'}</span>
                           <span className="text-slate-500">{pct}%</span>
                         </div>
                         <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className={cn("h-full", pct > 90 ? "bg-rose-500" : pct > 50 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${pct}%` }} />
                         </div>
                         <div className="flex justify-between text-[9px] text-slate-400 mt-1">
                            <span>{cat.used}M ₸ освоено</span>
                            <span>Лимит: {cat.total}M ₸</span>
                         </div>
                       </div>
                     );
                   })}
                 </div>
               </div>
               <button 
                 onClick={handleRequestRedistribution}
                 className="mt-8 btn-primary justify-center text-[10px] font-black uppercase tracking-widest py-3"
               >
                 Запросить перераспределение
               </button>
            </div>
          </div>

          {/* Transactions Table */}
          <section className="card !overflow-visible">
            <div className="px-6 py-4 border-b border-enterprise-border flex items-center justify-between">
              <h3 className="font-black text-xs text-enterprise-navy uppercase tracking-widest">Последние транзакции и счета</h3>
              <div className="flex items-center gap-3">
                 <button onClick={handleExportRegistry} className="btn-secondary py-1.5 text-[10px] font-bold uppercase tracking-wider">
                   <Download className="w-3.5 h-3.5" /> Экспорт реестра
                 </button>
              </div>
            </div>
            <div className="overflow-x-auto min-h-[260px]">
              <table className="enterprise-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Контрагент (Поставщик)</th>
                    <th>Назначение</th>
                    <th>Сумма (₸)</th>
                    <th>Дата платежа</th>
                    <th>Статус</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {stats.transactions.map((tx: any, i: number) => {
                    const isLastFew = i === stats.transactions.length - 1 && stats.transactions.length > 2;
                    return (
                      <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                        <td className="text-xs text-slate-400 font-mono font-bold">{tx.display_id || `TR-${tx.id}`}</td>
                        <td className="font-bold text-enterprise-navy">{tx.vendor}</td>
                        <td className="text-xs font-medium text-slate-600">{tx.type}</td>
                        <td className="font-black text-enterprise-navy">{int(tx.amount_raw || tx.amount).toLocaleString('ru-RU')}</td>
                        <td className="text-xs font-bold text-slate-500">{tx.date}</td>
                        <td>
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wide",
                            tx.status === 'Оплачено' ? "bg-emerald-50 text-emerald-600" :
                            tx.status === 'В процессе' ? "bg-blue-50 text-blue-600" : "bg-rose-50 text-rose-600"
                          )}>
                            {tx.status}
                          </span>
                        </td>
                        <td className="relative">
                          <button 
                            onClick={() => setActiveMenuId(activeMenuId === tx.id ? null : tx.id)}
                            className="text-slate-400 hover:text-enterprise-navy p-1 rounded-lg"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          {activeMenuId === tx.id && (
                            <div className={cn(
                              "absolute right-4 bg-white border border-slate-200 rounded-xl shadow-xl py-2 w-48 z-50 animate-in fade-in zoom-in-95 duration-100",
                              isLastFew ? "bottom-full top-auto mb-1" : "top-8 bottom-auto"
                            )}>
                              <button 
                                onClick={() => handleDownloadInvoice(tx.id)}
                                className="w-full text-left px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-enterprise-navy flex items-center gap-2"
                              >
                                <FileText className="w-3.5 h-3.5 text-blue-500" /> Скачать квитанцию
                              </button>
                              <button 
                                onClick={() => openEditModal(tx)}
                                className="w-full text-left px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-enterprise-navy flex items-center gap-2"
                              >
                                <Edit className="w-3.5 h-3.5 text-amber-500" /> Редактировать
                              </button>
                              <div className="h-px bg-slate-100 my-1" />
                              <button 
                                onClick={() => handleDeleteFact(tx.id)}
                                className="w-full text-left px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Удалить
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {activeTab === 'facts' && (
        <>
          {/* Top Info Header */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="card p-6 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Общие фактические расходы</p>
                <p className="text-3xl font-black text-enterprise-navy mt-1 tracking-tight">{formatRawKZT(stats.total_actual)}</p>
              </div>
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                <Wallet className="w-6 h-6" />
              </div>
            </div>
            <div className="card p-6 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Свободный остаток бюджета</p>
                <p className="text-3xl font-black text-enterprise-navy mt-1 tracking-tight">{formatRawKZT(stats.free_balance)}</p>
              </div>
              <div className="p-3 bg-purple-50 rounded-xl text-purple-600">
                <TrendingUp className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Facts list section */}
          <div className="card !overflow-visible">
            <div className="p-6 border-b border-enterprise-border flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="font-black text-xs text-enterprise-navy uppercase tracking-widest">Реестр фактических затрат</h3>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Поиск по поставщику, ID..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none w-60 shadow-sm"
                  />
                </div>
                <select 
                  value={selectedProjectFilter}
                  onChange={(e) => setSelectedProjectFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm"
                >
                  <option value="">Все проекты</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.unique_code} - {p.title}</option>
                  ))}
                </select>
                <button 
                  onClick={openCreateModal}
                  className="btn-primary py-2 text-xs font-bold uppercase tracking-wider"
                >
                  <Plus className="w-4 h-4" /> Добавить факт. расход
                </button>
              </div>
            </div>

            <div className="overflow-x-auto min-h-[260px]">
              <table className="enterprise-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Проект</th>
                    <th>Поставщик (Контрагент)</th>
                    <th>Статья бюджета</th>
                    <th>Сумма (₸)</th>
                    <th>Дата платежа</th>
                    <th>Описание</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFacts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-xs font-bold text-slate-400 uppercase tracking-wider">Транзакции не найдены</td>
                    </tr>
                  ) : (
                    filteredFacts.map((fact, idx) => {
                      const isLastFew = idx === filteredFacts.length - 1 && filteredFacts.length > 2;
                      return (
                        <tr key={fact.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="text-xs text-slate-400 font-mono font-bold">{fact.display_id || `TR-${fact.id}`}</td>
                          <td>
                            <div className="text-xs font-black text-enterprise-navy">{fact.project_code}</div>
                            <div className="text-[10px] font-bold text-slate-400 truncate max-w-xs">{fact.project_title}</div>
                          </td>
                          <td className="font-bold text-enterprise-navy">{fact.vendor}</td>
                          <td className="text-xs font-medium text-slate-600">{fact.budget_item_name}</td>
                          <td className="font-black text-enterprise-navy">{formatRawKZT(fact.amount_raw)}</td>
                          <td className="text-xs font-bold text-slate-500">{fact.date}</td>
                          <td className="text-xs text-slate-500 italic truncate max-w-xs">{fact.description || '—'}</td>
                          <td className="relative">
                            <button 
                              onClick={() => setActiveMenuId(activeMenuId === fact.id ? null : fact.id)}
                              className="text-slate-400 hover:text-enterprise-navy p-1 rounded-lg"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            {activeMenuId === fact.id && (
                              <div className={cn(
                                "absolute right-4 bg-white border border-slate-200 rounded-xl shadow-xl py-2 w-48 z-50 animate-in fade-in zoom-in-95 duration-100",
                                isLastFew ? "bottom-full top-auto mb-1" : "top-8 bottom-auto"
                              )}>
                                <button 
                                  onClick={() => handleDownloadInvoice(fact.id)}
                                  className="w-full text-left px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-enterprise-navy flex items-center gap-2"
                                >
                                  <FileText className="w-3.5 h-3.5 text-blue-500" /> Скачать квитанцию
                                </button>
                                <button 
                                  onClick={() => openEditModal(fact)}
                                  className="w-full text-left px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-enterprise-navy flex items-center gap-2"
                                >
                                  <Edit className="w-3.5 h-3.5 text-amber-500" /> Редактировать
                                </button>
                                <div className="h-px bg-slate-100 my-1" />
                                <button 
                                  onClick={() => handleDeleteFact(fact.id)}
                                  className="w-full text-left px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Удалить
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'plan-fact' && (() => {
        const filteredPlanFactProjects = projects.filter(p => {
          const query = planFactSearchQuery.toLowerCase();
          return (p.title || '').toLowerCase().includes(query) || (p.unique_code || '').toLowerCase().includes(query);
        });
        const totalPlanFactPages = Math.ceil(filteredPlanFactProjects.length / planFactPageSize) || 1;
        const currentPlanFactPage = Math.min(planFactPage, totalPlanFactPages);
        const startIndex = (currentPlanFactPage - 1) * planFactPageSize;
        const endIndex = Math.min(startIndex + planFactPageSize, filteredPlanFactProjects.length);
        const paginatedProjects = filteredPlanFactProjects.slice(startIndex, startIndex + planFactPageSize);

        return (
          <section className="card !overflow-visible">
            <div className="px-6 py-4 border-b border-enterprise-border flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="font-black text-xs text-enterprise-navy uppercase tracking-widest">Анализ исполнения по проектам</h3>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Поиск по названию или коду..." 
                    value={planFactSearchQuery}
                    onChange={(e) => setPlanFactSearchQuery(e.target.value)}
                    className="pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none w-60 shadow-sm"
                  />
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="enterprise-table">
                <thead>
                  <tr>
                    <th>Код</th>
                    <th>Название проекта</th>
                    <th>План / Бюджет (₸)</th>
                    <th>Факт / Освоено (₸)</th>
                    <th>Зарезервировано (₸)</th>
                    <th>Остаток (₸)</th>
                    <th>Освоение (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedProjects.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-xs font-bold text-slate-400 uppercase tracking-wider">Проекты не найдены</td>
                    </tr>
                  ) : (
                    paginatedProjects.map((p, idx) => {
                      const planned = float(p.total_budget);
                      const isReview = p.status === 'IN_REVIEW';
                      
                      // Dynamically count fact for this project from facts list
                      const projectFact = facts
                        .filter(f => f.project_id === p.id)
                        .reduce((sum, f) => sum + float(f.amount_raw), 0);
                      
                      const reserved = isReview ? planned : 0;
                      const free = Math.max(0, planned - projectFact - reserved);
                      const pct = planned > 0 ? Math.min(100, Math.round((projectFact / planned) * 100)) : 0;

                      return (
                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                          <td className="font-mono text-xs font-bold text-slate-400">{p.unique_code}</td>
                          <td>
                            <Link to={`/projects/${p.id}`} className="font-bold text-enterprise-navy hover:text-blue-600">
                              {p.title}
                            </Link>
                            <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{p.project_type}</div>
                          </td>
                          <td className="font-bold text-enterprise-navy">{int(planned).toLocaleString('ru-RU')}</td>
                          <td className="font-bold text-emerald-600">{int(projectFact).toLocaleString('ru-RU')}</td>
                          <td className="font-bold text-amber-500">{int(reserved).toLocaleString('ru-RU')}</td>
                          <td className="font-bold text-purple-600">{int(free).toLocaleString('ru-RU')}</td>
                          <td>
                            <div className="flex items-center gap-2">
                              <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                              </div>
                              <span className="text-[10px] font-black text-enterprise-navy">{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            
            {/* Footer / Pagination */}
            {filteredPlanFactProjects.length > 0 && (
              <div className="px-6 py-4 bg-slate-50/50 border-t border-enterprise-border flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  <div>
                    Показано <span className="text-enterprise-navy font-black">{startIndex + 1} - {endIndex}</span> из <span className="text-enterprise-navy font-black">{filteredPlanFactProjects.length}</span> проектов
                  </div>
                  <div className="w-px h-4 bg-slate-200 hidden sm:block" />
                  <div className="flex items-center gap-2">
                    <span>Показывать по:</span>
                    <select
                      value={planFactPageSize}
                      onChange={(e) => {
                        setPlanFactPageSize(Number(e.target.value));
                        setPlanFactPage(1);
                      }}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-black text-enterprise-navy outline-none focus:border-blue-500 transition-all cursor-pointer"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </div>
                </div>
                
                <div className="flex items-center gap-1">
                  <button 
                    onClick={() => setPlanFactPage(prev => Math.max(prev - 1, 1))}
                    className="p-2 text-slate-400 hover:text-enterprise-navy disabled:opacity-30 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    disabled={currentPlanFactPage === 1}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  
                  <div className="flex items-center gap-1">
                     {Array.from({ length: totalPlanFactPages }, (_, idx) => idx + 1).map((page) => {
                       if (totalPlanFactPages > 6 && Math.abs(currentPlanFactPage - page) > 1 && page !== 1 && page !== totalPlanFactPages) {
                         if (page === 2 || page === totalPlanFactPages - 1) {
                           return <span key={page} className="px-1 text-slate-300">...</span>;
                         }
                         return null;
                       }
                       return (
                         <button
                           key={page}
                           onClick={() => setPlanFactPage(page)}
                           className={`w-8 h-8 rounded-lg text-[10px] font-black transition-all ${
                             currentPlanFactPage === page 
                               ? 'bg-enterprise-navy text-white shadow-md shadow-slate-900/10' 
                               : 'text-slate-400 hover:text-enterprise-navy hover:bg-slate-100'
                           }`}
                         >
                           {page}
                         </button>
                       );
                     })}
                  </div>
                  
                  <button 
                    onClick={() => setPlanFactPage(prev => Math.min(prev + 1, totalPlanFactPages))}
                    className="p-2 text-slate-400 hover:text-enterprise-navy disabled:opacity-30 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    disabled={currentPlanFactPage === totalPlanFactPages}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {/* Manual expense input MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl w-full max-w-xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-black text-md text-enterprise-navy uppercase tracking-tight">
                {modalMode === 'create' ? '+ Добавление фактического расхода' : '📝 Редактирование транзакции'}
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-enterprise-navy p-1.5 bg-white border border-slate-200 rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2.5">ИТ Проект <span className="text-rose-500">*</span></label>
                  <select 
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    disabled={modalMode === 'edit'}
                    className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm disabled:bg-slate-50 disabled:text-slate-400"
                  >
                    <option value="">Выберите проект...</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.unique_code} — {p.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2.5">Статья затрат (бюджет)</label>
                  <select 
                    value={formBudgetItemId}
                    onChange={(e) => setFormBudgetItemId(e.target.value)}
                    className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm"
                  >
                    <option value="">Без привязки (Прочее)</option>
                    {formBudgetItems.map((bi) => (
                      <option key={bi.id} value={bi.id}>{bi.tru_code} ({catRU(bi.category)}) — {int(bi.total_amount).toLocaleString()} ₸</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2.5">Фактическая сумма (₸) <span className="text-rose-500">*</span></label>
                  <input 
                    type="number"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="Введите сумму в тенге..."
                    className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2.5">Дата проведения платежа <span className="text-rose-500">*</span></label>
                  <div className="relative">
                    <Calendar className="absolute right-3.5 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
                    <input 
                      type="date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full p-3 pr-10 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2.5">Назначение платежа / Комментарий</label>
                <textarea 
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Опишите назначение фактического расхода..."
                  className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn-secondary text-[10px] font-black uppercase tracking-widest px-6"
                >
                  Отмена
                </button>
                <button 
                  type="submit"
                  disabled={submitting}
                  className="btn-primary text-[10px] font-black uppercase tracking-widest px-6"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Сохранение...
                    </>
                  ) : 'Сохранить платеж'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

function float(v: any) {
  return parseFloat(v) || 0.0;
}

function catRU(cat: string) {
  switch (cat) {
    case 'Hardware': return 'Оборудование';
    case 'Software': return 'ПО';
    case 'IT Services': return 'Услуги';
    default: return 'Прочее';
  }
}

export default BudgetExecution;
