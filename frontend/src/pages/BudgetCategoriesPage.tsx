import React, { useState, useEffect } from 'react';
import { 
  LayoutGrid, Search, Plus, Filter, MoreVertical, 
  CheckCircle2, X, Edit2, Trash2, ShieldAlert,
  ArrowUpRight, ArrowDownRight, Layers, HelpCircle, FileText,
  ChevronLeft, ChevronRight
} from 'lucide-react';
import { cn } from '../lib/utils';

interface BudgetCategory {
  id: number;
  code: string;
  name: string;
  type: 'CAPEX' | 'OPEX';
  description: string;
  amortizationYears?: number; // Only for CAPEX (intangible/tangible assets)
  vatRate: number; // default 12% in Kazakhstan
  isActive: boolean;
  projectsCount: number;
}

const DEFAULT_BUDGET_CATEGORIES: BudgetCategory[] = [
  // CAPEX
  {
    id: 1,
    code: "CAP-HW-SRV",
    name: "Приобретение серверного оборудования (СХД / Вычислительные узлы)",
    type: "CAPEX",
    description: "Затраты на закупку серверных шкафов, дисковых массивов, блейд-систем и серверных платформ для ЦОД.",
    amortizationYears: 5,
    vatRate: 12,
    isActive: true,
    projectsCount: 4
  },
  {
    id: 2,
    code: "CAP-SW-LIC",
    name: "Приобретение бессрочных лицензий на ПО (ERP / СУБД / ОС)",
    type: "CAPEX",
    description: "Капитальные затраты на покупку корпоративного программного обеспечения в собственность холдинга.",
    amortizationYears: 7,
    vatRate: 12,
    isActive: true,
    projectsCount: 8
  },
  {
    id: 3,
    code: "CAP-DEV-IS",
    name: "Собственная разработка и модернизация информационных систем (НМА)",
    type: "CAPEX",
    description: "Капитализируемые расходы на оплату труда разработчиков и подрядчиков при создании уникальных цифровых платформ.",
    amortizationYears: 5,
    vatRate: 12,
    isActive: true,
    projectsCount: 6
  },
  {
    id: 4,
    code: "CAP-SEC-HW",
    name: "Закупка аппаратных средств информационной безопасности",
    type: "CAPEX",
    description: "Межсетевые экраны, криптошлюзы, устройства предотвращения вторжений (IPS/IDS).",
    amortizationYears: 3,
    vatRate: 12,
    isActive: true,
    projectsCount: 2
  },
  // OPEX
  {
    id: 5,
    code: "OPX-SUP-HW",
    name: "Техническая поддержка и сервисное обслуживание ИТ-оборудования",
    type: "OPEX",
    description: "Сервисные контракты с вендорами уровня SmartNet Cisco, HPE Pointnext, IBM Support для бесперебойной работы железа.",
    vatRate: 12,
    isActive: true,
    projectsCount: 11
  },
  {
    id: 6,
    code: "OPX-SUP-SW",
    name: "Подписка на обновления ПО и техническая поддержка софта",
    type: "OPEX",
    description: "Регулярные отчисления за обновление антивирусных баз, продление лицензий по подписке (Office 365, Salesforce).",
    vatRate: 12,
    isActive: true,
    projectsCount: 15
  },
  {
    id: 7,
    code: "OPX-CLOUD-IAAS",
    name: "Аренда вычислительных ресурсов и облачных сервисов (IaaS / SaaS)",
    type: "OPEX",
    description: "Ежемесячные затраты на облако Казтелеком, Azure, AWS, аренду виртуальных серверов и резервных ЦОД.",
    vatRate: 12,
    isActive: true,
    projectsCount: 5
  },
  {
    id: 8,
    code: "OPX-NET-CON",
    name: "Аренда каналов связи, VPN и услуг доступа в Интернет",
    type: "OPEX",
    description: "Оплата выделенных оптических каналов, магистрального интернета, каналов SD-WAN между филиалами группы.",
    vatRate: 12,
    isActive: true,
    projectsCount: 7
  },
  {
    id: 9,
    code: "OPX-CON-ARCH",
    name: "Консалтинговые услуги, ИТ-аудит и проектирование архитектуры",
    type: "OPEX",
    description: "Услуги ИТ-консультантов по оптимизации процессов, оценке уровня зрелости ИБ и разработке ИТ-стратегии.",
    vatRate: 12,
    isActive: true,
    projectsCount: 3
  },
  {
    id: 10,
    code: "OPX-EDU-CERT",
    name: "Обучение, повышение квалификации и сертификация персонала",
    type: "OPEX",
    description: "Курсы для ИТ-специалистов по администрированию СУБД, проектному управлению (PMP), ИБ-сертификатам (CISA, CISSP).",
    vatRate: 12,
    isActive: false,
    projectsCount: 0
  }
];

