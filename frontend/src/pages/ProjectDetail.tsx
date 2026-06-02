import React, { useState } from 'react';
import { 
  CheckCircle2, XCircle, Undo2, Calendar, User, 
  ArrowUpRight, AlertCircle, TrendingDown, Clock,
  MessageSquare, FileText, ChevronRight, Wallet, ShieldCheck, Database, Download, Eye, Target, Upload
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useParams, useNavigate } from 'react-router-dom';
import { projectService, userService } from '../services/api';
import api from '../services/api';
import { Loader2, ArrowLeft, Star, Plus, Trash2, Edit, Save, Settings, X, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import { ESignatureModal } from '../components/common/ESignatureModal';
import ProjectDiffViewer from '../components/common/ProjectDiffViewer';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const getStatusBadgeClasses = (status: string) => {
  switch(status) {
    case 'APPROVED': return "bg-emerald-100 text-emerald-600";
    case 'IN_REVIEW': return "bg-blue-100 text-blue-600";
    case 'REVISION': return "bg-rose-100 text-rose-600";
    case 'DRAFT': return "bg-slate-100 text-slate-600";
    default: return "bg-slate-100 text-slate-600";
  }
}

const getStatusDotClass = (status: string) => {
  switch(status) {
    case 'APPROVED': return "bg-emerald-500";
    case 'IN_REVIEW': return "bg-blue-500";
    case 'REVISION': return "bg-rose-500";
    case 'DRAFT': return "bg-slate-500";
    default: return "bg-slate-500";
  }
}

const getStatusTextClass = (status: string) => {
  switch(status) {
    case 'APPROVED': return "text-emerald-600";
    case 'IN_REVIEW': return "text-blue-600";
    case 'REVISION': return "text-rose-600";
    case 'DRAFT': return "text-slate-600";
    default: return "text-slate-600";
  }
}

const getStatusLabel = (status: string) => {
  switch(status) {
    case 'APPROVED': return "Утвержден";
    case 'IN_REVIEW': return "На согласовании";
    case 'REVISION': return "На доработке";
    case 'DRAFT': return "Черновик";
    default: return status;
  }
}

const ProjectDetail: React.FC = () => {
  const { user } = useAuth();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const onBack = () => navigate('/registry');
  const [activeTab, setActiveTab] = useState('info');
  const [audits, setAudits] = useState<any[]>([]);
  const [project, setProject] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [commentText, setCommentText] = useState('');

  // Versions State
  const [selectedVersions, setSelectedVersions] = useState<any[]>([]);

  // Audit State
  const [auditFilter, setAuditFilter] = useState('ALL');

  const [showSignModal, setShowSignModal] = useState(false);
  const [signAction, setSignAction] = useState<((hash: string) => void) | null>(null);
  const [signDocTitle, setSignDocTitle] = useState('');

  // Editing Passport States
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Modal State
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    action: () => void;
    variant?: 'primary' | 'danger' | 'warning';
  }>({
    isOpen: false,
    title: '',
    message: '',
    action: () => {},
    variant: 'primary'
  });
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editGoal, setEditGoal] = useState('');

  const startEditingInfo = () => {
    setEditTitle(project.title || '');
    setEditDescription(project.description || '');
    setEditGoal(project.expected_results || '');
    setIsEditingInfo(true);
  };

  const handleSaveInfo = async () => {
    try {
      await projectService.update(project.id, {
        title: editTitle,
        description: editDescription,
        expected_results: editGoal,
      });
      setProject({
        ...project,
        title: editTitle,
        description: editDescription,
        expected_results: editGoal,
      });
      setIsEditingInfo(false);
    } catch (err) {
      console.error(err);
      alert('Не удалось сохранить изменения по проекту');
    }
  };

  // Route Customization States
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [modalRouteSteps, setModalRouteSteps] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isSavingRoute, setIsSavingRoute] = useState(false);

  const openRouteModal = async () => {
    try {
      const res = await userService.list();
      setUsers(res.data);
    } catch (err) {
      console.error(err);
    }

    if (project.route_steps && project.route_steps.length > 0) {
      setModalRouteSteps(project.route_steps.map((step: any, idx: number) => ({
        id: idx + 1,
        role: step.name || 'Согласующий',
        user: step.user_email || step.user || '',
        type: step.status === 'Утвержден' || step.name.includes('директор') || step.name.includes('Директор') ? 'Утверждение' : 'Согласование'
      })));
    } else {
      setModalRouteSteps([{ id: 1, role: 'Согласующий', user: '', type: 'Согласование' }]);
    }
    setShowRouteModal(true);
  };

  const addModalStep = () => {
    const nextId = modalRouteSteps.length + 1;
    setModalRouteSteps([...modalRouteSteps, { id: nextId, role: 'Согласующий', user: '', type: 'Согласование' }]);
  };

  const removeModalStep = (id: number) => {
    const remaining = modalRouteSteps.filter(s => s.id !== id);
    const reindexed = remaining.map((s, idx) => ({ ...s, id: idx + 1 }));
    setModalRouteSteps(reindexed);
  };

  const updateModalStep = (id: number, data: any) => {
    setModalRouteSteps(modalRouteSteps.map(s => s.id === id ? { ...s, ...data } : s));
  };

  const handleSaveRoute = async () => {
    setIsSavingRoute(true);
    try {
      await projectService.update(project.id, { routeSteps: modalRouteSteps });
      const res = await projectService.get(project.id);
      setProject(res.data);
      setShowRouteModal(false);
    } catch (err) {
      console.error(err);
      alert('Ошибка при сохранении маршрута согласования');
    } finally {
      setIsSavingRoute(false);
    }
  };

  const handleDeleteProject = async () => {
    setModalConfig({
      isOpen: true,
      title: 'Удаление проекта',
      message: 'Вы уверены, что хотите безвозвратно удалить этот черновик проекта?',
      variant: 'danger',
      action: async () => {
        try {
          await projectService.delete(project.id);
          navigate('/registry');
        } catch (error) {
          console.error(error);
          alert('Ошибка при удалении черновика');
        }
      }
    });
  };

  const handleReturnRevision = async () => {
    setModalConfig({
      isOpen: true,
      title: 'Возврат на доработку',
      message: 'Вы уверены, что хотите вернуть проект на доработку?',
      variant: 'warning',
      action: async () => {
        try {
          await projectService.returnRevision(project.id);
          window.location.reload();
        } catch (error) {
          console.error(error);
          alert('Ошибка при возврате на доработку');
        }
      }
    });
  };

  const handleApprove = async () => {
    const comments = prompt('Введите комментарий к согласованию:', 'Согласовано');
    if (comments === null) return;
    
    setSignDocTitle(`Согласование: ${project.unique_code} - ${project.title}`);
    setSignAction(() => async (hash: string) => {
      try {
        await projectService.approveStep(project.id, comments, hash);
        alert('Проект успешно согласован на данном этапе!');
        window.location.reload();
      } catch (error: any) {
        console.error(error);
        alert(error.response?.data?.detail || 'Ошибка при согласовании');
      }
    });
    setShowSignModal(true);
  };

  const handleResubmit = async () => {
    if (!project.route_steps || project.route_steps.length === 0) {
      alert('Невозможно отправить проект на согласование, так как для него не настроен маршрут согласования. Пожалуйста, настройте маршрут.');
      return;
    }
    
    setModalConfig({
      isOpen: true,
      title: 'Отправка на согласование',
      message: 'Вы уверены, что хотите отправить этот проект на согласование? Он будет заблокирован для редактирования на время рассмотрения.',
      variant: 'primary',
      action: () => {
        setModalConfig(prev => ({ ...prev, isOpen: false }));
        setSignDocTitle(`Проект: ${project.unique_code} - ${project.title}`);
        setSignAction(() => async (hash: string) => {
          try {
            await projectService.startApproval(project.id, hash);
            window.location.reload();
          } catch (error: any) {
            console.error(error);
            alert(error.response?.data?.detail || 'Ошибка при отправке на согласование');
          }
        });
        setShowSignModal(true);
      }
    });
  };

  const handleSendComment = async () => {
    if (!commentText.trim()) return;
    try {
      await projectService.addComment(project.id, commentText);
      setCommentText('');
      // Refresh project to get new comments
      const res = await projectService.get(project.id);
      setProject(res.data);
    } catch (error) {
      console.error(error);
      alert('Ошибка при отправке комментария');
    }
  };

  const [favoriteToggling, setFavoriteToggling] = useState(false);
  const toggleFavorite = async () => {
    if (!project) return;
    setFavoriteToggling(true);
    try {
      const nextPriority = project.priority === 'HIGH' ? 'MEDIUM' : 'HIGH';
      await projectService.update(project.id, { priority: nextPriority });
      setProject({ ...project, priority: nextPriority });
    } catch (err) {
      console.error(err);
      alert('Ошибка при изменении статуса избранного');
    } finally {
      setFavoriteToggling(false);
    }
  };

  const fetchProjectData = () => {
    if (id) {
      setLoading(true);
      projectService.get(id)
        .then(res => {
          setProject(res.data);
          setLoading(false);
          // Fetch audits
          projectService.getAudits(id).then(aRes => setAudits(aRes.data)).catch(console.error);
        })
        .catch(err => {
          console.error(err);
          setLoading(false);
        });
    }
  };

  React.useEffect(() => {
    fetchProjectData();
  }, [id]);

  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{status: string, message: string, errors: string[]} | null>(null);

  // Excel Validator State
  const [xlsxValidating, setXlsxValidating] = useState(false);
  const [xlsxErrors, setXlsxErrors] = useState<{row: number, error: string}[]>([]);
  const [xlsxValidRows, setXlsxValidRows] = useState<any[]>([]);
  const [xlsxValid, setXlsxValid] = useState<boolean | null>(null);

  const handleXlsxValidate = async (file: File) => {
    setXlsxValidating(true);
    setXlsxErrors([]);
    setXlsxValidRows([]);
    setXlsxValid(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/projects/api/excel/validate/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const data = res.data;
      setXlsxValid(data.valid);
      setXlsxErrors(data.errors || []);
      setXlsxValidRows(data.valid_rows || []);
    } catch (err: any) {
      setXlsxValid(false);
      setXlsxErrors([{ row: 0, error: err?.response?.data?.detail || err.message || 'Ошибка при валидации файла' }]);
      setXlsxValidRows([]);
    } finally {
      setXlsxValidating(false);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile || !project) return;
    setImporting(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append('file', importFile);
      formData.append('project_id', project.id.toString());
      const res = await fetch('http://localhost:8000/api/budget/facts/import/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });
      const data = await res.json();
      setImportResult(data);
      if (res.ok) {
        fetchProjectData();
      }
    } catch (err: any) {
      setImportResult({ status: 'error', message: err.message, errors: [] });
    } finally {
      setImporting(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center py-20">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Загрузка данных проекта...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="h-full flex flex-col items-center justify-center py-20">
        <XCircle className="w-16 h-16 text-rose-500 mb-4" />
        <h2 className="text-xl font-black text-enterprise-navy uppercase">Проект не найден</h2>
        <button onClick={onBack} className="mt-4 text-blue-600 font-bold hover:underline">Вернуться в реестр</button>
      </div>
    );
  }

  const TABS = [
    { id: 'info', name: 'Информация о проекте' },
    { id: 'budget', name: 'Бюджет проекта' },
    { id: 'risks', name: 'Риски проекта' },
    { id: 'offers', name: 'Коммерческие предложения' },
    { id: 'payments', name: 'Условия оплаты' },
    { id: 'docs', name: 'Документы' },
    { id: 'audit', name: 'Глубокий аудит' },
    { id: 'versions', name: 'Версии' },
  ];

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">
      <ConfirmationModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        variant={modalConfig.variant}
        onConfirm={modalConfig.action}
        onCancel={() => setModalConfig({ ...modalConfig, isOpen: false })}
      />
      <ESignatureModal
        isOpen={showSignModal}
        onClose={() => setShowSignModal(false)}
        documentTitle={signDocTitle}
        onSign={(hash) => {
          setShowSignModal(false);
          if (signAction) signAction(hash);
        }}
      />
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-xl transition-all text-slate-400 hover:text-enterprise-navy">
             <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              {isEditingInfo ? (
                <input 
                  type="text" 
                  value={editTitle} 
                  onChange={(e) => setEditTitle(e.target.value)} 
                  className="bg-white border border-slate-200 rounded-xl px-3 py-1 text-xl font-bold text-enterprise-text-primary focus:ring-2 focus:ring-blue-500/20 outline-none"
                />
              ) : (
                <h1 className="text-2xl font-bold text-enterprise-text-primary">{project.title}</h1>
              )}
              <button 
                onClick={toggleFavorite} 
                disabled={favoriteToggling}
                className={cn(
                  "p-1.5 rounded-xl border border-slate-100 hover:border-amber-200 transition-all cursor-pointer",
                  project.priority === 'HIGH' ? "text-amber-500 bg-amber-50" : "text-slate-300 hover:text-amber-500 hover:bg-slate-50"
                )}
                title={project.priority === 'HIGH' ? "Убрать из избранного" : "Добавить в избранное"}
              >
                <Star className={cn("w-4 h-4", project.priority === 'HIGH' && "fill-current")} />
              </button>
              <span className={cn(
                "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                getStatusBadgeClasses(project.status)
              )}>
                {getStatusLabel(project.status)}
              </span>
              {project.is_signed && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-600 border border-emerald-200">
                  <ShieldCheck className="w-3 h-3" />
                  Подписано ЭЦП
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-1">Проект {project.unique_code} в статусе «{getStatusLabel(project.status)}».</p>
          </div>
        </div>
        <div className="flex gap-3">
          {(project.status === 'DRAFT' || project.status === 'REVISION') && (user?.role === 'ADMIN' || user?.role === 'INITIATOR') && (
            <>
              {isEditingInfo ? (
                <>
                  <button 
                    onClick={handleSaveInfo}
                    className="btn-primary px-6 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 border-emerald-600 transition-all"
                  >
                    <Save className="w-3.5 h-3.5 mr-2 inline" /> Сохранить изменения
                  </button>
                  <button 
                    onClick={() => setIsEditingInfo(false)}
                    className="btn-secondary px-6 py-2 text-xs font-bold text-slate-600 border-slate-200 hover:bg-slate-50 transition-all"
                  >
                    Отмена
                  </button>
                </>
              ) : (
                <>
                  <button 
                    onClick={startEditingInfo}
                    className="btn-secondary px-6 py-2 text-xs font-bold text-blue-600 border-blue-200 hover:bg-blue-50 transition-all"
                  >
                    <Edit className="w-3.5 h-3.5 mr-2 inline" /> Редактировать паспорт
                  </button>
                  <button 
                    onClick={() => navigate(`/projects/create?edit=${project.id}`)}
                    className="btn-primary px-6 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 border-blue-600 transition-all"
                  >
                    <Settings className="w-3.5 h-3.5 mr-2 inline" /> Редактировать всё (Мастер)
                  </button>
                </>
              )}
            </>
          )}
          {project.status === 'DRAFT' && (user?.role === 'ADMIN' || user?.role === 'INITIATOR') && !isEditingInfo && (
            <button 
              onClick={handleDeleteProject}
              className="btn-secondary px-6 py-2 text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50 hover:border-rose-300 transition-all"
            >
              <Trash2 className="w-3.5 h-3.5 mr-2 inline" /> Удалить черновик
            </button>
          )}
          {project.status === 'DRAFT' || project.status === 'REVISION' ? (
            !isEditingInfo && <button onClick={handleResubmit} className="btn-primary px-6 py-2 text-xs font-bold transition-all"><Upload className="w-3 h-3 mr-2 inline" /> Отправить на согласование</button>
          ) : (
            user?.role !== 'INITIATOR' && (
              <button onClick={handleReturnRevision} className="btn-secondary px-6 py-2 text-xs font-bold text-blue-600 border-blue-200 hover:bg-blue-50 transition-all"><Undo2 className="w-3 h-3 mr-2 inline" /> Вернуть на доработку</button>
            )
          )}
          <button onClick={() => window.open(`http://localhost:8000/api/v1/core/projects/${project.id}/print-html/`, '_blank')} className="btn-secondary px-6 py-2 text-xs font-bold text-slate-600 border-slate-200 hover:bg-slate-50 transition-all"><FileText className="w-3 h-3 mr-2 inline" /> Паспорт в PDF</button>
          <button onClick={() => setShowHistoryModal(true)} className="btn-secondary px-6 py-2 text-xs font-bold text-blue-600 border-blue-200 hover:bg-blue-50 transition-all"><Clock className="w-3 h-3 mr-2 inline" /> История согласования</button>
        </div>
      </div>

      {/* Identification Header */}
      <div className="card p-6">
        <div className="grid grid-cols-6 gap-8 text-xs">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Код проекта</p>
            <p className="font-bold text-enterprise-text-primary">{project.unique_code}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Компания</p>
            <p className="font-bold text-enterprise-text-primary">{project.company_name || 'Самрук-Казына'}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Год инициации</p>
            <p className="font-bold text-enterprise-text-primary">{project.initiation_year}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Тип проекта</p>
            <p className="font-bold text-enterprise-text-primary">{project.project_type}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Статус проекта</p>
            <div className="flex items-center gap-1.5 mt-1">
              <div className={cn("w-1.5 h-1.5 rounded-full", getStatusDotClass(project.status))} />
              <span className={cn("font-bold uppercase tracking-wider", getStatusTextClass(project.status))}>
                {getStatusLabel(project.status)}
              </span>
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Приоритет</p>
            <p className="font-bold text-enterprise-text-primary uppercase">{project.priority}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-8 border-b border-enterprise-border">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "pb-4 text-xs font-bold transition-all relative",
              activeTab === tab.id ? "text-blue-600" : "text-slate-400 hover:text-slate-600"
            )}
          >
            {tab.name}
            {activeTab === tab.id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Main Content */}
        <div className="col-span-8 space-y-6">
          {activeTab === 'info' && (
            <>
              <h3 className="font-bold text-sm uppercase tracking-widest text-enterprise-navy">Сводная информация</h3>
              
              <div className="grid grid-cols-3 gap-6">
                 <SummaryCard title="Бюджет проекта" icon={Wallet} color="text-purple-600 bg-purple-50" 
                   lines={['Общий бюджет', `${(project.total_budget || 0).toLocaleString()} тг.`, `CAPEX: ${(project.capex_amount || 0).toLocaleString()} тг.`, `OPEX: ${(project.opex_amount || 0).toLocaleString()} тг.`]} 
                   onClick={() => setActiveTab('budget')} />
                 
                 <SummaryCard title="Риски проекта" icon={ShieldCheck} color="text-amber-600 bg-amber-50" 
                   lines={['Индекс риска', `${project.risk_index || 0}%`, 'Активных рисков:', project.risks_count || '0']} 
                   onClick={() => setActiveTab('risks')} />

                 <SummaryCard title="KPI проекта" icon={Target} color="text-blue-600 bg-blue-50" 
                   lines={['Всего показателей', project.kpis_count || '0', 'Выполнение:', '94%']} 
                   onClick={() => alert('KPI Dashboard в разработке')} />
              </div>

              <section className="space-y-4 pt-4 border-t border-slate-100">
                 <div>
                   <h4 className="text-xs font-bold text-enterprise-navy uppercase tracking-widest mb-2">Описание проекта</h4>
                   {isEditingInfo ? (
                     <textarea
                       value={editDescription}
                       onChange={(e) => setEditDescription(e.target.value)}
                       className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs min-h-[100px] focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                     />
                   ) : (
                     <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                       {project.description || "Описание не указано."}
                     </p>
                   )}
                 </div>
                 <div>
                   <h4 className="text-xs font-bold text-enterprise-navy uppercase tracking-widest mb-2">Цели проекта</h4>
                   {isEditingInfo ? (
                     <textarea
                       value={editGoal}
                       onChange={(e) => setEditGoal(e.target.value)}
                       className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs min-h-[100px] focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                     />
                   ) : (
                     <div className="text-xs text-slate-600 space-y-1 whitespace-pre-line">
                       {project.expected_results || "Цели не указаны."}
                     </div>
                   )}
                 </div>
              </section>

              {/* Comments Section */}
              <section className="pt-8 card p-6">
                <h4 className="text-xs font-bold text-enterprise-navy uppercase tracking-widest mb-4">Комментарии</h4>
                <div className="space-y-4 mb-6 max-h-[300px] overflow-y-auto pr-2">
                  {project.comments && project.comments.length > 0 ? (
                    project.comments.map((comment: any) => (
                      <div key={comment.id} className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                        <p className="text-[10px] font-bold text-blue-600 mb-1">{comment.user} ({comment.role})</p>
                        <p className="text-xs text-slate-600 leading-relaxed">{comment.text}</p>
                        <p className="text-[9px] text-slate-400 mt-2 text-right">{comment.created_at}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">Комментариев пока нет.</p>
                  )}
                </div>
                <div className="relative">
                  <textarea 
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Введите комментарий..." 
                    className="w-full p-4 bg-white border border-enterprise-border rounded-xl text-xs min-h-[100px] focus:ring-2 focus:ring-blue-500 transition-all outline-none" 
                  />
                  <button 
                    onClick={handleSendComment}
                    className="absolute right-4 bottom-4 btn-primary px-6 py-1.5 text-xs"
                  >
                    Отправить
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'budget' && (
            <div className="card p-8">
              <div className="flex justify-between items-center mb-6">
                <h3 className="font-black text-lg text-enterprise-navy uppercase border-l-4 border-purple-500 pl-4 tracking-tight">Бюджет проекта</h3>
                <button onClick={() => { setShowImportModal(true); setImportResult(null); setImportFile(null); }} className="btn-primary text-xs px-4 py-2 flex items-center gap-2 bg-purple-600 hover:bg-purple-700 border-purple-600">
                  <Upload className="w-4 h-4" /> Загрузить План-Факт
                </button>
              </div>
              {project.budget_items && project.budget_items.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="p-3 font-bold uppercase tracking-wider">Категория</th>
                        <th className="p-3 font-bold uppercase tracking-wider">Код ТРУ</th>
                        <th className="p-3 font-bold uppercase tracking-wider">Поставщик</th>
                        <th className="p-3 font-bold uppercase tracking-wider text-right">Сумма (тг)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {project.budget_items.map((b: any) => (
                        <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3 font-medium text-enterprise-navy">{b.category}</td>
                          <td className="p-3 text-slate-600">{b.tru_code}</td>
                          <td className="p-3 text-slate-600">{b.vendor_name || '-'}</td>
                          <td className="p-3 font-bold text-enterprise-navy text-right">{b.total_amount.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-slate-400 text-xs italic">Данные о бюджете не найдены.</p>
              )}
            </div>
          )}

          {activeTab === 'risks' && (
            <div className="card p-8">
              <h3 className="font-black text-lg text-enterprise-navy uppercase border-l-4 border-amber-500 pl-4 tracking-tight mb-6">Риски проекта</h3>
              {project.project_risks && project.project_risks.length > 0 ? (
                <div className="grid grid-cols-2 gap-4">
                  {project.project_risks.map((r: any) => (
                    <div key={r.id} className="p-4 border border-slate-100 rounded-xl hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-bold text-enterprise-navy text-sm">{r.title}</h4>
                      </div>
                      <div className="flex gap-2 text-[10px] font-bold uppercase tracking-widest mt-4">
                        <span className={cn("px-2 py-1 rounded", r.probability === 'High' || r.probability === 'Critical' ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600")}>Вероятность: {r.probability}</span>
                        <span className={cn("px-2 py-1 rounded", r.impact === 'High' || r.impact === 'Critical' ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600")}>Влияние: {r.impact}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 text-xs italic">Реестр рисков пуст.</p>
              )}
            </div>
          )}

          {activeTab === 'offers' && (
            <div className="card p-8">
              <h3 className="font-black text-lg text-enterprise-navy uppercase border-l-4 border-emerald-500 pl-4 tracking-tight mb-6">Коммерческие предложения</h3>
              {project.offers && project.offers.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="p-3 font-bold uppercase tracking-wider">Контрагент</th>
                        <th className="p-3 font-bold uppercase tracking-wider">№ КП</th>
                        <th className="p-3 font-bold uppercase tracking-wider">Дата</th>
                        <th className="p-3 font-bold uppercase tracking-wider text-right">Сумма</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {project.offers.map((o: any) => (
                        <tr key={o.id} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3 font-medium text-enterprise-navy">{o.vendor_name}</td>
                          <td className="p-3 text-slate-600">{o.number}</td>
                          <td className="p-3 text-slate-600">{o.date || '-'}</td>
                          <td className="p-3 font-bold text-enterprise-navy text-right">{o.amount.toLocaleString()} {o.currency}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-slate-400 text-xs italic">Список коммерческих предложений пуст.</p>
              )}
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="card p-8">
              <h3 className="font-black text-lg text-enterprise-navy uppercase border-l-4 border-blue-500 pl-4 tracking-tight mb-6">Условия оплаты</h3>
              {project.payment_conditions && project.payment_conditions.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="p-3 font-bold uppercase tracking-wider">Объект</th>
                        <th className="p-3 font-bold uppercase tracking-wider">Вид платежа</th>
                        <th className="p-3 font-bold uppercase tracking-wider">Условие</th>
                        <th className="p-3 font-bold uppercase tracking-wider text-right">%</th>
                        <th className="p-3 font-bold uppercase tracking-wider text-right">Сумма (тг)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {project.payment_conditions.map((p: any) => (
                        <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3 font-medium text-enterprise-navy">{p.object_name}</td>
                          <td className="p-3 text-slate-600">{p.payment_type}</td>
                          <td className="p-3 text-slate-600">{p.term || '-'}</td>
                          <td className="p-3 font-bold text-emerald-600 text-right">{p.percent}%</td>
                          <td className="p-3 font-bold text-enterprise-navy text-right">{p.amount.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-slate-400 text-xs italic">Условия оплаты не заданы.</p>
              )}
            </div>
          )}

          {activeTab === 'docs' && (
            <div className="card p-8">
              <h3 className="font-black text-lg text-enterprise-navy uppercase border-l-4 border-slate-500 pl-4 tracking-tight mb-6">Документы проекта</h3>
              {project.files && project.files.length > 0 ? (
                <div className="grid grid-cols-2 gap-4">
                  {project.files.map((file: any) => (
                    <FileItem 
                      key={file.id} 
                      name={file.name} 
                      size={file.size} 
                      date={file.date} 
                      user={file.user}
                      url={file.file || file.url}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 text-xs italic">Файлы не прикреплены.</p>
              )}
            </div>
          )}

          {activeTab === 'audit' && (() => {
            const tables = Array.from(new Set(audits.map((a: any) => a.table_name)));
            const filteredAudits = auditFilter === 'ALL' ? audits : audits.filter((a: any) => a.table_name === auditFilter);
            
            const groupedByDate = filteredAudits.reduce((acc: any, audit: any) => {
              const date = new Date(audit.timestamp).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
              if (!acc[date]) acc[date] = [];
              acc[date].push(audit);
              return acc;
            }, {});

            const exportAuditCSV = () => {
              const headers = ['Дата/Время', 'Пользователь', 'Таблица', 'ID записи', 'Поле', 'Старое значение', 'Новое значение'];
              const rows = filteredAudits.map((a: any) => [
                new Date(a.timestamp).toLocaleString('ru-RU'),
                a.user,
                a.table_name,
                a.row_id,
                a.column_name,
                a.old_value || '',
                a.new_value || ''
              ]);
              const csvContent = [headers.join(','), ...rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))].join('\n');
              const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.setAttribute('href', url);
              link.setAttribute('download', `audit_project_${project.unique_code}.csv`);
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
            };

            return (
              <div className="card p-6 shadow-sm border border-slate-100 animate-in fade-in duration-300">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-black text-lg text-enterprise-text-primary flex items-center gap-3">
                    <Database className="w-5 h-5 text-blue-600" />
                    Журнал аудита изменений
                  </h3>
                  <div className="flex gap-3">
                    <select 
                      value={auditFilter}
                      onChange={(e) => setAuditFilter(e.target.value)}
                      className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 outline-none font-bold text-slate-600"
                    >
                      <option value="ALL">Все изменения</option>
                      {tables.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <button onClick={exportAuditCSV} className="btn-secondary px-4 py-1.5 text-xs font-bold flex items-center gap-2">
                      <Download className="w-3.5 h-3.5" /> Экспорт CSV
                    </button>
                  </div>
                </div>
                
                <div className="space-y-8">
                  {Object.keys(groupedByDate).length === 0 ? (
                    <div className="p-12 text-center border-2 border-dashed border-slate-100 rounded-2xl">
                      <p className="text-slate-400 font-medium">Нет записей об изменениях</p>
                    </div>
                  ) : (
                    Object.entries(groupedByDate).map(([date, items]: [string, any]) => (
                      <div key={date} className="relative">
                        <div className="sticky top-0 bg-white/90 backdrop-blur-md z-10 py-2 mb-4">
                          <span className="bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full">
                            {date}
                          </span>
                        </div>
                        <div className="space-y-4 pl-4 border-l-2 border-slate-100 ml-4">
                          {items.map((a: any) => {
                            const isFinancial = ['amount', 'budget', 'price'].some(kw => a.column_name.toLowerCase().includes(kw));
                            const isStatus = a.column_name.toLowerCase().includes('status');
                            const badgeColor = isFinancial ? 'bg-amber-100 text-amber-700 border-amber-200' 
                                             : isStatus ? 'bg-blue-100 text-blue-700 border-blue-200' 
                                             : 'bg-slate-100 text-slate-600 border-slate-200';
                            
                            return (
                              <div key={a.id} className="relative pl-6">
                                <div className="absolute left-[-21px] top-1.5 w-3 h-3 rounded-full bg-white border-2 border-slate-300"></div>
                                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-[10px] font-bold">
                                        {a.user.substring(0, 2).toUpperCase()}
                                      </div>
                                      <span className="text-xs font-bold text-slate-700">{a.user}</span>
                                      <span className="text-[10px] text-slate-400">• {new Date(a.timestamp).toLocaleTimeString('ru-RU', {hour: '2-digit', minute:'2-digit'})}</span>
                                    </div>
                                    <div className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${badgeColor}`}>
                                      {a.table_name}.{a.column_name}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3 bg-slate-50 rounded-lg p-3 border border-slate-100 text-xs">
                                    <div className="flex-1 bg-white p-2 rounded border border-rose-100 text-rose-700 line-through truncate opacity-70">
                                      {a.old_value || <span className="opacity-50 italic">Пусто</span>}
                                    </div>
                                    <ArrowRight className="w-4 h-4 text-slate-300 shrink-0" />
                                    <div className="flex-1 bg-white p-2 rounded border border-emerald-100 text-emerald-700 truncate font-medium">
                                      {a.new_value || <span className="opacity-50 italic">Пусто</span>}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'versions' && (
            <div className="card p-6 shadow-sm border border-slate-100 animate-in fade-in duration-300">
              <h3 className="font-black text-lg text-enterprise-text-primary mb-6 flex items-center gap-3">
                <Database className="w-5 h-5 text-indigo-600" />
                Версии проекта
              </h3>
              
              {selectedVersions.length === 2 ? (
                <div>
                  <button 
                    onClick={() => setSelectedVersions([])}
                    className="mb-6 btn-secondary px-4 py-2 text-xs font-bold flex items-center gap-2 text-slate-500 hover:text-slate-700"
                  >
                    <ArrowLeft className="w-4 h-4" /> Назад к списку версий
                  </button>
                  <ProjectDiffViewer 
                    versionA={selectedVersions[0].version_number < selectedVersions[1].version_number ? selectedVersions[0] : selectedVersions[1]}
                    versionB={selectedVersions[0].version_number > selectedVersions[1].version_number ? selectedVersions[0] : selectedVersions[1]}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-slate-500 mb-4">Выберите две версии для сравнения изменений.</p>
                  {project.versions && project.versions.length > 0 ? (
                    <div className="grid gap-3">
                      {project.versions.map((v: any) => {
                        const isSelected = selectedVersions.some(sv => sv.id === v.id);
                        return (
                          <div 
                            key={v.id} 
                            onClick={() => {
                              if (isSelected) {
                                setSelectedVersions(selectedVersions.filter(sv => sv.id !== v.id));
                              } else {
                                if (selectedVersions.length < 2) {
                                  setSelectedVersions([...selectedVersions, v]);
                                }
                              }
                            }}
                            className={cn(
                              "border rounded-xl p-4 cursor-pointer transition-all flex items-center justify-between",
                              isSelected ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:border-indigo-300 bg-white"
                            )}
                          >
                            <div className="flex items-center gap-4">
                              <div className={cn(
                                "w-6 h-6 rounded flex items-center justify-center border",
                                isSelected ? "bg-indigo-500 border-indigo-500 text-white" : "border-slate-300 bg-slate-50"
                              )}>
                                {isSelected && <CheckCircle2 className="w-4 h-4" />}
                              </div>
                              <div>
                                <h4 className="font-bold text-enterprise-navy">Версия {v.version_number}</h4>
                                <p className="text-xs text-slate-500">
                                  Создана: {new Date(v.created_at).toLocaleString('ru-RU')} • Автор: {v.created_by}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-12 text-center border-2 border-dashed border-slate-100 rounded-2xl">
                      <p className="text-slate-400 font-medium">У проекта пока нет сохранённых версий.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar - Route */}
        <div className="col-span-4 space-y-6">
           <section className="card p-6">
               <div className="flex justify-between items-center mb-8">
                  <h4 className="text-xs font-bold text-enterprise-navy uppercase tracking-widest">Маршрут согласования</h4>
                  {(project.status === 'DRAFT' || project.status === 'REVISION') && (user?.role === 'ADMIN' || user?.role === 'INITIATOR') && (
                     <button 
                        onClick={openRouteModal}
                        className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:underline flex items-center gap-1"
                     >
                        {project.route_steps && project.route_steps.length > 0 ? 'Изменить' : 'Настроить'}
                     </button>
                  )}
               </div>
              <div className="space-y-12 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-slate-100">
                 {project.route_steps && project.route_steps.length > 0 ? (
                   project.route_steps.map((step: any) => (
                     <RouteStep 
                       key={step.id}
                       name={step.name} 
                       user={step.user} 
                       date={step.date} 
                       status={step.status} 
                       step={step.step_order} 
                       current={step.is_current} 
                       done={step.is_done} 
                       showActions={step.is_current && user?.email === step.user_email} 
                       onApprove={handleApprove}
                       onReturn={handleReturnRevision}
                     />
                   ))
                 ) : (
                    <div className="text-xs text-slate-400 italic ml-8 space-y-4">
                       <p>Маршрут не настроен.</p>
                       {(project.status === 'DRAFT' || project.status === 'REVISION') && (user?.role === 'ADMIN' || user?.role === 'INITIATOR') && (
                          <button 
                             onClick={openRouteModal}
                             className="px-4 py-2 bg-blue-50 text-blue-600 rounded-xl font-bold hover:bg-blue-100 transition-all flex items-center gap-1.5"
                          >
                             <Plus className="w-3.5 h-3.5" /> Создать маршрут
                          </button>
                       )}
                    </div>
                 )}
              </div>
           </section>

           <section className="card p-6">
              <h4 className="text-xs font-bold text-enterprise-navy uppercase tracking-widest mb-4">Прикрепленные файлы</h4>
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                 {project.files && project.files.length > 0 ? (
                   project.files.map((file: any) => (
                     <FileItem 
                       key={file.id} 
                       name={file.name} 
                       size={file.size} 
                       date={file.date} 
                       user={file.user}
                       url={file.file || file.url} 
                     />
                   ))
                 ) : (
                   <p className="text-xs text-slate-400 italic">Файлы не прикреплены.</p>
                 )}
              </div>
           </section>
        </div>
      </div>

      {/* History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-enterprise-navy uppercase tracking-tight">История согласования</h3>
                <p className="text-xs text-slate-500 mt-1">Журнал статусов проекта</p>
              </div>
              <button onClick={() => setShowHistoryModal(false)} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                <XCircle className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              <div className="space-y-8 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-slate-100">
                {project.route_steps && project.route_steps.length > 0 ? (
                  project.route_steps.map((step: any) => (
                    <RouteStep 
                      key={step.id}
                      name={step.name} 
                      user={step.user} 
                      date={step.date} 
                      status={step.status} 
                      step={step.step_order} 
                      current={step.is_current} 
                      done={step.is_done} 
                      showActions={false} 
                    />
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic ml-8">История пуста.</p>
                )}
              </div>
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex justify-end">
              <button onClick={() => setShowHistoryModal(false)} className="btn-secondary px-6 py-2 text-xs font-bold">
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Route Setup Modal */}
      {showRouteModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-enterprise-navy uppercase tracking-tight">Настройка маршрута согласования</h3>
                <p className="text-xs text-slate-500 mt-1">Добавление, удаление и редактирование этапов согласования проекта</p>
              </div>
              <button onClick={() => setShowRouteModal(false)} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                <XCircle className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <div className="border border-slate-100 rounded-2xl overflow-hidden bg-white">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                      <th className="py-4 px-6 w-16">Этап</th>
                      <th className="py-4 px-6 w-1/3">Роль согласующего</th>
                      <th className="py-4 px-6 w-1/3">Пользователь</th>
                      <th className="py-4 px-6 w-32">Тип</th>
                      <th className="py-4 px-6 w-16 text-center">Действие</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modalRouteSteps.map((step, idx) => (
                      <tr key={step.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors text-xs">
                        <td className="py-4 px-6 font-bold text-slate-400">{step.id}</td>
                        <td className="py-4 px-6">
                          <select 
                            value={step.role}
                            onChange={(e) => updateModalStep(step.id, { role: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-enterprise-navy focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                          >
                            <option value="Руководитель проекта">Руководитель проекта</option>
                            <option value="Финансовый менеджер">Финансовый менеджер</option>
                            <option value="Руководитель департамента ИТ">Руководитель департамента ИТ</option>
                            <option value="Финансовый директор">Финансовый директор</option>
                            <option value="Генеральный директор">Генеральный директор</option>
                            <option value="Согласующий">Согласующий</option>
                            <option value="Утверждающий">Утверждающий</option>
                          </select>
                        </td>
                        <td className="py-4 px-6">
                          <select 
                            value={step.user}
                            onChange={(e) => updateModalStep(step.id, { user: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-enterprise-navy focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                          >
                            <option value="">Выберите пользователя...</option>
                            {users.map((u: any) => (
                              <option key={u.id} value={u.email}>
                                 {u.first_name || u.last_name ? `${u.first_name || ''} ${u.last_name || ''}`.trim() : u.full_name || u.email} ({u.email})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-4 px-6">
                          <select 
                            value={step.type}
                            onChange={(e) => updateModalStep(step.id, { type: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-enterprise-navy focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                          >
                            <option value="Согласование">Согласование</option>
                            <option value="Утверждение">Утверждение</option>
                          </select>
                        </td>
                        <td className="py-4 px-6 text-center">
                          {modalRouteSteps.length > 1 && (
                            <button 
                              onClick={() => removeModalStep(step.id)}
                              className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="p-4 bg-slate-50/50 border-t border-slate-50 flex justify-start">
                  <button 
                    onClick={addModalStep}
                    className="px-4 py-2 bg-blue-50 text-blue-600 rounded-xl font-bold hover:bg-blue-100 transition-all flex items-center gap-1.5 text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" /> Добавить этап
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button 
                onClick={() => setShowRouteModal(false)} 
                className="btn-secondary px-6 py-2 text-xs font-bold"
                disabled={isSavingRoute}
              >
                Отмена
              </button>
              <button 
                onClick={handleSaveRoute} 
                className="btn-primary px-6 py-2 text-xs font-bold flex items-center gap-1.5"
                disabled={isSavingRoute}
              >
                {isSavingRoute ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Сохранение...
                  </>
                ) : (
                  'Сохранить маршрут'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showImportModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-gradient-to-r from-purple-50 to-slate-50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-xl">
                  <Upload className="w-4 h-4 text-purple-600" />
                </div>
                <div>
                  <h3 className="font-black text-enterprise-navy text-sm">Загрузка План-Факт из Excel</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">Валидация и импорт данных из файла</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowImportModal(false);
                  setXlsxValid(null);
                  setXlsxErrors([]);
                  setXlsxValidRows([]);
                  setImportFile(null);
                  setImportResult(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[70vh]">
              <form onSubmit={handleImportSubmit} className="space-y-5">
                {/* File Input */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">
                    Выберите файл (XLSX, XLS)
                  </label>
                  <div className="relative">
                    <input
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={(e) => {
                        const file = e.target.files ? e.target.files[0] : null;
                        setImportFile(file);
                        setXlsxValid(null);
                        setXlsxErrors([]);
                        setXlsxValidRows([]);
                        setImportResult(null);
                        if (file) handleXlsxValidate(file);
                      }}
                      className="w-full text-xs border-2 border-dashed border-slate-200 rounded-xl p-4 file:mr-4 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-purple-50 file:text-purple-600 hover:file:bg-purple-100 focus:outline-none focus:border-purple-300 transition-all cursor-pointer"
                      required
                    />
                  </div>
                </div>

                {/* Validation Spinner */}
                {xlsxValidating && (
                  <div className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-100 rounded-xl animate-in fade-in duration-200">
                    <Loader2 className="w-5 h-5 text-blue-500 animate-spin shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-blue-700">Валидация файла...</p>
                      <p className="text-[10px] text-blue-500 mt-0.5">Проверка строк и кодов ТРУ</p>
                    </div>
                  </div>
                )}

                {/* Validation Errors Panel */}
                {!xlsxValidating && xlsxValid === false && (
                  <div className="border-2 border-rose-200 rounded-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="p-4 bg-rose-50 flex items-start gap-3">
                      <div className="p-1.5 bg-rose-100 rounded-lg shrink-0 mt-0.5">
                        <AlertCircle className="w-4 h-4 text-rose-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-black text-rose-700">Файл содержит ошибки</p>
                        <p className="text-[10px] text-rose-500 mt-0.5">
                          Найдено {xlsxErrors.length} {xlsxErrors.length === 1 ? 'ошибка' : xlsxErrors.length < 5 ? 'ошибки' : 'ошибок'}. Исправьте файл и загрузите снова.
                        </p>
                      </div>
                    </div>
                    <div className="max-h-48 overflow-y-auto divide-y divide-rose-50">
                      {xlsxErrors.map((err, i) => (
                        <div key={i} className="px-4 py-2.5 bg-white flex items-start gap-2 hover:bg-rose-50/30 transition-colors">
                          <span className="text-amber-500 shrink-0 mt-px">⚠️</span>
                          <span className="text-[11px] text-slate-600 leading-relaxed">
                            <span className="font-bold text-rose-600">{err.row > 0 ? `Строка ${err.row}: ` : ''}</span>
                            {err.error}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Validation Success Panel */}
                {!xlsxValidating && xlsxValid === true && (
                  <div className="border-2 border-emerald-200 rounded-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="p-4 bg-emerald-50 flex items-center gap-3">
                      <div className="p-1.5 bg-emerald-100 rounded-lg shrink-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div>
                        <p className="text-xs font-black text-emerald-700">✓ Файл прошёл валидацию</p>
                        <p className="text-[10px] text-emerald-600 mt-0.5">
                          {xlsxValidRows.length} строк{xlsxValidRows.length === 1 ? 'а' : ''} готов{xlsxValidRows.length === 1 ? 'а' : 'ы'} к импорту
                        </p>
                      </div>
                    </div>
                    {/* Preview Table */}
                    {xlsxValidRows.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="bg-emerald-50/80 border-y border-emerald-100">
                              <th className="px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-emerald-700">Строка</th>
                              <th className="px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-emerald-700">Код ТРУ</th>
                              <th className="px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-emerald-700 text-right">Сумма</th>
                              <th className="px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-emerald-700">Дата</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-emerald-50">
                            {xlsxValidRows.slice(0, 5).map((row: any, i: number) => (
                              <tr key={i} className="bg-white hover:bg-emerald-50/20 transition-colors">
                                <td className="px-3 py-2 text-[10px] font-bold text-slate-400">#{row.row}</td>
                                <td className="px-3 py-2 text-[10px] font-mono font-bold text-emerald-700">{row.tru_code}</td>
                                <td className="px-3 py-2 text-[10px] font-bold text-enterprise-navy text-right">{(row.amount || 0).toLocaleString()}</td>
                                <td className="px-3 py-2 text-[10px] text-slate-500">{row.date}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {xlsxValidRows.length > 5 && (
                          <p className="px-3 py-2 text-[9px] text-slate-400 italic border-t border-emerald-50 bg-white">
                            + ещё {xlsxValidRows.length - 5} строк...
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Import Result (after actual submit) */}
                {importResult && (
                  <div className={cn(
                    "p-4 rounded-xl text-sm border",
                    importResult.status === 'success'
                      ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                      : "bg-rose-50 text-rose-700 border-rose-100"
                  )}>
                    <div className="flex gap-2 items-center font-bold mb-1">
                      {importResult.status === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                      {importResult.message}
                    </div>
                    {importResult.errors && importResult.errors.length > 0 && (
                      <ul className="list-disc pl-5 text-xs mt-2 space-y-1">
                        {importResult.errors.map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowImportModal(false);
                      setXlsxValid(null);
                      setXlsxErrors([]);
                      setXlsxValidRows([]);
                      setImportFile(null);
                      setImportResult(null);
                    }}
                    className="btn-secondary px-6 py-2 text-xs font-bold"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    disabled={importing || !importFile || xlsxValidating || xlsxValid !== true}
                    className={cn(
                      "px-6 py-2 text-xs font-bold rounded-xl border flex items-center gap-2 transition-all",
                      xlsxValid === true && !importing
                        ? "bg-purple-600 hover:bg-purple-700 text-white border-purple-600 shadow-sm shadow-purple-200"
                        : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                    )}
                  >
                    {importing ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> Импортирование...</>
                    ) : (
                      <><Upload className="w-4 h-4" /> Подтвердить импорт</>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SummaryCard = ({ title, icon: Icon, color, lines, onClick }: any) => (
  <div onClick={onClick} className="card p-5 hover:shadow-md transition-all cursor-pointer group">
    <div className="flex items-center gap-3 mb-4">
      <div className={cn("p-2 rounded-lg", color)}>
        <Icon className="w-4 h-4" />
      </div>
      <h5 className="font-bold text-[10px] uppercase tracking-wider text-slate-400 group-hover:text-blue-600">{title}</h5>
    </div>
    <div className="space-y-1">
      <p className="text-[10px] font-bold text-enterprise-navy">{lines[0]}</p>
      <p className={cn("text-xs font-black", title === 'Бюджет проекта' ? "text-purple-700" : "text-enterprise-navy")}>{lines[1]}</p>
      {lines.slice(2).map((line: string, i: number) => (
        <p key={i} className="text-[9px] text-slate-400">{line}</p>
      ))}
    </div>
    <button className="mt-4 w-full py-1.5 bg-slate-50 text-[9px] font-bold text-blue-600 rounded-lg hover:bg-blue-50 transition-colors uppercase tracking-widest">Подробнее</button>
  </div>
);

const RouteStep = ({ name, user, date, status, step, current, done, showActions, deadline, onApprove, onReturn }: any) => (
  <div className="relative pl-10">
    <div className={cn(
      "absolute left-0 top-0 w-6 h-6 rounded-full flex items-center justify-center z-10 text-[10px] font-bold border-2 border-white",
      done ? "bg-emerald-500 text-white shadow-sm" : current ? "bg-blue-600 text-white animate-pulse shadow-md" : "bg-white text-slate-300 border-slate-100"
    )}>
      {done ? <CheckCircle2 className="w-3 h-3" /> : step}
    </div>
    <div>
      <div className="flex justify-between items-start">
        <p className="text-[10px] font-bold text-enterprise-navy uppercase tracking-tighter">{name}</p>
        <span className="text-[8px] text-slate-400 font-bold">{date || `Срок: до ${deadline}`}</span>
      </div>
      <p className="text-xs font-bold text-slate-500 mt-0.5">{user}</p>
      <p className={cn("text-[10px] font-bold mt-1", done ? "text-emerald-500" : current ? "text-blue-600" : "text-slate-400")}>{status}</p>
      
      {showActions && (
        <div className="flex gap-2 mt-4">
           <button onClick={onApprove} className="btn-primary flex-1 py-2 text-[10px] font-bold bg-blue-600 border-blue-600 hover:bg-blue-700 transition-all">Согласовать</button>
           <button onClick={onReturn} className="btn-secondary flex-1 py-2 text-[10px] font-bold text-blue-600 border-blue-100 hover:bg-blue-50 transition-all"><Undo2 className="w-3 h-3" /> Вернуть</button>
        </div>
      )}
    </div>
  </div>
);

const FileItem = ({ name, size, date, user, url }: any) => {
  const handleDownload = () => {
    if (url) {
      window.open(url, '_blank');
    } else {
      alert('Ссылка на файл недоступна');
    }
  };

  return (
    <div className="flex items-center justify-between p-3 border border-slate-50 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer group" onClick={handleDownload}>
      <div className="flex items-center gap-3 overflow-hidden">
        <div className="p-1.5 bg-slate-100 rounded">
          {name?.endsWith('.xlsx') || name?.endsWith('.xls') ? <Database className="w-3 h-3 text-emerald-500" /> : <FileText className="w-3 h-3 text-rose-500" />}
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-enterprise-navy truncate">{name}</p>
          <p className="text-[9px] text-slate-400 mt-0.5">{size} КБ • {date} • {user}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 ml-4 shrink-0">
         <Download className="w-3.5 h-3.5 text-blue-500 hover:scale-110 transition-transform" />
         <Eye className="w-3.5 h-3.5 text-slate-300 hover:scale-110 transition-transform" />
      </div>
    </div>
  );
};

export default ProjectDetail;
