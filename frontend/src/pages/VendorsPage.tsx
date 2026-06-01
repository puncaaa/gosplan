import React, { useState, useEffect, useCallback } from 'react';
import { 
  Users, Search, Plus, Filter, MoreVertical, Star, 
  ShieldCheck, Mail, Phone, MapPin, Globe, CheckCircle2, 
  X, Edit2, Trash2, ShieldAlert, ChevronLeft, ChevronRight,
  DatabaseZap
} from 'lucide-react';
import { vendorService } from '../services/api';
import { cn } from '../lib/utils';

const DEFAULT_CATEGORIES = [
  'Software / ERP',
  'Cloud / Infrastructure',
  'Networking / Security',
  'Database / Hardware',
  'Cybersecurity',
  'IT Consulting',
  'Hardware Supply'
];

const VendorsPage: React.FC = () => {
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6); // Grid items (e.g. 6 per page)

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedVendorId, setSelectedVendorId] = useState<number | null>(null);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formBin, setFormBin] = useState('');
  const [formIndustry, setFormIndustry] = useState(''); // Maps to category
  const [formLocation, setFormLocation] = useState('Алматы');
  const [formAssetsInfo, setFormAssetsInfo] = useState(''); // Stores contact e-mail/phone
  const [formIsActive, setFormIsActive] = useState(true); // Verified (true) vs Pending (false)
  const [showCustomCategoryInput, setShowCustomCategoryInput] = useState(false);

  // UI state
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const fetchVendors = useCallback(async () => {
    try {
      setLoading(true);
      const res = await vendorService.list();
      setVendors(res.data || []);
    } catch (err) {
      console.error('Failed to load vendors:', err);
      triggerToast('Ошибка при загрузке реестра поставщиков.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  // Reset pagination on filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory, selectedStatus, pageSize]);

  const openCreateModal = () => {
    setModalMode('create');
    setSelectedVendorId(null);
    setFormName('');
    setFormBin('');
    
    const categoriesList = Array.from(
      new Set([...DEFAULT_CATEGORIES, ...vendors.map(v => v.industry).filter(Boolean)])
    );
    setFormIndustry(categoriesList[0] || 'Software / ERP');
    setShowCustomCategoryInput(false);

    setFormLocation('Алматы');
    setFormAssetsInfo('');
    setFormIsActive(true);
    setModalOpen(true);
    setActiveMenuId(null);
  };

  const openEditModal = (vendor: any) => {
    setModalMode('edit');
    setSelectedVendorId(vendor.id);
    setFormName(vendor.name);
    setFormBin(vendor.bin);
    
    const categoriesList = Array.from(
      new Set([...DEFAULT_CATEGORIES, ...vendors.map(v => v.industry).filter(Boolean)])
    );
    
    if (categoriesList.includes(vendor.industry)) {
      setShowCustomCategoryInput(false);
    } else {
      setShowCustomCategoryInput(true);
    }
    setFormIndustry(vendor.industry);

    setFormLocation(vendor.location);
    setFormAssetsInfo(vendor.assets_info);
    setFormIsActive(vendor.is_active);
    setModalOpen(true);
    setActiveMenuId(null);
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      triggerToast('Укажите название поставщика!');
      return;
    }
    if (formBin.length !== 12 || isNaN(Number(formBin))) {
      triggerToast('БИН должен состоять ровно из 12 цифр!');
      return;
    }
    if (!formIndustry.trim()) {
      triggerToast('Укажите категорию/отрасль!');
      return;
    }

    const payload = {
      name: formName.trim(),
      bin: formBin.trim(),
      industry: formIndustry.trim(),
      location: formLocation.trim() || 'Алматы',
      assets_info: formAssetsInfo.trim() || 'info@vendor.kz',
      is_active: formIsActive
    };

    try {
      setSubmitting(true);
      if (modalMode === 'create') {
        await vendorService.create(payload);
        triggerToast(`Вендор "${payload.name}" успешно зарегистрирован!`);
      } else if (selectedVendorId) {
        await vendorService.update(selectedVendorId, payload);
        triggerToast('Данные поставщика обновлены.');
      }
      setModalOpen(false);
      fetchVendors();
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.bin?.[0] || 
                     err.response?.data?.detail || 
                     'Не удалось сохранить поставщика. Убедитесь, что БИН уникален.';
      triggerToast(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteVendor = async (id: number) => {
    try {
      await vendorService.delete(id);
      triggerToast('Поставщик исключен из реестра.');
      setDeleteConfirmId(null);
      fetchVendors();
    } catch (err) {
      console.error(err);
      triggerToast('Не удалось удалить поставщика.');
      setDeleteConfirmId(null);
    }
  };

  // Seed demo vendors if database is empty
  const handleSeedDemoVendors = async () => {
    const demoPool = [
      { name: 'SAP Kazakhstan', bin: '100140001111', industry: 'Software / ERP', location: 'Алматы', assets_info: 'sales@sap.kz', is_active: true },
      { name: 'Microsoft Corporation', bin: '200140002222', industry: 'Cloud / Infrastructure', location: 'Астана', assets_info: 'info@microsoft.com', is_active: true },
      { name: 'Cisco Systems', bin: '300140003333', industry: 'Networking / Security', location: 'Алматы', assets_info: 'support@cisco.kz', is_active: true },
      { name: 'Oracle Middle East', bin: '400140004444', industry: 'Database / Hardware', location: 'Астана', assets_info: 'oracle@oracle.com', is_active: false },
      { name: 'Kaspersky Lab', bin: '500140005555', industry: 'Cybersecurity', location: 'Караганда', assets_info: 'security@kaspersky.ru', is_active: true }
    ];

    try {
      setLoading(true);
      for (const item of demoPool) {
        try {
          await vendorService.create(item);
        } catch (e) {
          // Ignore duplicates during seeding
        }
      }
      triggerToast('База вендоров успешно заполнена демонстрационными партнерами!');
      fetchVendors();
    } catch (err) {
      console.error('Seeding failed:', err);
      triggerToast('Не удалось выполнить автозаполнение.');
    } finally {
      setLoading(false);
    }
  };

  // Get unique categories list dynamically
  const uniqueCategories = Array.from(
    new Set(vendors.map(v => v.industry).filter(Boolean))
  );

  // Filtering logic
  const filteredVendors = vendors.filter(v => {
    const matchesSearch = 
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.bin.includes(searchQuery) ||
      v.industry.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.assets_info.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategory === 'ALL' || v.industry === selectedCategory;

    const matchesStatus = selectedStatus === 'ALL' || 
      (selectedStatus === 'VERIFIED' && v.is_active) || 
      (selectedStatus === 'PENDING' && !v.is_active);

    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Pagination logic
  const totalItems = filteredVendors.length;
  const totalPages = Math.ceil(totalItems / pageSize);
  const paginatedVendors = filteredVendors.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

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
            <h3 className="text-sm font-black text-enterprise-navy uppercase tracking-wider mb-2">Исключить поставщика?</h3>
            <p className="text-xs text-slate-500 leading-relaxed mb-6 font-medium">Вы действительно хотите удалить данного поставщика из реестра аккредитованных партнеров?</p>
            <div className="flex gap-2">
              <button 
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 text-xs font-black text-slate-400 hover:bg-slate-50 rounded-xl uppercase tracking-wider transition-colors"
              >
                Отмена
              </button>
              <button 
                onClick={() => handleDeleteVendor(deleteConfirmId)}
                className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl font-black text-xs uppercase tracking-wider hover:bg-rose-700 transition-colors shadow-lg shadow-rose-200"
              >
                Исключить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-enterprise-border pb-6">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-tight">Реестр поставщиков</h1>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">База аккредитованных вендоров и ИТ-партнеров группы</p>
        </div>
        <div className="flex gap-3">
          {vendors.length === 0 && !loading && (
            <button 
              onClick={handleSeedDemoVendors}
              className="px-4 py-2 border border-blue-200 text-blue-600 hover:bg-blue-50/50 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm"
            >
              <DatabaseZap className="w-4 h-4" /> Заполнить Демо
            </button>
          )}
          <button 
            onClick={openCreateModal}
            className="btn-primary flex items-center gap-2 px-6 shadow-lg shadow-blue-900/10"
          >
            <Plus className="w-4 h-4" /> Новый поставщик
          </button>
        </div>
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
              {modalMode === 'create' ? 'Регистрация поставщика' : 'Данные поставщика'}
            </h2>

            <form onSubmit={handleSaveVendor} className="space-y-5">
              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Наименование юр. лица</label>
                <input 
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="SAP Kazakhstan"
                  className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">БИН (12 цифр)</label>
                  <input 
                    type="text"
                    maxLength={12}
                    required
                    value={formBin}
                    onChange={(e) => setFormBin(e.target.value.replace(/\D/g, ''))}
                    placeholder="100140001111"
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none font-mono"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Категория ИТ</label>
                    {showCustomCategoryInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowCustomCategoryInput(false);
                          const list = Array.from(new Set([...DEFAULT_CATEGORIES, ...vendors.map(v => v.industry).filter(Boolean)]));
                          setFormIndustry(list[0] || 'Software / ERP');
                        }}
                        className="text-[9px] font-black text-blue-600 uppercase hover:underline"
                      >
                        Выбрать из списка
                      </button>
                    )}
                  </div>
                  {showCustomCategoryInput ? (
                    <input 
                      type="text"
                      required
                      value={formIndustry}
                      onChange={(e) => setFormIndustry(e.target.value)}
                      placeholder="Введите категорию ИТ"
                      className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none animate-in slide-in-from-top-1 duration-200"
                    />
                  ) : (
                    <div className="relative">
                      <select
                        value={formIndustry}
                        onChange={(e) => {
                          if (e.target.value === 'CUSTOM_NEW') {
                            setShowCustomCategoryInput(true);
                            setFormIndustry('');
                          } else {
                            setFormIndustry(e.target.value);
                          }
                        }}
                        className="w-full pl-4 pr-10 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none appearance-none cursor-pointer"
                      >
                        {Array.from(new Set([...DEFAULT_CATEGORIES, ...vendors.map(v => v.industry).filter(Boolean)])).map((cat, i) => (
                          <option key={i} value={cat}>{cat}</option>
                        ))}
                        <option value="CUSTOM_NEW" className="text-blue-600 font-bold font-black">+ Добавить новую...</option>
                      </select>
                      <ChevronRight className="w-4 h-4 rotate-90 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Локация / Город</label>
                  <input 
                    type="text"
                    required
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="Алматы"
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none"
                  />
                </div>
                <div className="flex flex-col justify-end pb-1.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input 
                      type="checkbox"
                      checked={formIsActive}
                      onChange={(e) => setFormIsActive(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500/20 border-slate-200"
                    />
                    <span className="text-[10px] font-black text-enterprise-navy uppercase tracking-wider">Пройдена Аккредитация (Verified)</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Контакты (Email / Телефон)</label>
                <input 
                  type="text"
                  value={formAssetsInfo}
                  onChange={(e) => setFormAssetsInfo(e.target.value)}
                  placeholder="sales@sap.kz"
                  className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none"
                />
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
                  disabled={submitting}
                  className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-50"
                >
                  {submitting ? 'Сохранение...' : (modalMode === 'create' ? 'Добавить' : 'Сохранить')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Filters toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Search */}
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по вендорам, категориям, БИН или контактам..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm placeholder:text-slate-400"
          />
        </div>

        {/* Category Filter */}
        <div className="md:col-span-3 relative">
          <select 
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy outline-none shadow-sm focus:ring-2 focus:ring-blue-500/20 appearance-none cursor-pointer"
          >
            <option value="ALL">Все категории ИТ</option>
            {uniqueCategories.map((cat, i) => (
              <option key={i} value={cat}>{cat}</option>
            ))}
          </select>
          <Globe className="w-3.5 h-3.5 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        {/* Status Filter */}
        <div className="md:col-span-3 relative">
          <select 
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full px-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy outline-none shadow-sm focus:ring-2 focus:ring-blue-500/20 appearance-none cursor-pointer"
          >
            <option value="ALL">Все статусы аккредитации</option>
            <option value="VERIFIED">Верифицирован (Verified)</option>
            <option value="PENDING">На рассмотрении (Pending)</option>
          </select>
          <Filter className="w-3.5 h-3.5 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
      </div>

      {/* Vendors Grid */}
      {loading ? (
        <div className="h-[30vh] flex flex-col items-center justify-center gap-2">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest animate-pulse">Загрузка реестра поставщиков...</p>
        </div>
      ) : paginatedVendors.length === 0 ? (
        <div className="card p-12 text-center flex flex-col items-center justify-center space-y-4">
          <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center text-slate-400">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-black text-enterprise-navy uppercase tracking-wider">База поставщиков пуста</h4>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">По вашему запросу не найдено ни одного партнера</p>
          </div>
          <div className="flex gap-2">
            <button onClick={handleSeedDemoVendors} className="px-4 py-2 border border-blue-200 text-blue-600 hover:bg-blue-50/50 rounded-xl font-black text-xs uppercase tracking-wider transition-all">Заполнить демо</button>
            <button onClick={openCreateModal} className="btn-primary py-2 px-4 text-[10px] font-black uppercase tracking-wider">Новый поставщик</button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedVendors.map((vendor) => (
              <div 
                key={vendor.id} 
                className={cn(
                  "card p-6 border-slate-100 hover:border-blue-500/20 hover:shadow-xl transition-all group flex flex-col justify-between relative overflow-visible",
                  !vendor.is_active && "opacity-85"
                )}
              >
                {/* Actions dropdown trigger */}
                <div className="absolute top-4 right-4 z-20">
                  <button 
                    onClick={() => setActiveMenuId(activeMenuId === vendor.id ? null : vendor.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-50 transition-colors"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {activeMenuId === vendor.id && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setActiveMenuId(null)} />
                      <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-slate-100 rounded-xl shadow-xl z-30 py-1 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                        <button 
                          onClick={() => openEditModal(vendor)}
                          className="w-full text-left px-3.5 py-2 text-[10px] font-black text-enterprise-navy uppercase tracking-wider hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-blue-600" /> Изменить
                        </button>
                        <button 
                          onClick={() => { setDeleteConfirmId(vendor.id); setActiveMenuId(null); }}
                          className="w-full text-left px-3.5 py-2 text-[10px] font-black text-rose-600 uppercase tracking-wider hover:bg-rose-50/50 flex items-center gap-1.5 transition-colors border-t border-slate-50"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" /> Удалить
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <div>
                  <div className="flex justify-between items-start mb-5 pr-6">
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center transition-all shadow-inner",
                      vendor.is_active 
                        ? "bg-slate-50 text-slate-400 group-hover:bg-blue-600 group-hover:text-white" 
                        : "bg-slate-100 text-slate-300"
                    )}>
                      <Users className="w-6 h-6" />
                    </div>
                    <div className="flex flex-col items-end">
                      <span className={cn(
                        "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border flex items-center gap-0.5",
                        vendor.is_active 
                          ? "bg-emerald-50 text-emerald-600 border-emerald-100" 
                          : "bg-amber-50 text-amber-600 border-amber-100"
                      )}>
                        {vendor.is_active && <ShieldCheck className="w-2.5 h-2.5 text-emerald-600" />}
                        {vendor.is_active ? 'Verified' : 'Pending'}
                      </span>
                      <div className="flex items-center gap-1 mt-2 text-amber-500">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span className="text-[10px] font-black">{vendor.is_active ? '4.9' : '4.5'}</span>
                      </div>
                    </div>
                  </div>

                  <h3 className="text-sm font-black text-enterprise-navy uppercase tracking-tight group-hover:text-blue-600 transition-colors mb-1 truncate" title={vendor.name}>
                    {vendor.name}
                  </h3>
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-1">
                    <Globe className="w-3 h-3 text-slate-400" /> {vendor.industry}
                  </p>
                </div>

                <div className="space-y-2 pt-4 border-t border-slate-50 mt-4">
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                    <Mail className="w-3.5 h-3.5 text-slate-400" /> 
                    <span className="truncate" title={vendor.assets_info}>{vendor.assets_info || 'sales@vendor.kz'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" /> 
                    <span>{vendor.location || 'Республика Казахстан'}</span>
                  </div>
                  <div className="flex justify-between items-center text-[8px] font-black text-slate-400 uppercase tracking-widest pt-2 font-mono">
                    <span>БИН: {vendor.bin}</span>
                    <span>ID: #{vendor.id}</span>
                  </div>
                </div>

                <button 
                  onClick={() => openEditModal(vendor)}
                  className="mt-5 w-full py-2.5 bg-slate-50 text-[9px] font-black text-enterprise-navy uppercase tracking-widest rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-inner group-hover:bg-slate-100/70"
                >
                  Карточка вендора
                </button>
              </div>
            ))}
          </div>

          {/* Grid Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 gap-4">
              {/* Page limit controls */}
              <div className="flex items-center gap-2.5">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Показывать по:</span>
                <div className="relative">
                  <select 
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                    className="pl-3 pr-8 py-1.5 bg-white border border-slate-100 rounded-xl text-[10px] font-black text-enterprise-navy uppercase outline-none shadow-sm focus:ring-2 focus:ring-blue-500/20 cursor-pointer appearance-none"
                  >
                    <option value={3}>3 карточки</option>
                    <option value={6}>6 карточек</option>
                    <option value={12}>12 карточек</option>
                  </select>
                  <ChevronRight className="w-3.5 h-3.5 rotate-90 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                  из <span className="text-enterprise-navy">{totalItems}</span> вендоров
                </span>
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center gap-1 bg-white p-1 rounded-xl shadow-sm border border-slate-50">
                <button 
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-enterprise-navy hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const pNum = idx + 1;
                  return (
                    <button 
                      key={pNum}
                      onClick={() => setCurrentPage(pNum)}
                      className={cn(
                        "w-7 h-7 text-[10px] font-black rounded-lg transition-all",
                        currentPage === pNum 
                          ? "bg-blue-600 text-white shadow-md shadow-blue-500/20" 
                          : "text-slate-500 hover:text-enterprise-navy hover:bg-slate-50"
                      )}
                    >
                      {pNum}
                    </button>
                  );
                })}

                <button 
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-enterprise-navy hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default VendorsPage;