const BudgetCategoriesPage: React.FC = () => {
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<'ALL' | 'CAPEX' | 'OPEX'>('ALL');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Reset pagination on search/filters
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedType, pageSize]);
  
  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  // Form Fields
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState<'CAPEX' | 'OPEX'>('CAPEX');
  const [formDescription, setFormDescription] = useState('');
  const [formAmortization, setFormAmortization] = useState<number>(5);
  const [formVatRate, setFormVatRate] = useState<number>(12);
  const [formIsActive, setFormIsActive] = useState(true);

  // UI state
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  useEffect(() => {
    // Load standard categories on mount
    const saved = localStorage.getItem('gosplan_budget_categories');
    if (saved) {
      setCategories(JSON.parse(saved));
    } else {
      setCategories(DEFAULT_BUDGET_CATEGORIES);
      localStorage.setItem('gosplan_budget_categories', JSON.stringify(DEFAULT_BUDGET_CATEGORIES));
    }
  }, []);

  const saveToLocalStorage = (data: BudgetCategory[]) => {
    setCategories(data);
    localStorage.setItem('gosplan_budget_categories', JSON.stringify(data));
  };

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const openCreateModal = () => {
    setModalMode('create');
    setSelectedCategoryId(null);
    setFormCode(`BC-${formType === 'CAPEX' ? 'CAP' : 'OPX'}-${Math.floor(100 + Math.random() * 900)}`);
    setFormName('');
    setFormType('CAPEX');
    setFormDescription('');
    setFormAmortization(5);
    setFormVatRate(12);
    setFormIsActive(true);
    setModalOpen(true);
    setActiveMenuId(null);
  };

  const openEditModal = (cat: BudgetCategory) => {
    setModalMode('edit');
    setSelectedCategoryId(cat.id);
    setFormCode(cat.code);
    setFormName(cat.name);
    setFormType(cat.type);
    setFormDescription(cat.description);
    setFormAmortization(cat.amortizationYears || 5);
    setFormVatRate(cat.vatRate);
    setFormIsActive(cat.isActive);
    setModalOpen(true);
    setActiveMenuId(null);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCode.trim() || !formName.trim()) {
      triggerToast('Код и наименование статьи обязательны для заполнения!');
      return;
    }

    if (modalMode === 'create') {
      const newCat: BudgetCategory = {
        id: Date.now(),
        code: formCode.trim().toUpperCase(),
        name: formName.trim(),
        type: formType,
        description: formDescription.trim(),
        amortizationYears: formType === 'CAPEX' ? formAmortization : undefined,
        vatRate: formVatRate,
        isActive: formIsActive,
        projectsCount: 0
      };
      const updated = [...categories, newCat];
      saveToLocalStorage(updated);
      triggerToast(`Статья бюджета "${newCat.code}" создана.`);
    } else if (selectedCategoryId) {
      const updated = categories.map(cat => {
        if (cat.id === selectedCategoryId) {
          return {
            ...cat,
            code: formCode.trim().toUpperCase(),
            name: formName.trim(),
            type: formType,
            description: formDescription.trim(),
            amortizationYears: formType === 'CAPEX' ? formAmortization : undefined,
            vatRate: formVatRate,
            isActive: formIsActive
          };
        }
        return cat;
      });
      saveToLocalStorage(updated);
      triggerToast('Изменения успешно сохранены.');
    }
    setModalOpen(false);
  };

  const handleDeleteCategory = (id: number) => {
    const target = categories.find(c => c.id === id);
    if (target && target.projectsCount > 0) {
      triggerToast('Невозможно удалить статью, так как по ней распределены лимиты проектов!');
      setDeleteConfirmId(null);
      return;
    }
    const updated = categories.filter(c => c.id !== id);
    saveToLocalStorage(updated);
    triggerToast('Статья бюджета удалена.');
    setDeleteConfirmId(null);
  };

  // Filter categories
  const filteredCategories = categories.filter(cat => {
    const matchesSearch = 
      cat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cat.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cat.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesType = selectedType === 'ALL' || cat.type === selectedType;

    return matchesSearch && matchesType;
  });

  // Pagination calculations
  const totalItems = filteredCategories.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedCategories = filteredCategories.slice(startIndex, endIndex);

  const totalCapex = categories.filter(c => c.type === 'CAPEX').length;
  const totalOpex = categories.filter(c => c.type === 'OPEX').length;
  const totalProjectsAllocated = categories.reduce((sum, c) => sum + c.projectsCount, 0);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-700">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 bg-enterprise-navy text-white px-5 py-3.5 rounded-xl shadow-2xl flex items-center gap-3 z-50 animate-in slide-in-from-bottom duration-300">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <span className="text-xs font-bold">{toastMsg}</span>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-slate-100 animate-in zoom-in duration-200">
            <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mb-4">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-black text-enterprise-navy uppercase tracking-wider mb-2">Удалить статью?</h3>
            <p className="text-xs text-slate-500 leading-relaxed mb-6 font-medium">Вы уверены, что хотите стереть эту статью бюджета из системы? Данное действие сотрет справочные данные.</p>
            <div className="flex gap-2">
              <button 
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 text-xs font-black text-slate-400 hover:bg-slate-50 rounded-xl uppercase tracking-wider transition-colors"
              >
                Отмена
              </button>
              <button 
                onClick={() => handleDeleteCategory(deleteConfirmId)}
                className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl font-black text-xs uppercase tracking-wider hover:bg-rose-700 transition-colors shadow-lg shadow-rose-200"
              >
                Стереть
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-enterprise-border pb-6">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-tight">Категории бюджета (Инвест-План)</h1>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Классификатор инвестиционных и операционных расходов ИТ</p>
        </div>
        <button 
          onClick={openCreateModal}
          className="btn-primary flex items-center gap-2 px-6 shadow-lg shadow-blue-900/10"
        >
          <Plus className="w-4 h-4" /> Создать статью
        </button>
      </div>

      {/* Dashboard Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card p-6 bg-gradient-to-br from-white to-slate-50 border-slate-100 flex items-center gap-5 shadow-sm hover:shadow-md transition-all">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center shadow-inner">
            <ArrowUpRight className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Капитальные вложения (CAPEX)</p>
            <h3 className="text-lg font-black text-enterprise-navy leading-none">{totalCapex} <span className="text-slate-400 font-medium text-xs">категорий</span></h3>
          </div>
        </div>

        <div className="card p-6 bg-gradient-to-br from-white to-slate-50 border-slate-100 flex items-center gap-5 shadow-sm hover:shadow-md transition-all">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center shadow-inner">
            <ArrowDownRight className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Операционные затраты (OPEX)</p>
            <h3 className="text-lg font-black text-enterprise-navy leading-none">{totalOpex} <span className="text-slate-400 font-medium text-xs">категорий</span></h3>
          </div>
        </div>

        <div className="card p-6 bg-gradient-to-br from-white to-slate-50 border-slate-100 flex items-center gap-5 shadow-sm hover:shadow-md transition-all">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shadow-inner">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Связанных проектов</p>
            <h3 className="text-lg font-black text-enterprise-navy leading-none">{totalProjectsAllocated} <span className="text-slate-400 font-medium text-xs">активных планов</span></h3>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Search */}
        <div className="md:col-span-8 relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Быстрый поиск по названию статьи, коду или ключевым словам..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm placeholder:text-slate-400"
          />
        </div>

        {/* Filter Type */}
        <div className="md:col-span-4 relative">
          <select 
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as any)}
            className="w-full px-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy outline-none shadow-sm focus:ring-2 focus:ring-blue-500/20 appearance-none cursor-pointer"
          >
            <option value="ALL">Все типы затрат (CAPEX & OPEX)</option>
            <option value="CAPEX">Капитальные вложения (CAPEX)</option>
            <option value="OPEX">Операционные расходы (OPEX)</option>
          </select>
          <Filter className="w-3.5 h-3.5 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
      </div>

      {/* Main List */}
      <div className="space-y-4">
        {filteredCategories.length === 0 ? (
          <div className="card p-12 text-center flex flex-col items-center justify-center space-y-4">
            <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center text-slate-400">
              <LayoutGrid className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-black text-enterprise-navy uppercase tracking-wider">Ничего не найдено</h4>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Категории по вашему запросу отсутствуют</p>
            </div>
            <button onClick={openCreateModal} className="btn-primary py-2 px-4 text-[10px] font-black uppercase tracking-wider">Добавить статью</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {paginatedCategories.map((cat) => (
              <div 
                key={cat.id} 
                className={cn(
                  "card p-6 border-slate-100 hover:border-blue-500/30 hover:shadow-xl transition-all group relative overflow-visible bg-white",
                  !cat.isActive && "opacity-75 bg-slate-50/50"
                )}
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex items-start gap-4">
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner shrink-0 mt-1",
                      cat.type === 'CAPEX' 
                        ? "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white" 
                        : "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white"
                    )}>
                      <LayoutGrid className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-black text-enterprise-navy uppercase tracking-wider bg-slate-100/70 px-2 py-0.5 rounded-lg border border-slate-200/55">
                          {cat.code}
                        </span>
                        <span className={cn(
                          "px-2.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border",
                          cat.type === 'CAPEX' 
                            ? "bg-blue-50 text-blue-600 border-blue-100" 
                            : "bg-indigo-50 text-indigo-600 border-indigo-100"
                        )}>
                          {cat.type}
                        </span>
                        {!cat.isActive && (
                          <span className="px-2 py-0.5 rounded text-[8px] font-black bg-rose-50 text-rose-600 border border-rose-100 uppercase tracking-widest">
                            Блок
                          </span>
                        )}
                      </div>
                      
                      <h3 className="text-xs font-black text-enterprise-navy uppercase tracking-tight mt-2.5 leading-snug group-hover:text-blue-600 transition-colors">
                        {cat.name}
                      </h3>
                      
                      <p className="text-[10.5px] text-slate-400 font-medium leading-relaxed mt-2 max-w-3xl">
                        {cat.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 pt-3 border-t border-slate-100/50">
                        {cat.type === 'CAPEX' && (
                          <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                            <HelpCircle className="w-3.5 h-3.5 text-slate-400" /> Амортизация: <span className="text-enterprise-navy font-black">{cat.amortizationYears} лет</span>
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                          <FileText className="w-3.5 h-3.5 text-slate-400" /> НДС РК: <span className="text-enterprise-navy font-black">{cat.vatRate}%</span>
                        </div>
                        <div className="w-1 h-1 bg-slate-200 rounded-full" />
                        <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                          Распределено проектов: <span className="text-blue-600 font-black">{cat.projectsCount}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions Dropdown */}
                  <div className="relative self-start md:self-auto shrink-0">
                    <button 
                      onClick={() => setActiveMenuId(activeMenuId === cat.id ? null : cat.id)}
                      className="p-2 text-slate-400 hover:text-blue-600 rounded-xl hover:bg-slate-50 transition-colors"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {activeMenuId === cat.id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setActiveMenuId(null)} />
                        <div className="absolute right-0 top-full mt-1 w-40 bg-white border border-slate-100 rounded-xl shadow-xl z-20 py-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                          <button 
                            onClick={() => openEditModal(cat)}
                            className="w-full text-left px-4 py-2.5 text-[10px] font-black text-enterprise-navy uppercase tracking-wider hover:bg-slate-50 flex items-center gap-2 transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-blue-600" /> Изменить статью
                          </button>
                          <button 
                            onClick={() => { setDeleteConfirmId(cat.id); setActiveMenuId(null); }}
                            className="w-full text-left px-4 py-2.5 text-[10px] font-black text-rose-600 uppercase tracking-wider hover:bg-rose-50/50 flex items-center gap-2 transition-colors border-t border-slate-50"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" /> Удалить статью
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-6 py-4 bg-slate-50/50 border border-slate-100 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              <div>
                Показано <span className="text-enterprise-navy font-black">{totalItems > 0 ? startIndex + 1 : 0} - {endIndex}</span> из <span className="text-enterprise-navy font-black">{totalItems}</span> статей бюджета
              </div>
              <div className="w-px h-4 bg-slate-200 hidden sm:block" />
              <div className="flex items-center gap-2">
                <span>Строк на странице:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-black text-enterprise-navy outline-none focus:border-blue-500 transition-all cursor-pointer"
                >
                  <option value={3}>3 строки</option>
                  <option value={5}>5 строк</option>
                  <option value={10}>10 строк</option>
                  <option value={20}>20 строк</option>
                </select>
              </div>
            </div>
            
            <div className="flex items-center gap-1">
              <button 
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                className="p-2 text-slate-400 hover:text-enterprise-navy disabled:opacity-30 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                disabled={currentPage === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              
              <div className="flex items-center gap-1">
                 {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                   <button
                     key={page}
                     onClick={() => setCurrentPage(page)}
                     className={`w-7 h-7 rounded-lg text-[10px] font-black transition-all ${
                       currentPage === page 
                         ? 'bg-blue-600 text-white shadow-md shadow-slate-900/10' 
                         : 'text-slate-400 hover:text-enterprise-navy hover:bg-slate-100'
                     }`}
                   >
                     {page}
                   </button>
                 ))}
              </div>
              
              <button 
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                className="p-2 text-slate-400 hover:text-enterprise-navy disabled:opacity-30 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                disabled={currentPage === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-enterprise-navy/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg p-8 shadow-2xl border border-slate-100 animate-in zoom-in duration-300 relative overflow-hidden">
            <button 
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-enterprise-navy transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            
            <h2 className="text-lg font-black text-enterprise-navy uppercase tracking-widest mb-6">
              {modalMode === 'create' ? 'Новая статья бюджета' : 'Редактировать статью'}
            </h2>
            
            <form onSubmit={handleSaveCategory} className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Тип расходов</label>
                  <select
                    value={formType}
                    onChange={(e) => {
                      const nextType = e.target.value as 'CAPEX' | 'OPEX';
                      setFormType(nextType);
                      // Update code prefix based on type
                      setFormCode(`BC-${nextType === 'CAPEX' ? 'CAP' : 'OPX'}-${Math.floor(100 + Math.random() * 900)}`);
                    }}
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none appearance-none cursor-pointer"
                  >
                    <option value="CAPEX">Капитальный (CAPEX)</option>
                    <option value="OPEX">Операционный (OPEX)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Код статьи</label>
                  <input 
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                    placeholder="CAP-HW-SRV"
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-black tracking-widest focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Наименование статьи расходов</label>
                <textarea 
                  rows={2}
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Закупка лицензий на операционные системы..."
                  className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Ставка НДС в РК (%)</label>
                  <input 
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={formVatRate}
                    onChange={(e) => setFormVatRate(Number(e.target.value))}
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none"
                  />
                </div>
                {formType === 'CAPEX' ? (
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Срок амортизации (лет)</label>
                    <select
                      value={formAmortization}
                      onChange={(e) => setFormAmortization(Number(e.target.value))}
                      className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none appearance-none cursor-pointer"
                    >
                      <option value={3}>3 года (Короткий цикл / АО)</option>
                      <option value={5}>5 лет (Стандартный ИТ)</option>
                      <option value={7}>7 лет (Крупные СУБД/ERP)</option>
                      <option value={10}>10 лет (Особые активы / ЦОД)</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex flex-col justify-end pb-1.5">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider italic leading-normal">
                      OPEX списывается в текущем налоговом периоде и не амортизируется
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Детальное описание и область применения</label>
                <textarea 
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Опишите, какие расходы попадают под данную статью бюджета..."
                  className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none resize-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input 
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500/20 border-slate-200"
                  />
                  <span className="text-[10px] font-black text-enterprise-navy uppercase tracking-wider">Разрешено использование в планировании (Active)</span>
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button 
                  type="button" 
                  onClick={() => setModalOpen(false)} 
                  className="flex-1 py-3 text-xs font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 rounded-xl transition-all"
                >
                  Отмена
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
                >
                  {modalMode === 'create' ? 'Создать статью' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BudgetCategoriesPage;
