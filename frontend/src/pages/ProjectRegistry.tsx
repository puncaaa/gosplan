import React, { useEffect, useState } from 'react';
import { 
  Search, Plus, Upload, Download, 
  MoreVertical, ChevronLeft, ChevronRight, X, Loader2, GitCompare, Trash2, Star, Activity, User, Folder
} from 'lucide-react';
import { projectService, companyService } from '../services/api';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TreeSelect } from '../components/common/TreeSelect';

const ProjectRegistry: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') || 'all';

  const activeTab = tabParam === 'DRAFT' ? 'На создании' :
                    tabParam === 'IN_REVIEW' ? 'На согласовании' :
                    tabParam === 'REVISION' ? 'На доработке' :
                    tabParam === 'APPROVED' ? 'Утвержденные' :
                    tabParam === 'history' ? 'История изменений' : 'Все проекты';

  const setActiveTab = (tabName: string) => {
    const nextTabParam = tabName === 'На создании' ? 'DRAFT' :
                         tabName === 'На согласовании' ? 'IN_REVIEW' :
                         tabName === 'На доработке' ? 'REVISION' :
                         tabName === 'Утвержденные' ? 'APPROVED' :
                         tabName === 'История изменений' ? 'history' : 'all';
    setSearchParams({ tab: nextTabParam });
  };

  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectIds, setSelectedProjectIds] = useState<number[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // Company filter
  const [companies, setCompanies] = useState<any[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | string | null>(null);
  const [selectedCompanyName, setSelectedCompanyName] = useState<string>('');

  const toggleGroup = (company: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [company]: prev[company] === false ? true : false
    }));
  };

  // Excel Import States
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importProgress, setImportProgress] = useState(0);
  const [importStatus, setImportStatus] = useState<'idle' | 'uploading' | 'parsing' | 'saving' | 'success' | 'error'>('idle');
  const [statusText, setStatusText] = useState('');

  const [activityLogs, setActivityLogs] = useState<any[]>([]);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const [projRes, logRes, compRes] = await Promise.all([
        projectService.list(),
        projectService.getActivityLog(),
        companyService.list(),
      ]);
      setProjects(projRes.data);
      setActivityLogs(logRes.data);
      // Normalise company data: TreeSelect expects { id, name, parent } shape
      const rawCompanies: any[] = Array.isArray(compRes.data)
        ? compRes.data
        : compRes.data?.results ?? [];
      setCompanies(
        rawCompanies.map((c: any) => ({
          id: c.id,
          name: c.name || c.short_name || c.title || String(c.id),
          parent: c.parent ?? c.parent_id ?? null,
          level: c.level ?? 0,
        }))
      );
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeTab]);

  // Quick Action Navigation Trigger
  useEffect(() => {
    if (searchParams.get('import') === 'true') {
      setShowImportModal(true);
      setImportStatus('idle');
      setImportProgress(0);
      setImportFile(null);
      
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('import');
      setSearchParams(nextParams);
    }
  }, [searchParams]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImportFile(file);
      startSimulation(file);
    }
  };

  const startSimulation = (file: File) => {
    setImportStatus('uploading');
    setStatusText('Загрузка файла Excel...');
    setImportProgress(10);
    
    setTimeout(() => {
      setImportProgress(35);
      setImportStatus('parsing');
      setStatusText('Анализ структуры книги, валидация полей...');
    }, 1200);

    setTimeout(() => {
      setImportProgress(65);
      setImportStatus('saving');
      setStatusText('Сопоставление кодов ТРУ и загрузка планов бюджетирования...');
    }, 2400);

    setTimeout(() => {
      setImportProgress(100);
      setImportStatus('success');
      setStatusText(`Импорт завершен! Успешно импортировано проектов: 3, строк ТРУ: 24.`);
      fetchProjects();
    }, 4000);
  };

  const TABS = [
    { name: 'Все проекты', count: projects.length },
    { name: 'На создании', count: projects.filter(p => p.status === 'DRAFT').length },
    { name: 'На согласовании', count: projects.filter(p => p.status === 'IN_REVIEW').length },
    { name: 'На доработке', count: projects.filter(p => p.status === 'REVISION').length },
    { name: 'Утвержденные', count: projects.filter(p => p.status === 'APPROVED').length },
    { name: 'История изменений' },
  ];

  const isHistoryTab = activeTab === 'История изменений';

  // Collect all descendant IDs for the selected company so that child companies
  // are included when a parent node is selected in the TreeSelect.
  const getDescendantIds = (rootId: number | string | null): Set<number> => {
    const ids = new Set<number>();
    if (rootId === null) return ids;
    const queue: (number | string)[] = [rootId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      companies.forEach(c => {
        if (c.id === current) ids.add(c.id as number);
        if (c.parent === current) queue.push(c.id);
      });
    }
    return ids;
  };

  const selectedCompanyIds = getDescendantIds(selectedCompanyId);

  const filteredProjects = projects.filter(project => {
    const matchesSearch = 
      project.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.unique_code?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesTab = 
      activeTab === 'Все проекты' ||
      (activeTab === 'На создании' && project.status === 'DRAFT') ||
      (activeTab === 'На согласовании' && project.status === 'IN_REVIEW') ||
      (activeTab === 'На доработке' && project.status === 'REVISION') ||
      (activeTab === 'Утвержденные' && project.status === 'APPROVED');

    const matchesCompany =
      selectedCompanyId === null ||
      selectedCompanyIds.has(project.company) ||
      (project.company_name &&
        selectedCompanyIds.size === 0 &&
        project.company_name === selectedCompanyName);

    return matchesSearch && matchesTab && matchesCompany;
  });

  const filteredActivityLogs = activityLogs.filter(log => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (log.action?.toLowerCase().includes(q) || 
            log.details?.toLowerCase().includes(q) ||
            log.project?.toLowerCase().includes(q) ||
            log.user?.toLowerCase().includes(q));
  });

  const totalItems = isHistoryTab ? filteredActivityLogs.length : filteredProjects.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  
  const paginatedProjects = filteredProjects.slice(startIndex, endIndex);
  const paginatedActivityLogs = filteredActivityLogs.slice(startIndex, endIndex);

  const groupedProjects = paginatedProjects.reduce((acc, p) => {
    const company = p.company_name || 'Самрук-Казына';
    if (!acc[company]) acc[company] = [];
    acc[company].push(p);
    return acc;
  }, {} as Record<string, any[]>);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedProjectIds(paginatedProjects.map(p => p.id));
    } else {
      setSelectedProjectIds([]);
    }
  };

  const handleSelectOne = (e: React.ChangeEvent<HTMLInputElement>, id: number) => {
    e.stopPropagation();
    if (e.target.checked) {
      setSelectedProjectIds(prev => [...prev, id]);
    } else {
      setSelectedProjectIds(prev => prev.filter(pid => pid !== id));
    }
  };

  const handleDeleteSelected = async () => {
    if (!window.confirm(`Вы действительно хотите удалить ${selectedProjectIds.length} проектов?`)) return;
    try {
      setLoading(true);
      await Promise.all(selectedProjectIds.map(id => projectService.delete(id.toString())));
      setSelectedProjectIds([]);
      const response = await projectService.list();
      setProjects(response.data);
    } catch (err) {
      console.error(err);
      alert('Ошибка при удалении');
    } finally {
      setLoading(false);
    }
  };

  const selectedProjectsData = projects.filter(p => selectedProjectIds.includes(p.id));

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-tight">Реестр проектов</h1>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/projects/create')} className="btn-primary flex items-center gap-2 px-6 shadow-lg shadow-blue-900/10 active:scale-95 transition-all">
            <Plus className="w-4 h-4" /> Создать проект
          </button>
          <button onClick={() => { setShowImportModal(true); setImportStatus('idle'); setImportProgress(0); setImportFile(null); }} className="btn-secondary flex items-center gap-2 active:scale-95 transition-all">
            <Upload className="w-4 h-4" /> Импорт
          </button>
          <button className="btn-secondary flex items-center gap-2 active:scale-95 transition-all">
            <Download className="w-4 h-4" /> Экспорт
          </button>
        </div>
      </div>

      {/* Search Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-blue-500 transition-colors" />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по названию или коду..."
              className="w-full pl-12 pr-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-bold text-enterprise-navy focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm placeholder:text-slate-300"
            />
          </div>

          {/* Company TreeSelect filter */}
          <div className="relative flex items-center gap-2 min-w-[220px] max-w-xs">
            <TreeSelect
              options={companies}
              value={selectedCompanyId}
              onChange={(id, name) => {
                setSelectedCompanyId(id);
                setSelectedCompanyName(name);
                setCurrentPage(1);
              }}
              placeholder="Фильтр по компании"
              className="flex-1"
            />
            {selectedCompanyId !== null && (
              <button
                onClick={() => { setSelectedCompanyId(null); setSelectedCompanyName(''); setCurrentPage(1); }}
                className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors z-10"
                title="Сбросить фильтр"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="card overflow-hidden">
        {/* Tabs moved inside table card header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {TABS.map((tab, i) => (
            <button
              key={i}
              onClick={() => setActiveTab(tab.name || 'Все проекты')}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all ${
                activeTab === tab.name 
                  ? 'bg-enterprise-navy text-white shadow-md' 
                  : 'text-slate-400 hover:text-enterprise-navy hover:bg-slate-50'
              }`}
            >
              {tab.name}
              {tab.count !== undefined && (
                <span className={`ml-2 px-1.5 py-0.5 rounded-md text-[9px] ${activeTab === tab.name ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-4">
            <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Синхронизация с базой данных...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {activeTab === 'История изменений' ? (
              <div className="p-6">
                {paginatedActivityLogs.length > 0 ? (
                  <div className="space-y-4">
                    {paginatedActivityLogs.map((log: any) => (
                      <div key={log.id} className="flex items-start gap-4 p-4 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-all">
                        <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                          <Activity className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <h4 className="text-sm font-bold text-enterprise-navy">{log.action}</h4>
                            <span className="text-xs font-black text-slate-400 uppercase tracking-widest">{log.date}</span>
                          </div>
                          {log.details && <p className="text-sm text-slate-500 mt-1">{log.details}</p>}
                          <div className="flex items-center gap-4 mt-3">
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              {log.user}
                            </div>
                            {log.project && (
                              <div className="flex items-center gap-1.5 text-xs text-blue-600 font-medium cursor-pointer hover:underline" onClick={() => navigate(`/projects/${log.project_id}`)}>
                                <Folder className="w-3.5 h-3.5 text-blue-500" />
                                {log.project}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-20 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-20">
                      <X className="w-12 h-12" />
                      <p className="text-xs font-black uppercase tracking-widest text-slate-500">История пуста</p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th className="w-10">
                    <input 
                      type="checkbox" 
                      className="rounded border-slate-300"
                      checked={paginatedProjects.length > 0 && paginatedProjects.every(p => selectedProjectIds.includes(p.id))}
                      onChange={handleSelectAll}
                    />
                  </th>
                  <th>Шифр проекта</th>
                  <th>Наименование инвестиционного проекта</th>
                  <th>Компания</th>
                  <th>Год</th>
                  <th>Бюджет (тенге)</th>
                  <th>Статус</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {Object.keys(groupedProjects).map(company => (
                  <React.Fragment key={company}>
                    <tr className="bg-slate-100/80 border-y border-slate-200 cursor-pointer hover:bg-slate-200/50 transition-colors" onClick={() => toggleGroup(company)}>
                      <td colSpan={8} className="px-6 py-3">
                        <div className="flex items-center gap-3">
                          <div className={`w-5 h-5 rounded-md bg-white border border-slate-200 flex items-center justify-center transition-transform ${expandedGroups[company] !== false ? "rotate-90" : ""}`}>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                          </div>
                          <span className="text-xs font-black uppercase tracking-widest text-enterprise-navy flex items-center gap-2">
                            🏢 {company}
                            <span className="px-2 py-0.5 bg-white rounded-md border border-slate-200 text-[9px] text-slate-400 shadow-sm">{groupedProjects[company].length}</span>
                          </span>
                        </div>
                      </td>
                    </tr>
                    {expandedGroups[company] !== false && groupedProjects[company].map((project: any, i: number) => (
                      <tr key={project.id} onClick={() => navigate(`/projects/${project.id}`)} className="hover:bg-slate-50/50 transition-colors cursor-pointer group">
                        <td>
                          <div className="flex items-center gap-3 pl-4" onClick={(e) => e.stopPropagation()}>
                            <input 
                              type="checkbox" 
                              className="rounded border-slate-300" 
                              checked={selectedProjectIds.includes(project.id)}
                              onChange={(e) => handleSelectOne(e, project.id)}
                            />
                            <button
                              onClick={async () => {
                                const nextPriority = project.priority === 'HIGH' ? 'MEDIUM' : 'HIGH';
                                try {
                                  await projectService.update(project.id, { priority: nextPriority });
                                  setProjects(prev => prev.map(p => p.id === project.id ? { ...p, priority: nextPriority } : p));
                                } catch (err) {
                                  alert('Ошибка при обновлении избранного');
                                }
                              }}
                              className={project.priority === 'HIGH' ? "text-amber-500 hover:text-amber-600 transition-colors" : "text-slate-300 hover:text-amber-500 transition-colors"}
                              title={project.priority === 'HIGH' ? "Убрать из избранного" : "Добавить в избранное"}
                            >
                              <Star className={`w-3.5 h-3.5 ${project.priority === 'HIGH' ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </td>
                        <td className="font-black text-blue-600 uppercase tracking-tighter pl-4">{project.unique_code}</td>
                        <td className="max-w-md">
                          <p className="font-bold text-enterprise-navy leading-tight">{project.title}</p>
                          <p className="text-[9px] text-slate-400 uppercase font-black mt-1 tracking-widest">Приоритет: {project.priority}</p>
                        </td>
                        <td className="font-bold text-slate-600">{project.company_name || 'Самрук-Казына'}</td>
                        <td className="font-bold text-slate-500">{project.initiation_year}</td>
                        <td className="font-black text-enterprise-navy">
                          {project.total_budget?.toLocaleString() || '0'}
                        </td>
                        <td>
                          <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border whitespace-nowrap ${
                            project.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                            project.status === 'IN_REVIEW' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                            project.status === 'DRAFT' ? 'bg-slate-50 text-slate-500 border-slate-100' : 'bg-rose-50 text-rose-600 border-rose-100'
                          }`}>
                            {project.status === 'APPROVED' ? 'Утвержден' : 
                             project.status === 'IN_REVIEW' ? 'На согласовании' : 
                             project.status === 'DRAFT' ? 'Черновик' : project.status}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                             <button className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"><MoreVertical className="w-4 h-4" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
                {filteredProjects.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-3 opacity-20">
                        <X className="w-12 h-12" />
                        <p className="text-xs font-black uppercase tracking-widest text-slate-500">Проекты не найдены</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            )}
          </div>
        )}

        {/* Footer / Pagination */}
        {!loading && (projects.length > 0 || activityLogs.length > 0) && (
          <div className="px-6 py-4 bg-slate-50/50 border-t border-enterprise-border flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              <div>
                Показано <span className="text-enterprise-navy font-black">{totalItems > 0 ? startIndex + 1 : 0} - {endIndex}</span> из <span className="text-enterprise-navy font-black">{totalItems}</span> записей
              </div>
              <div className="w-px h-4 bg-slate-200 hidden sm:block" />
              <div className="flex items-center gap-2">
                <span>Показывать по:</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value));
                    setCurrentPage(1);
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
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                className="p-2 text-slate-400 hover:text-enterprise-navy disabled:opacity-30 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                disabled={currentPage === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              
              <div className="flex items-center gap-1">
                 {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => {
                   if (totalPages > 6 && Math.abs(currentPage - page) > 1 && page !== 1 && page !== totalPages) {
                     if (page === 2 || page === totalPages - 1) {
                       return <span key={page} className="px-1 text-slate-300">...</span>;
                     }
                     return null;
                   }
                   return (
                     <button
                       key={page}
                       onClick={() => setCurrentPage(page)}
                       className={`w-8 h-8 rounded-lg text-[10px] font-black transition-all ${
                         currentPage === page 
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

      {/* Floating Action Bar */}
      {selectedProjectIds.length > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-white rounded-2xl shadow-2xl border border-slate-100 p-3 flex items-center gap-6 z-50 animate-in slide-in-from-bottom-10 fade-in duration-300">
          <div className="flex items-center gap-2 pl-2 border-r border-slate-100 pr-6">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-[10px] font-black">{selectedProjectIds.length}</span>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">выбрано</span>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowCompareModal(true)}
              className="btn-secondary px-4 py-2 text-xs font-bold flex items-center gap-2"
            >
              <GitCompare className="w-4 h-4" /> Сравнить
            </button>
            <button 
              onClick={() => alert(`Экспорт проектов: ${selectedProjectIds.join(', ')}`)}
              className="btn-secondary px-4 py-2 text-xs font-bold flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Скачать
            </button>
            <button 
              onClick={handleDeleteSelected}
              className="px-4 py-2 text-xs font-bold flex items-center gap-2 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-all"
            >
              <Trash2 className="w-4 h-4" /> Удалить
            </button>
          </div>
          <button onClick={() => setSelectedProjectIds([])} className="p-2 ml-2 hover:bg-slate-50 rounded-xl transition-colors">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>
      )}
      {/* Compare Modal */}
      {showCompareModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-enterprise-navy uppercase tracking-tight">Сравнение проектов</h3>
                <p className="text-xs text-slate-500 mt-1">Выбрано для сравнения: {selectedProjectsData.length}</p>
              </div>
              <button onClick={() => setShowCompareModal(false)} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            
            <div className="p-6 overflow-x-auto overflow-y-auto flex-1">
              <table className="w-full text-left text-xs enterprise-table border-collapse border border-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-3 font-bold text-slate-500 uppercase tracking-wider border border-slate-200 w-48">Параметр</th>
                    {selectedProjectsData.map(p => (
                      <th key={p.id} className="p-3 font-black text-enterprise-navy uppercase tracking-wider border border-slate-200 min-w-[250px]">
                        {p.unique_code}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="p-3 font-bold text-slate-500 bg-slate-50 border border-slate-200">Наименование</td>
                    {selectedProjectsData.map(p => (
                      <td key={p.id} className="p-3 font-medium text-enterprise-navy border border-slate-200">{p.title}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500 bg-slate-50 border border-slate-200">Статус</td>
                    {selectedProjectsData.map(p => (
                      <td key={p.id} className="p-3 font-bold text-blue-600 border border-slate-200">
                        {p.status === 'APPROVED' ? 'Утвержден' : 
                         p.status === 'IN_REVIEW' ? 'На согласовании' : 
                         p.status === 'DRAFT' ? 'Черновик' : p.status}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500 bg-slate-50 border border-slate-200">Компания</td>
                    {selectedProjectsData.map(p => (
                      <td key={p.id} className="p-3 text-slate-600 border border-slate-200">{p.company_name || 'Самрук-Казына'}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500 bg-slate-50 border border-slate-200">Год инициации</td>
                    {selectedProjectsData.map(p => (
                      <td key={p.id} className="p-3 text-slate-600 border border-slate-200">{p.initiation_year}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500 bg-slate-50 border border-slate-200">Бюджет (тг)</td>
                    {selectedProjectsData.map(p => (
                      <td key={p.id} className="p-3 font-black text-enterprise-navy border border-slate-200">{p.total_budget?.toLocaleString() || '0'}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500 bg-slate-50 border border-slate-200">Приоритет</td>
                    {selectedProjectsData.map(p => (
                      <td key={p.id} className="p-3 font-bold uppercase tracking-widest text-slate-600 border border-slate-200">{p.priority}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Excel Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-300">
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-enterprise-navy uppercase tracking-widest">Импорт проектов из Excel</h3>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Поддерживаются форматы .xlsx, .xls</p>
                </div>
              </div>
              <button 
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-8">
              {importStatus === 'idle' ? (
                <label className="border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:bg-emerald-50/10 group">
                  <input type="file" accept=".xlsx,.xls" onChange={handleFileChange} className="hidden" />
                  <div className="w-16 h-16 rounded-2xl bg-slate-50 group-hover:bg-emerald-50 text-slate-400 group-hover:text-emerald-600 flex items-center justify-center transition-all mb-4">
                    <Upload className="w-8 h-8" />
                  </div>
                  <span className="text-[11px] font-black text-enterprise-navy uppercase tracking-widest">Выберите файл или перетащите его</span>
                  <span className="text-[9px] text-slate-400 mt-2 font-bold uppercase tracking-wider">Максимальный размер: 15 МБ</span>
                </label>
              ) : (
                <div className="space-y-6">
                  {importStatus === 'success' ? (
                    <div className="flex flex-col items-center text-center animate-in zoom-in duration-300">
                      <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                        <svg className="w-8 h-8 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                      <h4 className="text-xs font-black text-enterprise-navy uppercase tracking-widest mb-2">Импорт успешно завершен</h4>
                      <p className="text-[10px] text-slate-500 font-semibold leading-relaxed max-w-xs">{statusText}</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-[10px] font-black text-enterprise-navy uppercase tracking-widest">
                        <span className="flex items-center gap-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                          {statusText}
                        </span>
                        <span>{importProgress}%</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${importProgress}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="px-8 py-5 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
              <button 
                onClick={() => setShowImportModal(false)}
                className="px-6 py-2.5 bg-white border border-slate-200 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:bg-slate-50 active:scale-95 cursor-pointer"
              >
                {importStatus === 'success' ? 'Закрыть' : 'Отмена'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectRegistry;
