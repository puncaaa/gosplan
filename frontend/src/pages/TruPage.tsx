import React, { useState, useEffect } from 'react';
import { Search, Filter, Plus, Edit2, Trash2, X, ChevronRight, Check, Loader2, Database, MoreVertical, CheckCircle2, ShieldAlert, ShoppingBag, HardHat, Compass, Briefcase, BookOpen, ChevronLeft } from 'lucide-react';
import { cn } from '../lib/utils';

interface TruItem {
  id: number;
  code: string; // ЕНС ТРУ (e.g. 26.20.11-000.00000001)
  name: string;
  type: 'GOODS' | 'WORKS' | 'SERVICES'; // Товары, Работы, Услуги
  unit: string; // шт, услуга, метр, час
  description: string;
  avgPrice: number; // Средняя цена в KZT (₸)
  supplierCount: number; // Количество аккредитованных поставщиков
  isActive: boolean;
}

const DEFAULT_TRU_ITEMS: TruItem[] = [
  // GOODS (Товары)
  {
    id: 1,
    code: "26.20.11-000.00000001",
    name: "Персональный компьютер (ноутбук) бизнес-класса с предустановленной ОС",
    type: "GOODS",
    unit: "шт",
    description: "Портативный компьютер с диагональю экрана 14-16 дюймов, ОЗУ не менее 16ГБ, SSD не менее 512ГБ, процессором уровня Core i5/Ryzen 5.",
    avgPrice: 480000,
    supplierCount: 8,
    isActive: true
  },
  {
    id: 2,
    code: "26.20.14-000.00000012",
    name: "Сервер блейд-архитектуры высокой производительности",
    type: "GOODS",
    unit: "шт",
    description: "Серверный модуль для установки в блейд-шасси, 2 процессора не менее 24 ядер каждый, ОЗУ 256ГБ, поддержка горячей замены.",
    avgPrice: 4200000,
    supplierCount: 4,
    isActive: true
  },
  {
    id: 3,
    code: "26.20.15-000.00000035",
    name: "Система хранения данных гибридная (СХД Mid-Range)",
    type: "GOODS",
    unit: "шт",
    description: "Двухконтроллерный массив хранения данных с поддержкой SSD кэширования и SAS дисков, полезный объем не менее 100 ТБ.",
    avgPrice: 12500000,
    supplierCount: 3,
    isActive: true
  },
  {
    id: 4,
    code: "26.30.11-000.00000085",
    name: "Коммутатор локальной сети управляемый L3 (Core Switch)",
    type: "GOODS",
    unit: "шт",
    description: "Стекируемый гигабитный коммутатор уровня ядра, не менее 48 портов RJ45 1G и 4 портов SFP+ 10G, поддержка PoE+.",
    avgPrice: 1600000,
    supplierCount: 5,
    isActive: true
  },
  // WORKS (Работы)
  {
    id: 5,
    code: "42.22.12-000.00000004",
    name: "Работы по прокладке волоконно-оптического кабеля (ВОЛС) в грунте",
    type: "WORKS",
    unit: "метр",
    description: "Строительно-монтажные работы по рытью траншей, укладке бронированного оптического кабеля и монтажу муфт.",
    avgPrice: 2400,
    supplierCount: 6,
    isActive: true
  },
  {
    id: 6,
    code: "43.21.10-000.00000021",
    name: "Работы по монтажу структурированной кабельной системы (СКС)",
    type: "WORKS",
    unit: "услуга",
    description: "Проектирование и монтаж слаботочных трасс, коробов, патч-панелей, маркировка и тестирование портов кабельным анализатором Fluke.",
    avgPrice: 1800000,
    supplierCount: 12,
    isActive: true
  },
  // SERVICES (Услуги)
  {
    id: 7,
    code: "62.01.11-000.00000002",
    name: "Услуги по разработке и модернизации корпоративных веб-порталов",
    type: "SERVICES",
    unit: "услуга",
    description: "Полный цикл разработки ПО: сбор требований, прототипирование UI/UX, написание кода Back/Front, тестирование и внедрение.",
    avgPrice: 18500000,
    supplierCount: 15,
    isActive: true
  },
  {
    id: 8,
    code: "62.02.10-000.00000043",
    name: "Услуги ИТ-консалтинга по анализу и оптимизации ИТ-архитектуры",
    type: "SERVICES",
    unit: "услуга",
    description: "Аудит текущего ИТ-ландшафта холдинга, построение карты целевой архитектуры TO-BE и разработка дорожной карты цифровизации.",
    avgPrice: 7500000,
    supplierCount: 4,
    isActive: true
  },
  {
    id: 9,
    code: "62.03.12-000.00000005",
    name: "Услуги по администрированию баз данных и оптимизации СУБД",
    type: "SERVICES",
    unit: "час",
    description: "Работы инженеров по настройке репликации Oracle/PostgreSQL, тюнингу медленных SQL запросов и разработке политик бэкапирования.",
    avgPrice: 18000,
    supplierCount: 9,
    isActive: true
  },
  {
    id: 10,
    code: "63.11.12-000.00000099",
    name: "Услуги аренды виртуальных серверов в облаке (IaaS)",
    type: "SERVICES",
    unit: "услуга",
    description: "Предоставление гарантированных вычислительных мощностей vCPU, RAM, хранилища SSD в сертифицированном ЦОД уровня Tier III.",
    avgPrice: 850000,
    supplierCount: 7,
    isActive: false
  }
];

