import React, { useState, useEffect, useCallback } from 'react';
import { 
  Building2, Search, Plus, Filter, MoreVertical, Globe, 
  MapPin, CheckCircle2, AlertCircle, Trash2, Edit2, 
  ChevronLeft, ChevronRight, X, ShieldAlert, Award
} from 'lucide-react';
import { companyService } from '../services/api';
import { cn } from '../lib/utils';

const DEFAULT_INDUSTRIES = [
  'Нефть и газ',
  'Телекоммуникации',
  'Финансы',
  'Энергетика',
  'Транспорт и логистика',
  'Горнодобывающая промышленность',
  'Информационные технологии'
];

const CompaniesPage: React.FC = () => {
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [hierarchyFilter, setHierarchyFilter] = useState('ALL');
  const [parentCompanyFilter, setParentCompanyFilter] = useState<number | 'ALL'>('ALL');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  
  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);
  
  // Form fields
  const [formName, setFormName] = useState('');
  const [formShortName, setFormShortName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formIndustry, setFormIndustry] = useState('');
  const [formParentHolding, setFormParentHolding] = useState('Samruk-Kazyna');
  const [formBin, setFormBin] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formIsHead, setFormIsHead] = useState(false);
  const [formParentId, setFormParentId] = useState<number | ''>('');

  // Custom industry entry toggle
  const [showCustomIndustryInput, setShowCustomIndustryInput] = useState(false);

  // UI state
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const fetchCompanies = useCallback(async () => {
    try {
      setLoading(true);
      const res = await companyService.list();
      setCompanies(res.data || []);
    } catch (err) {
      console.error('Failed to load companies:', err);
      triggerToast('Ошибка при загрузке реестра компаний.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);

  // Reset pagination on filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedIndustry, selectedStatus, hierarchyFilter, parentCompanyFilter, pageSize]);

  const openCreateModal = () => {
    setModalMode('create');
    setSelectedCompanyId(null);
    setFormName('');
    setFormShortName('');
    setFormCode(`ORG-${Math.floor(100 + Math.random() * 900)}`);
    
    // Default to the first industry in our list
    const industriesList = Array.from(
      new Set([...DEFAULT_INDUSTRIES, ...companies.map(c => c.industry).filter(Boolean)])
    );
    setFormIndustry(industriesList[0] || 'Нефть и газ');
    setShowCustomIndustryInput(false);
    
    setFormParentHolding('Samruk-Kazyna');
    setFormBin('');
    setFormAddress('');
    setFormIsActive(true);
    setFormIsHead(false);
    setFormParentId('');
    setModalOpen(true);
    setActiveMenuId(null);
  };

  const openEditModal = (company: any) => {
    setModalMode('edit');
    setSelectedCompanyId(company.id);
    setFormName(company.name);
    setFormShortName(company.short_name);
    setFormCode(company.code);
    
    const industriesList = Array.from(
      new Set([...DEFAULT_INDUSTRIES, ...companies.map(c => c.industry).filter(Boolean)])
    );
    
    if (industriesList.includes(company.industry)) {
      setShowCustomIndustryInput(false);
    } else {
      setShowCustomIndustryInput(true);
    }
    setFormIndustry(company.industry);
    
    setFormParentHolding(company.parent_holding);
    setFormBin(company.bin);
    setFormAddress(company.address);
    setFormIsActive(company.is_active);
    setFormIsHead(company.is_head || false);
    setFormParentId(company.parent || '');
    setModalOpen(true);
    setActiveMenuId(null);
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      triggerToast('Название компании обязательно!');
      return;
    }
    if (formBin.length !== 12 || isNaN(Number(formBin))) {
      triggerToast('БИН должен содержать ровно 12 цифр!');
      return;
    }
    if (!formIndustry.trim()) {
      triggerToast('Укажите отрасль компании!');
      return;
    }

    const payload = {
      name: formName.trim(),
      short_name: formShortName.trim() || formName.trim().substring(0, 20),
      code: formCode.trim() || `ORG-${Math.floor(100 + Math.random() * 900)}`,
      industry: formIndustry.trim(),
      parent_holding: formParentHolding.trim() || 'Samruk-Kazyna',
      bin: formBin.trim(),
      address: formAddress.trim() || 'Республика Казахстан',
      is_active: formIsActive,
      is_head: formIsHead,
      parent: formIsHead ? null : (formParentId || null),
    };

    try {
      setSubmitting(true);
      if (modalMode === 'create') {
        await companyService.create(payload);
        triggerToast(`Компания "${payload.name}" добавлена!`);
      } else if (selectedCompanyId) {
        await companyService.update(selectedCompanyId, payload);
        triggerToast('Данные компании успешно обновлены!');
      }
      setModalOpen(false);
      fetchCompanies();
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.bin?.[0] || 
                     err.response?.data?.code?.[0] || 
                     err.response?.data?.detail || 
                     'Не удалось сохранить компанию. Проверьте уникальность БИН и Кода.';
      triggerToast(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCompany = async (id: number) => {
    try {
      await companyService.delete(id);
      triggerToast('Компания удалена из реестра.');
      setDeleteConfirmId(null);
      fetchCompanies();
    } catch (err) {
      console.error(err);
      triggerToast('Не удалось удалить компанию. Возможно, она связана с существующими проектами.');
      setDeleteConfirmId(null);
    }
  };

  // Build dynamic unique industries list from DB companies
  const dynamicIndustries = Array.from(
    new Set(companies.map(c => c.industry).filter(Boolean))
  );

  // Filtering
  const filteredCompanies = companies.filter(c => {
    const matchesSearch = 
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.short_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.bin.includes(searchQuery) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.industry && c.industry.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesIndustry = selectedIndustry === 'ALL' || c.industry === selectedIndustry;
    
    const matchesStatus = selectedStatus === 'ALL' || 
      (selectedStatus === 'ACTIVE' && c.is_active) || 
      (selectedStatus === 'INACTIVE' && !c.is_active);

    const matchesHierarchy = 
      hierarchyFilter === 'ALL' || 
      (hierarchyFilter === 'HEAD' && c.is_head) || 
      (hierarchyFilter === 'SUBSIDIARY' && !c.is_head);

    const matchesParentFilter = 
      hierarchyFilter !== 'SUBSIDIARY' || 
      parentCompanyFilter === 'ALL' || 
      c.parent === parentCompanyFilter;

    return matchesSearch && matchesIndustry && matchesStatus && matchesHierarchy && matchesParentFilter;
  });

  // Pagination
  const totalItems = filteredCompanies.length;
  const totalPages = Math.ceil(totalItems / pageSize);
  const paginatedCompanies = filteredCompanies.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-700">
      {/* Toast alert */}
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
            <h3 className="text-sm font-black text-enterprise-navy uppercase tracking-wider mb-2">Подтвердите удаление</h3>
            <p className="text-xs text-slate-500 leading-relaxed mb-6 font-medium">Вы уверены, что хотите удалить эту компанию? Данное действие необратимо и сотрет все записи.</p>
            <div className="flex gap-2">
              <button 
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 text-xs font-black text-slate-400 hover:bg-slate-50 rounded-xl uppercase tracking-wider transition-colors"
              >
                Отмена
              </button>
              <button 
                onClick={() => handleDeleteCompany(deleteConfirmId)}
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
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-tight">Справочник компаний</h1>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Реестр дочерних и зависимых организаций группы</p>
        </div>
        <button 
          onClick={openCreateModal}
          className="btn-primary flex items-center gap-2 px-6 shadow-lg shadow-blue-900/10"
        >
          <Plus className="w-4 h-4" /> Добавить компанию
        </button>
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
              {modalMode === 'create' ? 'Новая организация' : 'Редактировать организацию'}
            </h2>
            
            <form onSubmit={handleSaveCompany} className="space-y-5">
              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Официальное название</label>
                <input 
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="АО «НК «КазМунайГаз»"
                  className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Краткое название</label>
                  <input 
                    type="text"
                    value={formShortName}
                    onChange={(e) => setFormShortName(e.target.value)}
                    placeholder="КазМунайГаз"
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none"
                  />
                </div>
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Код организации</label>
                  <input 
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="ORG-KMQ"
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none"
                  />
                </div>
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
                    placeholder="990140001234"
                    className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none font-mono"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Отрасль</label>
                    {showCustomIndustryInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowCustomIndustryInput(false);
                          const list = Array.from(new Set([...DEFAULT_INDUSTRIES, ...companies.map(c => c.industry).filter(Boolean)]));
                          setFormIndustry(list[0] || 'Нефть и газ');
                        }}
                        className="text-[9px] font-black text-blue-600 uppercase hover:underline"
                      >
                        Выбрать из списка
                      </button>
                    )}
                  </div>
                  {showCustomIndustryInput ? (
                    <input 
                      type="text"
                      required
                      value={formIndustry}
                      onChange={(e) => setFormIndustry(e.target.value)}
                      placeholder="Введите отрасль"
                      className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none animate-in slide-in-from-top-1 duration-200"
                    />
                  ) : (
                    <div className="relative">
                      <select
                        value={formIndustry}
                        onChange={(e) => {
                          if (e.target.value === 'CUSTOM_NEW') {
                            setShowCustomIndustryInput(true);
                            setFormIndustry('');
                          } else {
                            setFormIndustry(e.target.value);
                          }
                        }}
                        className="w-full pl-4 pr-10 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none appearance-none cursor-pointer"
                      >
                        {Array.from(new Set([...DEFAULT_INDUSTRIES, ...companies.map(c => c.industry).filter(Boolean)])).map((ind, i) => (
                          <option key={i} value={ind}>{ind}</option>
                        ))}
                        <option value="CUSTOM_NEW" className="text-blue-600 font-bold font-black">+ Добавить новую...</option>
                      </select>
                      <ChevronRight className="w-4 h-4 rotate-90 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex gap-4">
                  <div className="flex-1 flex flex-col justify-end pb-3">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        checked={formIsHead}
                        onChange={(e) => {
                           setFormIsHead(e.target.checked);
                           if(e.target.checked) setFormParentId('');
                        }}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500/20 border-slate-200"
                      />
                      <span className="text-[10px] font-black text-enterprise-navy uppercase tracking-wider">Головная компания</span>
                    </label>
                  </div>
                  {!formIsHead && (
                    <div className="flex-1">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Головная компания</label>
                      <select 
                        value={formParentId}
                        onChange={(e) => setFormParentId(e.target.value ? Number(e.target.value) : '')}
                        className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none"
                      >
                         <option value="">Не выбрано</option>
                         {companies.filter(c => c.is_head && c.id !== selectedCompanyId).map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                         ))}
                      </select>
                    </div>
                  )}
                </div>
                <div className="flex flex-col justify-end pb-1.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input 
                      type="checkbox"
                      checked={formIsActive}
                      onChange={(e) => setFormIsActive(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500/20 border-slate-200"
                    />
                    <span className="text-[10px] font-black text-enterprise-navy uppercase tracking-wider">Активная аккредитация</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Юридический адрес</label>
                <textarea 
                  rows={2}
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="г. Астана, пр. Кабанбай Батыра, 19"
                  className="w-full px-4 py-3 bg-slate-50 border border-transparent rounded-xl text-xs text-enterprise-navy font-bold focus:bg-white focus:border-blue-500/20 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none resize-none"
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
                  {submitting ? 'Сохранение...' : (modalMode === 'create' ? 'Создать' : 'Сохранить')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-4">
        {/* Search */}
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по названию, БИН, отрасли или коду..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm placeholder:text-slate-400"
          />
        </div>

        {/* Filter Industry */}
        <div className="md:col-span-3 relative">
          <select 
            value={selectedIndustry}
            onChange={(e) => setSelectedIndustry(e.target.value)}
            className="w-full px-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy outline-none shadow-sm focus:ring-2 focus:ring-blue-500/20 appearance-none cursor-pointer"
          >
            <option value="ALL">Все отрасли</option>
            {dynamicIndustries.map((ind, i) => (
              <option key={i} value={ind}>{ind}</option>
            ))}
          </select>
          <Globe className="w-3.5 h-3.5 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        {/* Filter Status */}
        <div className="md:col-span-3 relative">
          <select 
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full px-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy outline-none shadow-sm focus:ring-2 focus:ring-blue-500/20 appearance-none cursor-pointer"
          >
            <option value="ALL">Все статусы</option>
            <option value="ACTIVE">Активные</option>
            <option value="INACTIVE">Заблокированные</option>
          </select>
          <Filter className="w-3.5 h-3.5 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        {/* Filter Hierarchy */}
        <div className="md:col-span-3 relative">
          <select 
            value={hierarchyFilter}
            onChange={(e) => { setHierarchyFilter(e.target.value); setParentCompanyFilter('ALL'); }}
            className="w-full px-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy outline-none shadow-sm focus:ring-2 focus:ring-blue-500/20 appearance-none cursor-pointer"
          >
            <option value="ALL">Все типы</option>
            <option value="HEAD">Головные компании</option>
            <option value="SUBSIDIARY">Дочерние компании</option>
          </select>
          <Filter className="w-3.5 h-3.5 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        {/* Filter Specific Parent (only if SUBSIDIARY) */}
        {hierarchyFilter === 'SUBSIDIARY' && (
          <div className="md:col-span-3 relative">
            <select 
              value={parentCompanyFilter}
              onChange={(e) => setParentCompanyFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
              className="w-full px-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy outline-none shadow-sm focus:ring-2 focus:ring-blue-500/20 appearance-none cursor-pointer"
            >
              <option value="ALL">Любая головная</option>
              {companies.filter(c => c.is_head).map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <Building2 className="w-3.5 h-3.5 absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        )}
      </div>

      {/* Companies List */}
      {loading ? (
        <div className="h-[30vh] flex flex-col items-center justify-center gap-2">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest animate-pulse">Загрузка справочника...</p>
        </div>
      ) : paginatedCompanies.length === 0 ? (
        <div className="card p-12 text-center flex flex-col items-center justify-center space-y-4">
          <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center text-slate-400">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-black text-enterprise-navy uppercase tracking-wider">Ничего не найдено</h4>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Организации по заданным фильтрам отсутствуют</p>
          </div>
          <button onClick={openCreateModal} className="btn-primary py-2 px-4 text-[10px] font-black uppercase tracking-wider">Добавить компанию</button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            {paginatedCompanies.map((company) => (
              <div 
                key={company.id} 
                className={cn(
                  "card p-6 border-slate-100 hover:border-blue-500/30 hover:shadow-xl hover:shadow-blue-950/[0.03] transition-all group relative overflow-visible",
                  !company.is_active && "opacity-75 bg-slate-50/50"
                )}
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-center gap-5">
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 shadow-inner",
                      company.is_active 
                        ? "bg-slate-50 text-slate-400 group-hover:bg-blue-600 group-hover:text-white" 
                        : "bg-slate-100 text-slate-300"
                    )}>
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-black text-enterprise-navy uppercase tracking-tight group-hover:text-blue-600 transition-colors">
                          {company.name}
                        </h3>
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider",
                          company.is_active 
                            ? "bg-emerald-50 text-emerald-600 border border-emerald-100/50" 
                            : "bg-rose-50 text-rose-600 border border-rose-100/50"
                        )}>
                          {company.is_active ? 'Актив' : 'Блок'}
                        </span>
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
                        <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                          <Globe className="w-3 h-3" /> {company.industry}
                        </div>
                        <div className="w-1 h-1 bg-slate-200 rounded-full" />
                        <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                          <MapPin className="w-3 h-3" /> {company.address || 'Республика Казахстан'}
                        </div>
                        <div className="w-1 h-1 bg-slate-200 rounded-full" />
                        <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                          <Award className="w-3 h-3 text-amber-500" /> 
                          {company.is_head ? 'Головная компания' : (companies.find(c => c.id === company.parent)?.name || company.parent_holding || 'Дочерняя компания')}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-8 border-t border-slate-50 pt-3 md:pt-0 md:border-none">
                    <div className="text-left md:text-right">
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Код организации</p>
                      <p className="text-xs font-mono font-bold text-enterprise-navy">{company.code}</p>
                    </div>
                    <div className="text-left md:text-right">
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">БИН (Бизнес Идентификатор)</p>
                      <p className="text-xs font-mono font-black text-blue-600 tracking-wider">{company.bin}</p>
                    </div>

                    {/* Actions Menu */}
                    <div className="relative">
                      <button 
                        onClick={() => setActiveMenuId(activeMenuId === company.id ? null : company.id)}
                        className="p-2 text-slate-400 hover:text-blue-600 rounded-xl hover:bg-slate-50 transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {activeMenuId === company.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setActiveMenuId(null)} />
                          <div className="absolute right-0 top-full mt-1 w-40 bg-white border border-slate-100 rounded-xl shadow-xl z-20 py-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                            <button 
                              onClick={() => openEditModal(company)}
                              className="w-full text-left px-4 py-2.5 text-[10px] font-black text-enterprise-navy uppercase tracking-wider hover:bg-slate-50 flex items-center gap-2 transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-blue-600" /> Редактировать
                            </button>
                            <button 
                              onClick={() => { setDeleteConfirmId(company.id); setActiveMenuId(null); }}
                              className="w-full text-left px-4 py-2.5 text-[10px] font-black text-rose-600 uppercase tracking-wider hover:bg-rose-50/50 flex items-center gap-2 transition-colors border-t border-slate-50"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-600" /> Удалить
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Premium Pagination Control */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 gap-4">
              {/* Entries Size Select */}
              <div className="flex items-center gap-2.5">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Показывать по:</span>
                <div className="relative">
                  <select 
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                    className="pl-3 pr-8 py-1.5 bg-white border border-slate-100 rounded-xl text-[10px] font-black text-enterprise-navy uppercase outline-none shadow-sm focus:ring-2 focus:ring-blue-500/20 cursor-pointer appearance-none"
                  >
                    <option value={5}>5 строк</option>
                    <option value={10}>10 строк</option>
                    <option value={20}>20 строк</option>
                  </select>
                  <ChevronRight className="w-3.5 h-3.5 rotate-90 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                  из <span className="text-enterprise-navy">{totalItems}</span> организаций
                </span>
              </div>

              {/* Page Buttons */}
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

export default CompaniesPage;