const TruPage: React.FC = () => {
  const [truItems, setTruItems] = useState<TruItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<'ALL' | 'GOODS' | 'WORKS' | 'SERVICES'>('ALL');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Clustering
  const [clusters, setClusters] = useState<any[]>([]);
  const [isClustering, setIsClustering] = useState(false);
  const [showDuplicates, setShowDuplicates] = useState(false);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedTruId, setSelectedTruId] = useState<number | null>(null);

  // Form Fields
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState<'GOODS' | 'WORKS' | 'SERVICES'>('GOODS');
  const [formUnit, setFormUnit] = useState('шт');
  const [formDescription, setFormDescription] = useState('');
  const [formAvgPrice, setFormAvgPrice] = useState<number>(0);
  const [formIsActive, setFormIsActive] = useState(true);

  // UI State
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('gosplan_tru_items');
    if (saved) {
      setTruItems(JSON.parse(saved));
    } else {
      setTruItems(DEFAULT_TRU_ITEMS);
      localStorage.setItem('gosplan_tru_items', JSON.stringify(DEFAULT_TRU_ITEMS));
    }
  }, []);

  const saveToLocalStorage = (data: TruItem[]) => {
    setTruItems(data);
    localStorage.setItem('gosplan_tru_items', JSON.stringify(data));
  };

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const openCreateModal = () => {
    setModalMode('create');
    setSelectedTruId(null);
    setFormCode(`26.20.11-000.${Math.floor(10000000 + Math.random() * 90000000)}`);
    setFormName('');
    setFormType('GOODS');
    setFormUnit('шт');
    setFormDescription('');
    setFormAvgPrice(0);
    setFormIsActive(true);
    setModalOpen(true);
    setActiveMenuId(null);
  };

  const openEditModal = (item: TruItem) => {
    setModalMode('edit');
    setSelectedTruId(item.id);
    setFormCode(item.code);
    setFormName(item.name);
    setFormType(item.type);
    setFormUnit(item.unit);
    setFormDescription(item.description);
    setFormAvgPrice(item.avgPrice);
    setFormIsActive(item.isActive);
    setModalOpen(true);
    setActiveMenuId(null);
  };

  const handleSaveTru = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCode.trim() || !formName.trim()) {
      triggerToast('Заполните обязательные поля: код ЕНС ТРУ и название!');
      return;
    }

    if (modalMode === 'create') {
      const newItem: TruItem = {
        id: Date.now(),
        code: formCode.trim(),
        name: formName.trim(),
        type: formType,
        unit: formUnit,
        description: formDescription.trim(),
        avgPrice: formAvgPrice,
        supplierCount: Math.floor(1 + Math.random() * 5),
        isActive: formIsActive
      };
      const updated = [...truItems, newItem];
      saveToLocalStorage(updated);
      triggerToast(`Элемент ТРУ "${newItem.code}" добавлен в номенклатуру.`);
    } else if (selectedTruId) {
      const updated = truItems.map(item => {
        if (item.id === selectedTruId) {
          return {
            ...item,
            code: formCode.trim(),
            name: formName.trim(),
            type: formType,
            unit: formUnit,
            description: formDescription.trim(),
            avgPrice: formAvgPrice,
            isActive: formIsActive
          };
        }
        return item;
      });
      saveToLocalStorage(updated);
      triggerToast('Запись ТРУ успешно обновлена.');
    }
    setModalOpen(false);
  };

  const handleDeleteTru = (id: number) => {
    const updated = truItems.filter(item => item.id !== id);
    saveToLocalStorage(updated);
    triggerToast('Запись ТРУ удалена.');
    setDeleteConfirmId(null);
  };

  const handleRunClustering = async () => {
    try {
      setIsClustering(true);
      const { default: api } = await import('../services/api');
      const res = await api.post('/core/api/tru/cluster/', { items: truItems, threshold: 85.0 });
      setClusters(res.data.clusters);
      setShowDuplicates(true);
      triggerToast('Анализ дубликатов завершен');
    } catch (e) {
      console.error(e);
      triggerToast('Ошибка при анализе дубликатов');
    } finally {
      setIsClustering(false);
    }
  };

  // Reset pagination on search
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedType, pageSize]);

  // Filtering
  const filteredTru = truItems.filter(item => {
    const matchesSearch = 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.code.includes(searchQuery) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = selectedType === 'ALL' || item.type === selectedType;

    return matchesSearch && matchesType;
  });

  // Pagination
  const totalItems = filteredTru.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedTru = filteredTru.slice(startIndex, endIndex);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-700">
      {/* Toast */}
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
            <h3 className="text-sm font-black text-enterprise-navy uppercase tracking-wider mb-2">Удалить из каталога?</h3>
            <p className="text-xs text-slate-500 leading-relaxed mb-6 font-medium">Вы уверены, что хотите исключить данную номенклатурную единицу из Единого справочника ТРУ?</p>
            <div className="flex gap-2">
              <button 
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 text-xs font-black text-slate-400 hover:bg-slate-50 rounded-xl uppercase tracking-wider transition-colors"
              >
                Отмена
              </button>
              <button 
                onClick={() => handleDeleteTru(deleteConfirmId)}
                className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl font-black text-xs uppercase tracking-wider hover:bg-rose-700 transition-colors shadow-lg shadow-rose-200"
              >
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-enterprise-border pb-6">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-tight">Единый справочник ТРУ</h1>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Номенклатурный реестр товаров, работ и услуг группы Самрук-Казына</p>
        </div>
        <div className="flex gap-2">
           <button 
             onClick={handleRunClustering}
             disabled={isClustering}
             className="btn-secondary flex items-center gap-2 px-6 bg-slate-50 border-slate-200 shadow-sm"
           >
             {isClustering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4 text-blue-500" />}
             Анализ дубликатов
           </button>
           <button 
             onClick={openCreateModal}
             className="btn-primary flex items-center gap-2 px-6 shadow-lg shadow-blue-900/10"
           >
             <Plus className="w-4 h-4" /> Добавить позицию
           </button>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card p-5 bg-gradient-to-br from-white to-slate-50 border-slate-100 flex items-center gap-4 shadow-sm">
          <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shadow-inner shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Товары (Goods)</p>
            <h4 className="text-base font-black text-enterprise-navy leading-none">
              {truItems.filter(i => i.type === 'GOODS').length} <span className="text-[10px] text-slate-400 font-bold">поз.</span>
            </h4>
          </div>
        </div>

        <div className="card p-5 bg-gradient-to-br from-white to-slate-50 border-slate-100 flex items-center gap-4 shadow-sm">
          <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center shadow-inner shrink-0">
            <HardHat className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Работы (Works)</p>
            <h4 className="text-base font-black text-enterprise-navy leading-none">
              {truItems.filter(i => i.type === 'WORKS').length} <span className="text-[10px] text-slate-400 font-bold">поз.</span>
            </h4>
          </div>
        </div>

        <div className="card p-5 bg-gradient-to-br from-white to-slate-50 border-slate-100 flex items-center gap-4 shadow-sm">
          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center shadow-inner shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Услуги (Services)</p>
            <h4 className="text-base font-black text-enterprise-navy leading-none">
              {truItems.filter(i => i.type === 'SERVICES').length} <span className="text-[10px] text-slate-400 font-bold">поз.</span>
            </h4>
          </div>
        </div>

        <div className="card p-5 bg-gradient-to-br from-white to-slate-50 border-slate-100 flex items-center gap-4 shadow-sm">
          <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shadow-inner shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Аккредитованных вендоров</p>
            <h4 className="text-base font-black text-enterprise-navy leading-none">
              {truItems.reduce((sum, item) => sum + item.supplierCount, 0)} <span className="text-[10px] text-slate-400 font-bold">партнеров</span>
            </h4>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Search */}
        <div className="md:col-span-8 relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по ЕНС ТРУ кодам, техническим спецификациям, названиям..."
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
            <option value="ALL">Все номенклатурные группы</option>
            <option value="GOODS">Товары (ЕНС ТРУ Класс 26)</option>
            <option value="WORKS">Работы (ЕНС ТРУ Класс 42, 43)</option>
            <option value="SERVICES">Услуги (ЕНС ТРУ Класс 62, 63)</option>
          </select>
          <Filter className="w-3.5 h-3.5 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
      </div>

      {/* Duplicate Analysis View */}
      {showDuplicates && clusters.length > 0 && (
        <div className="card p-6 bg-amber-50 border-amber-200">
          <div className="flex justify-between items-center mb-6">
             <div>
                <h3 className="font-black text-amber-600 uppercase tracking-widest text-sm flex items-center gap-2"><ShieldAlert className="w-4 h-4"/> Найдены дубликаты</h3>
                <p className="text-xs text-amber-600/70 mt-1 font-bold">Система кластеризации обнаружила {clusters.length} групп(у) со схожими наименованиями.</p>
             </div>
             <button onClick={() => setShowDuplicates(false)} className="text-amber-500 hover:text-amber-700 font-bold text-xs p-2 uppercase tracking-widest">Скрыть анализ</button>
          </div>
          <div className="space-y-4">
             {clusters.map(cluster => (
               <div key={cluster.id} className="bg-white rounded-xl border border-amber-100 p-4 shadow-sm">
                  <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mb-2">Группа: <span className="text-enterprise-navy">{cluster.representative_name}</span></p>
                  <table className="w-full text-xs">
                     <tbody>
                       {cluster.items.map((item: any) => (
                         <tr key={item.id} className="border-b border-slate-50 last:border-0">
                            <td className="py-2 text-blue-600 font-mono font-bold w-48">{item.code}</td>
                            <td className="py-2 font-bold text-slate-700">{item.name}</td>
                            <td className="py-2 text-right">
                               <button onClick={() => handleDeleteTru(item.id)} className="text-xs text-rose-500 hover:text-rose-700 uppercase font-black tracking-widest">Удалить дубликат</button>
                            </td>
                         </tr>
                       ))}
                     </tbody>
                  </table>
               </div>
             ))}
          </div>
        </div>
      )}

      {/* Catalog Table */}
      <div className="card overflow-hidden">
        {paginatedTru.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center justify-center space-y-4">
            <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center text-slate-400">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-black text-enterprise-navy uppercase tracking-wider">Номенклатура пуста</h4>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">ТРУ элементы по заданным критериям не найдены</p>
            </div>
            <button onClick={openCreateModal} className="btn-primary py-2 px-4 text-[10px] font-black uppercase tracking-wider">Добавить ТРУ</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>Код ЕНС ТРУ</th>
                  <th>Тип</th>
                  <th>Наименование ТРУ и описание тех-спецификации</th>
                  <th>Ед. изм.</th>
                  <th>Среднерыночная цена</th>
                  <th>Поставщики</th>
                  <th>Статус</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {paginatedTru.map((item, i) => (
                  <tr key={i} className={cn("hover:bg-slate-50/50 transition-colors group", !item.isActive && "opacity-75 bg-slate-50/50")}>
                    <td className="font-mono text-xs font-black text-blue-600 tracking-tighter whitespace-nowrap">
                      {item.code}
                    </td>
                    <td>
                      <span className={cn(
                        "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border",
                        item.type === 'GOODS' ? "bg-blue-50 text-blue-600 border-blue-100" :
                        item.type === 'WORKS' ? "bg-amber-50 text-amber-600 border-amber-100" :
                        "bg-indigo-50 text-indigo-600 border-indigo-100"
                      )}>
                        {item.type === 'GOODS' ? 'Товар' :
                         item.type === 'WORKS' ? 'Работа' : 'Услуга'}
                      </span>
                    </td>
                    <td className="max-w-md">
                      <p className="font-bold text-enterprise-navy leading-tight">{item.name}</p>
                      <p className="text-[10px] text-slate-400 mt-1.5 font-medium leading-relaxed line-clamp-2">{item.description}</p>
                    </td>
                    <td className="font-bold text-slate-500 text-center">{item.unit}</td>
                    <td className="font-black text-enterprise-navy whitespace-nowrap">
                      {item.avgPrice.toLocaleString()} ₸
                      <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">за {item.unit}</p>
                    </td>
                    <td className="text-center font-bold text-slate-600">
                      <span className="bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/50 text-[10px]" title="Количество аккредитованных поставщиков">
                        {item.supplierCount} венд.
                      </span>
                    </td>
                    <td>
                      <span className={cn(
                        "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border",
                        item.isActive 
                          ? "bg-emerald-50 text-emerald-600 border-emerald-100" 
                          : "bg-rose-50 text-rose-600 border-rose-100"
                      )}>
                        {item.isActive ? 'Актив' : 'Архив'}
                      </span>
                    </td>
                    <td>
                      <div className="relative">
                        <button 
                          onClick={() => setActiveMenuId(activeMenuId === item.id ? null : item.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-50 transition-colors"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {activeMenuId === item.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setActiveMenuId(null)} />
                            <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-slate-100 rounded-xl shadow-xl z-25 py-1 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                              <button 
                                onClick={() => openEditModal(item)}
                                className="w-full text-left px-3.5 py-2 text-[10px] font-black text-enterprise-navy uppercase tracking-wider hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5 text-blue-600" /> Изменить
                              </button>
                              <button 
                                onClick={() => { setDeleteConfirmId(item.id); setActiveMenuId(null); }}
                                className="w-full text-left px-3.5 py-2 text-[10px] font-black text-rose-600 uppercase tracking-wider hover:bg-rose-50/50 flex items-center gap-1.5 transition-colors border-t border-slate-50"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600" /> Удалить
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-6 py-4 bg-slate-50/50 border-t border-enterprise-border flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              <div>
                Показано <span className="text-enterprise-navy font-black">{totalItems > 0 ? startIndex + 1 : 0} - {endIndex}</span> из <span className="text-enterprise-navy font-black">{totalItems}</span> позиций ТРУ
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
              {modalMode === 'create' ? 'Новая позиция ТРУ' : 'Карточка ТРУ номенклатуры'}
            </h2>

            <form onSubmit={handleSaveTru} className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Класс ТРУ</label>
                  <select
                    value={formType}
                    onChange={(e) => {
                      const nextType = e.target.value as 'GOODS' | 'WORKS' | 'SERVICES';
                      setFormType(nextType);
                      // Update typical unit of measurement and code
                      if (nextType === 'GOODS') {
                        setFormUnit('шт');
                        setFormCode(`26.20.11-000.${Math.floor(10000000 + Math.random() * 90000000)}`);
                      } else if (nextType === 'WORKS') {
                        setFormUnit('услуга');
                        setFormCode(`43.21.10-000.${Math.floor(10000000 + Math.random() * 90000000)}`);
                      } else {
                        setFormUnit('услуга');
                        setFormCode(`62.01.11-000.${Math.floor(10000000 + Math.random() * 90000000)}`);
                      }
                    }}
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none appearance-none cursor-pointer"
                  >
                    <option value="GOODS">Товар (Goods)</option>
                    <option value="WORKS">Работа (Works)</option>
                    <option value="SERVICES">Услуга (Services)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Код ЕНС ТРУ</label>
                  <input 
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="26.20.11-000.00000001"
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-black tracking-wider focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Наименование позиции ЕНС ТРУ</label>
                <textarea 
                  rows={2}
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Компьютер персональный в комплекте..."
                  className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Единица измерения</label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none appearance-none cursor-pointer"
                  >
                    <option value="шт">шт (Штука)</option>
                    <option value="услуга">услуга (Услуга)</option>
                    <option value="час">час (Академический/Рабочий час)</option>
                    <option value="метр">метр (Погонный метр)</option>
                    <option value="комплект">комплект (Комплект)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Оценочная цена (тенге / ₸)</label>
                  <input 
                    type="number"
                    min={0}
                    required
                    value={formAvgPrice}
                    onChange={(e) => setFormAvgPrice(Number(e.target.value))}
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-black focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Техническое описание спецификации</label>
                <textarea 
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Укажите минимальные технические требования к ТРУ..."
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
                  <span className="text-[10px] font-black text-enterprise-navy uppercase tracking-wider">Активная позиция в каталоге закупок (Active)</span>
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
                  {modalMode === 'create' ? 'Создать запись' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TruPage;
