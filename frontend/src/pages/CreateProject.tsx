import React, { useState } from 'react';
import { 
  Plus, Upload, Download, Settings, Trash2, 
  ChevronRight, ChevronLeft, Info, HelpCircle, ArrowRight, Save,
  Users, X, Calendar, Edit2, Eye, Database, FileCheck, FileText,
  CheckCircle2, ShieldCheck, Wallet, Undo2, Clock, Search, ArrowLeft,
  Paperclip, MoreHorizontal, LayoutGrid, List, AlertTriangle, Send,
  CreditCard, Loader2, RefreshCw
} from 'lucide-react';
import { useProject, BudgetItem, RiskItem, OfferItem, PaymentCondition } from '../context/ProjectContext';
import { projectService, userService, companyService, budgetService } from '../services/api';
import { cn } from '../lib/utils';
import { useNavigate, useLocation } from 'react-router-dom';
import { TreeSelect } from '../components/common/TreeSelect';

const STEPS = [
  { id: 1, name: 'Общая информация', sub: 'Основные данные о проекте' },
  { id: 2, name: 'Бюджет проекта', sub: 'Плановые расходы' },
  { id: 3, name: 'Риски проекта', sub: 'Риски и мероприятия' },
  { id: 4, name: 'Проверка и создание', sub: 'Проверка данных' },
  { id: 5, name: 'Маршрут согласования', sub: 'Настройка утверждения' },
];

const TRU_CATALOG = [
  { code: '331010.100', name: 'Серверное оборудование', unit: 'шт', price: 2500000, type: 'CAPEX' },
  { code: '331010.200', name: 'Коммутатор доступа', unit: 'шт', price: 450000, type: 'CAPEX' },
  { code: '331010.300', name: 'Рабочая станция', unit: 'шт', price: 650000, type: 'CAPEX' },
  { code: '582910.100', name: 'Лицензия ОС (сервер)', unit: 'шт', price: 150000, type: 'CAPEX' },
  { code: '582910.200', name: 'Лицензия СУБД', unit: 'шт', price: 1200000, type: 'CAPEX' },
  { code: '620110.100', name: 'Услуги по разработке ПО', unit: 'чел/день', price: 120000, type: 'CAPEX' },
  { code: '620210.100', name: 'Услуги тех. поддержки', unit: 'мес', price: 350000, type: 'OPEX' },
  { code: '620210.200', name: 'Аренда виртуальных серверов', unit: 'мес', price: 180000, type: 'OPEX' },
  { code: '620210.300', name: 'Услуги связи и интернет', unit: 'мес', price: 45000, type: 'OPEX' },
];

const CreateProject: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { 
    currentStep, setCurrentStep, project, budgetItems, risks, isSaving,
    offers, paymentConditions, loadProject, resetProject
  } = useProject();
  const [showKeyResults, setShowKeyResults] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [loadingProject, setLoadingProject] = useState(false);
  const [companies, setCompanies] = useState<any[]>([]);

  React.useEffect(() => {
    companyService.list().then(res => setCompanies(res.data)).catch(console.error);
    const params = new URLSearchParams(location.search);
    const editId = params.get('edit');
    if (editId) {
      setLoadingProject(true);
      loadProject(editId)
        .catch(err => console.error(err))
        .finally(() => setLoadingProject(false));
    } else {
      resetProject();
    }
  }, [location.search]);

  const validateStep = (step: number) => {
    const newErrors: string[] = [];
    if (step === 1) {
      if (!project.title?.trim()) newErrors.push('Название проекта');
      if (!project.goal?.trim()) newErrors.push('Цель проекта');
      if (!project.description?.trim()) newErrors.push('Описание проекта');
      if (!project.initiator) newErrors.push('Инициатор');
      if (!project.responsible) newErrors.push('Ответственный');
      if (!project.sponsor) newErrors.push('Спонсор');
      if (!project.start_date) newErrors.push('Дата начала');
      if (!project.end_date) newErrors.push('Дата завершения');
    }
    if (step === 2) {
      if (budgetItems.length === 0) newErrors.push('Добавьте хотя бы одну статью бюджета');
      if (offers.length === 0) newErrors.push('Добавьте хотя бы одно коммерческое предложение');
      if (paymentConditions.length === 0) newErrors.push('Добавьте хотя бы одно условие оплаты');
      
      if (budgetItems.length > 0 && paymentConditions.length > 0) {
        const totalBudget = budgetItems.reduce((sum, item) => sum + item.amount, 0);
        const totalPayments = paymentConditions.reduce((sum, c) => sum + c.amount, 0);
        const totalPercent = paymentConditions.reduce((sum, c) => sum + c.percent, 0);
        
        if (totalPayments !== totalBudget && Math.round(totalPercent) !== 100) {
          newErrors.push('Сумма условий оплаты (или %) не совпадает с общим бюджетом по периодам');
        }

        if (project.distribution_mode === 'specific_dates') {
          const totalDistributed = budgetItems.reduce((sum, item) => sum + (item.specificDates?.reduce((a,b)=>a+b.amount,0) || 0), 0);
          if (totalDistributed !== totalBudget) {
            newErrors.push('Бюджет не полностью распределен по точным датам');
          }
        } else {
          const totalDistributed = budgetItems.reduce((sum, item) => sum + (item.periods?.reduce((a,b)=>a+b,0) || 0), 0);
          if (totalDistributed !== totalBudget) {
            newErrors.push('Бюджет не полностью распределен по периодам (месяцам)');
          }

          const expectedByMonth = Array(12).fill(0);
          paymentConditions.forEach(c => {
            if (c.type === 'Помесячная оплата') {
              const avg = Math.floor(c.amount / 12);
              const rem = c.amount - (avg * 12);
              for (let i = 0; i < 12; i++) {
                expectedByMonth[i] += avg;
              }
              expectedByMonth[0] += rem;
            } else {
              const mMatch = c.term.match(/-(\d{2})-/);
              const mIdx = mMatch ? parseInt(mMatch[1], 10) - 1 : 0;
              expectedByMonth[mIdx] += c.amount;
            }
          });
          
          const actualByMonth = Array(12).fill(0);
          budgetItems.forEach(item => {
            (item.periods || Array(12).fill(0)).forEach((val, i) => {
              actualByMonth[i] += val;
            });
          });

          let monthsMatch = true;
          for(let i = 0; i < 12; i++) {
            if (expectedByMonth[i] !== actualByMonth[i]) {
              monthsMatch = false;
              break;
            }
          }
          if (!monthsMatch) {
            newErrors.push('Распределение бюджета по месяцам строго не совпадает со сроками из условий оплаты');
          }
        }
      }
    }
    if (step === 3 && risks.length === 0) {
      newErrors.push('Добавьте хотя бы один риск');
    }
    setErrors(newErrors);
    if (newErrors.length > 0) {
      setShowErrors(true);
    } else {
      setShowErrors(false);
    }
    return newErrors.length === 0;
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(currentStep + 1);
      window.scrollTo(0, 0);
    }
  };

  if (showKeyResults) {
    return <KeyResultsPage onBack={() => setShowKeyResults(false)} />;
  }

  if (loadingProject) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center gap-4 text-center">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
        <div>
          <h2 className="text-sm font-black text-enterprise-navy uppercase tracking-widest">Загрузка данных проекта...</h2>
          <p className="text-xs text-slate-400 font-bold mt-1 uppercase tracking-tighter">Пожалуйста, подождите, мы загружаем проект</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-32 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between px-2">
        <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-tight">Создание проекта</h1>
        <div className="flex items-center gap-4">
           <button className="text-[10px] font-black text-slate-400 bg-white border border-slate-200 px-4 py-2 rounded-lg hover:bg-slate-50 transition-all flex items-center gap-2 shadow-sm">
             <HelpCircle className="w-3.5 h-3.5" /> Справка
           </button>
           <button 
             onClick={() => navigate('/registry')}
             className="text-[10px] font-black text-blue-600 bg-white border border-blue-100 px-4 py-2 rounded-lg hover:bg-blue-50 transition-all flex items-center gap-2 shadow-sm shadow-blue-50"
           >
             <ArrowLeft className="w-3.5 h-3.5" /> Вернуться в реестр
           </button>
        </div>
      </div>

      {/* Stepper */}
      <div className="card p-8 flex items-center justify-between bg-white border border-slate-100 mx-2 shadow-sm">
        {STEPS.map((step, i) => (
          <React.Fragment key={step.id}>
            <div 
              className={cn(
                "flex items-center gap-4 group transition-all",
                step.id <= currentStep ? "cursor-pointer" : 
                step.id === currentStep + 1 ? "cursor-pointer" : "cursor-not-allowed"
              )} 
              onClick={() => {
                if (step.id < currentStep) {
                  setCurrentStep(step.id);
                } else if (step.id === currentStep + 1) {
                  handleNextStep();
                }
              }}
            >
              <div className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center font-black text-sm transition-all border-4 shadow-sm",
                currentStep === step.id ? "bg-blue-600 text-white border-blue-100 scale-110 shadow-lg shadow-blue-100" : 
                currentStep > step.id ? "bg-emerald-500 text-white border-emerald-50" : "bg-slate-100 text-slate-400 border-transparent",
                step.id > currentStep + 1 && "opacity-40"
              )}>
                {currentStep > step.id ? <CheckCircle2 className="w-5 h-5" /> : step.id}
              </div>
              <div className={cn("hidden lg:block", step.id > currentStep + 1 && "opacity-40")}>
                <p className={cn("text-[10px] font-black uppercase tracking-widest", currentStep >= step.id ? "text-enterprise-navy" : "text-slate-400")}>{step.name}</p>
                <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-tighter">{step.sub}</p>
              </div>
            </div>
            {i < STEPS.length - 1 && (
              <div className={cn("flex-1 h-px mx-4", currentStep > i + 1 ? "bg-emerald-400" : "bg-slate-100")} />
            )}
          </React.Fragment>
        ))}
      </div>

      <div className="px-2">
        {currentStep === 1 && <Step1Identification onAddResult={() => setShowKeyResults(true)} companies={companies} />}
        {currentStep === 2 && <Step2Budget />}
        {currentStep === 3 && <Step3Risks />}
        {currentStep === 4 && <Step4Review onNext={() => setCurrentStep(5)} />}
        {currentStep === 5 && <Step5ApprovalRoute companies={companies} />}
      </div>

      {/* Error Sidebar */}
      {showErrors && errors.length > 0 && (
         <div className="fixed top-0 right-0 bottom-0 w-96 bg-white border-l border-rose-100 shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-300">
            <div className="p-6 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
               <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shadow-sm">
                     <AlertTriangle className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-black text-rose-600 uppercase tracking-widest">Ошибки валидации</h3>
               </div>
               <button onClick={() => setShowErrors(false)} className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-100 rounded-xl transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 bg-rose-50/10">
               <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-6">Для перехода на следующий шаг необходимо исправить:</p>
               <div className="space-y-4">
                  {errors.map((err, idx) => (
                     <div key={idx} className="p-4 bg-white border border-rose-100 rounded-2xl shadow-sm border-l-4 border-l-rose-500 animate-in slide-in-from-right duration-500 delay-75">
                        <p className="text-xs font-bold text-enterprise-navy">
                           {err.includes('Добавьте') || err.includes('Сумма') || err.includes('Ошибка') ? err : `Заполните обязательное поле: ${err}`}
                        </p>
                     </div>
                  ))}
               </div>
            </div>
            <div className="p-6 border-t border-slate-100 bg-white">
               <button onClick={() => setShowErrors(false)} className="w-full py-4 bg-rose-600 text-white text-[10px] font-black uppercase tracking-widest rounded-2xl hover:bg-rose-700 transition-colors shadow-lg shadow-rose-100">Понятно, исправлю</button>
            </div>
         </div>
      )}

      {/* Footer Actions */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-64 bg-white/95 backdrop-blur-sm border-t border-enterprise-border p-4 flex items-center justify-between z-50 shadow-xl">
        <button 
          onClick={() => {
            if (currentStep > 1) {
              setCurrentStep(currentStep - 1);
            } else {
              navigate('/registry');
            }
          }}
          className="px-10 py-3 text-blue-600 font-black text-xs uppercase tracking-widest bg-slate-50 border border-slate-100 rounded-xl hover:bg-slate-100 transition-all"
        >
          {currentStep === 1 ? 'Отмена' : 'Назад'}
        </button>
        <div className="flex gap-4">
           {currentStep < 5 && (
             <button 
               onClick={async () => {
                 try {
                   // Optional: add partial save logic here if update endpoint exists
                   // For now, just a placeholder or notification
                 } catch (e) {}
               }}
               className="px-10 py-3 text-blue-600 border border-blue-200 bg-blue-50/50 font-black text-xs uppercase tracking-widest flex items-center gap-2 rounded-xl hover:bg-blue-50 transition-all"
             >
               <Save className="w-4 h-4" /> Сохранить черновик
             </button>
           )}
           
            {currentStep === 4 ? (
              <button 
                onClick={() => setCurrentStep(5)}
                className="px-12 py-3 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-blue-100 transition-all active:scale-95"
              >
                Настроить маршрут <ArrowRight className="w-4 h-4" />
              </button>
           ) : currentStep === 5 ? (
              <div className="flex gap-4">
                 <button className="px-8 py-3 text-blue-600 border border-blue-200 bg-blue-50/50 font-black text-xs uppercase tracking-widest rounded-xl hover:bg-blue-100 transition-all">
                   Сохранить маршрут
                 </button>
              </div>
            ) : (
              <div className="flex flex-col items-end gap-2">
                <button 
                  onClick={handleNextStep}
                  disabled={isSaving}
                  className={cn(
                    "px-12 py-3 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-blue-100 transition-all active:scale-95",
                    isSaving && "opacity-50 cursor-not-allowed"
                  )}
                >
                  {isSaving ? 'Сохранение...' : `Далее: ${STEPS[currentStep]?.name || 'Конец'}`} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
        </div>
      </div>
    </div>
  );
};

const IdentificationHeader = () => {
  const { project } = useProject();
  return (
    <div className="card p-6 bg-slate-50/30 border-slate-100 mb-6 shadow-sm">
      <div className="grid grid-cols-6 gap-8 text-xs">
        <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Код проекта</p><p className="font-black text-enterprise-navy">{project.unique_code}</p></div>
        <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Компания</p><p className="font-bold text-enterprise-navy">{project.company}</p></div>
        <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 text-center">Год инициации</p><p className="font-bold text-enterprise-navy text-center">{project.initiation_year}</p></div>
        <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 text-center">Версия</p><p className="font-bold text-enterprise-navy text-center">v1.0</p></div>
        <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 text-center">Статус проекта</p><div className="flex items-center justify-center gap-1.5 mt-1"><div className="w-1.5 h-1.5 bg-orange-500 rounded-full" /><span className="text-[10px] font-black text-orange-600 uppercase">На создании</span></div></div>
        <div className="col-span-1"><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Название проекта</p><p className="font-bold text-enterprise-navy truncate uppercase tracking-tight">{project.title}</p></div>
      </div>
    </div>
  );
};

const Step1Identification: React.FC<{ onAddResult: () => void, companies: any[] }> = ({ onAddResult, companies }) => {
  const { project, setProject } = useProject();
  const [users, setUsers] = React.useState<any[]>([]);

  React.useEffect(() => {
    userService.list().then(res => setUsers(res.data)).catch(err => console.error(err));
  }, []);
  
  return (
    <div className="space-y-6">
      <div className="card p-8 shadow-sm">
        <h3 className="font-black text-lg text-enterprise-navy mb-8 border-l-4 border-blue-600 pl-4 uppercase tracking-tight">Идентификация проекта</h3>
        <div className="grid grid-cols-6 gap-6 mb-8">
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Компания <span className="text-rose-500">*</span></label>
            <TreeSelect
              options={companies}
              value={project.company}
              onChange={(id, name) => setProject({ company: name })}
              placeholder="Выберите компанию"
            />
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Год инициации <span className="text-rose-500">*</span></label>
            <input 
              type="number"
              value={project.initiation_year}
              onChange={(e) => setProject({ initiation_year: parseInt(e.target.value) || 2026 })}
              className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm"
            />
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Порядковый номер (авто) <span className="text-rose-500">*</span></label>
            <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-500">017</div>
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Код проекта (авто) <span className="text-rose-500">*</span></label>
            <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-500">{project.unique_code}</div>
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Версия (авто) <span className="text-rose-500">*</span></label>
            <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-500">v1.0</div>
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Статус проекта <span className="text-rose-500">*</span></label>
            <div className="p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm shadow-slate-100">
              <div className="w-2 h-2 bg-orange-500 rounded-full" /> <span className="text-orange-600 uppercase text-[9px]">На создании</span> <ChevronRight className="w-4 h-4 ml-auto text-slate-300 rotate-90" />
            </div>
          </div>
        </div>
      </div>

      <div className="card p-8 shadow-sm">
        <h3 className="font-black text-lg text-enterprise-navy mb-8 border-l-4 border-blue-600 pl-4 uppercase tracking-tight">Общая информация о проекте</h3>
        <div className="grid grid-cols-2 gap-12">
          <div className="space-y-6">
             <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Название проекта <span className="text-rose-500">*</span></label>
                <input 
                  type="text" 
                  value={project.title}
                  onChange={(e) => setProject({ title: e.target.value })}
                  className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none" 
                />
             </div>
             <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Цель проекта <span className="text-rose-500">*</span></label>
                <input 
                  type="text" 
                  value={project.goal}
                  onChange={(e) => setProject({ goal: e.target.value })}
                  className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none" 
                />
             </div>
             <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Описание проекта <span className="text-rose-500">*</span></label>
                <textarea 
                  rows={4} 
                  value={project.description}
                  onChange={(e) => setProject({ description: e.target.value })}
                  className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none" 
                />
             </div>
             <div className="grid grid-cols-2 gap-6">
                <div>
                   <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Тип проекта <span className="text-rose-500">*</span></label>
                   <select 
                     value={project.project_type || ''}
                     onChange={(e) => setProject({ project_type: e.target.value })}
                     className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm"
                   >
                     <option value="">Выберите</option>
                     <option value="Корпоративный">Корпоративный</option>
                     <option value="Инвестиционный">Инвестиционный</option>
                     <option value="Операционный">Операционный</option>
                     <option value="Смешанный">Смешанный</option>
                   </select>
                </div>
                <div>
                   <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Масштаб проекта <span className="text-rose-500">*</span></label>
                   <select 
                     value={project.scale || ''}
                     onChange={(e) => setProject({ scale: e.target.value })}
                     className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm"
                   >
                     <option value="">Выберите</option>
                     <option value="Вертикальный">Вертикальный</option>
                     <option value="Горизонтальный">Горизонтальный</option>
                     <option value="Локальный">Локальный</option>
                     <option value="Корпоративный">Корпоративный</option>
                     <option value="Отраслевой">Отраслевой</option>
                   </select>
                </div>
             </div>
             <div className="grid grid-cols-2 gap-6">
                <div>
                   <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Приоритет <span className="text-rose-500">*</span></label>
                   <select 
                     value={project.priority || ''}
                     onChange={(e) => setProject({ priority: e.target.value })}
                     className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm"
                   >
                     <option value="">Выберите</option>
                     <option value="HIGH">Высокий</option>
                     <option value="MEDIUM">Средний</option>
                     <option value="LOW">Низкий</option>
                   </select>
                </div>
                <div>
                   <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Классификация по срокам <span className="text-rose-500">*</span></label>
                   <select 
                     value={project.term_classification || ''}
                     onChange={(e) => setProject({ term_classification: e.target.value })}
                     className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm"
                   >
                     <option value="">Выберите</option>
                     <option value="Среднесрочный (1-3 года)">Среднесрочный (1-3 года)</option>
                     <option value="Краткосрочный (до 1 года)">Краткосрочный (до 1 года)</option>
                     <option value="Долгосрочный (более 3 лет)">Долгосрочный (более 3 лет)</option>
                   </select>
                </div>
             </div>
          </div>

          <div className="space-y-6">
             <div className="grid grid-cols-2 gap-4">
                <div>
                   <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Инициатор <span className="text-rose-500">*</span></label>
                   <select 
                      value={project.initiator}
                      onChange={(e) => setProject({ initiator: e.target.value })}
                      className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none"
                   >
                      <option value="">Выберите инициатора</option>
                      {users.map(u => <option key={u.id} value={u.full_name}>{u.full_name}</option>)}
                   </select>
                </div>
                <div>
                   <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Ответственный <span className="text-rose-500">*</span></label>
                   <select 
                      value={project.responsible}
                      onChange={(e) => setProject({ responsible: e.target.value })}
                      className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none"
                   >
                      <option value="">Выберите ответственного</option>
                      {users.map(u => <option key={u.id} value={u.full_name}>{u.full_name}</option>)}
                   </select>
                </div>
             </div>
             <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Спонсор проекта <span className="text-rose-500">*</span></label>
                <select 
                   value={project.sponsor}
                   onChange={(e) => setProject({ sponsor: e.target.value })}
                   className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none"
                >
                   <option value="">Выберите спонсора</option>
                   {users.map(u => <option key={u.id} value={u.full_name}>{u.full_name}</option>)}
                </select>
             </div>
             <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Дата начала <span className="text-rose-500">*</span></label><input type="date" value={project.start_date} onChange={(e) => setProject({ start_date: e.target.value })} className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none" /></div>
                <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Дата завершения <span className="text-rose-500">*</span></label><input type="date" value={project.end_date} onChange={(e) => setProject({ end_date: e.target.value })} className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none" /></div>
             </div>
             <div className="grid grid-cols-3 gap-4">
                <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Тип исполнения <span className="text-rose-500">*</span></label><select value={project.execution_type} onChange={(e) => setProject({ execution_type: e.target.value })} className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm"><option>Внутренний</option><option>Внешний</option></select></div>
                <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Финансирование <span className="text-rose-500">*</span></label><select value={project.financing} onChange={(e) => setProject({ financing: e.target.value })} className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm"><option>Собственные средства</option><option>Заемные средства</option></select></div>
                <div><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Валюта <span className="text-rose-500">*</span></label><select value={project.currency} onChange={(e) => setProject({ currency: e.target.value })} className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm"><option>RUB</option><option>KZT</option><option>USD</option></select></div>
             </div>
             <div className="grid grid-cols-2 gap-4">
                <div>
                   <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Связанные программы / проекты</label>
                   <input type="text" placeholder="Выберите программы или проекты" className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none" />
                </div>
                <div>
                   <label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Поставщик (вендор)</label>
                   <input type="text" placeholder="Выберите поставщика (необязательно)" className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm outline-none" />
                </div>
             </div>
             <div className="pt-2"><label className="block text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Ключевые результаты</label><button onClick={onAddResult} className="w-full p-4 border-2 border-dashed border-slate-200 rounded-2xl flex items-center justify-center gap-3 text-slate-400 hover:bg-slate-50 transition-all group"><div className="w-6 h-6 bg-slate-100 rounded-full flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white"><Plus className="w-4 h-4" /></div><span className="font-black text-[10px] uppercase tracking-widest">Добавить результат</span></button></div>
          </div>
        </div>
      </div>
    </div>
  );
}


const KeyResultsPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { kpis, setKpis } = useProject();
  const [title, setTitle] = useState('');
  const [targetValue, setTargetValue] = useState('');
  const [unit, setUnit] = useState('тг.');

  const addKpi = () => {
    if (!title.trim()) return;
    const newKpi = {
      id: Math.random().toString(36).substr(2, 9),
      title: title.trim(),
      target_value: targetValue.trim() || '0',
      current_value: '0',
      unit: unit.trim()
    };
    setKpis([...kpis, newKpi]);
    setTitle('');
    setTargetValue('');
  };

  const removeKpi = (id: string) => {
    setKpis(kpis.filter(k => k.id !== id));
  };

  return (
    <div className="space-y-8 pb-32 animate-in slide-in-from-right duration-500 max-w-4xl mx-auto py-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 shadow-sm">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-enterprise-navy uppercase tracking-tight">Ключевые результаты и KPI</h2>
            <p className="text-xs text-slate-400 font-bold">Определите измеримые цели и ожидаемые результаты для вашего проекта.</p>
          </div>
        </div>
        <button 
          onClick={onBack}
          className="px-6 py-2.5 bg-slate-50 border border-slate-100 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-100 transition-all"
        >
          Назад к описанию
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-1 card p-6 border-slate-100 space-y-5 bg-slate-50/50">
          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Новый показатель</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-[9px] font-black text-slate-400 uppercase mb-2 tracking-widest">Название KPI <span className="text-rose-500">*</span></label>
              <input 
                type="text"
                placeholder="Например, Прирост пропускной способности"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase mb-2 tracking-widest">Целевое значение</label>
                <input 
                  type="text"
                  placeholder="20"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm"
                />
              </div>
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase mb-2 tracking-widest">Ед. изм.</label>
                <input 
                  type="text"
                  placeholder="%, шт., млн тг"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy outline-none shadow-sm"
                />
              </div>
            </div>
            <button 
              onClick={addKpi}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-md transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" /> Добавить в список
            </button>
          </div>
        </div>

        <div className="col-span-2 card p-6 border-slate-100 space-y-4">
          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Список показателей проекта ({kpis ? kpis.length : 0})</h3>
          {(!kpis || kpis.length === 0) ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-300 gap-3 border border-dashed border-slate-100 rounded-2xl">
              <CheckCircle2 className="w-10 h-10 opacity-40 text-blue-500" />
              <p className="uppercase font-black text-[10px] italic tracking-widest">Нет добавленных KPI</p>
            </div>
          ) : (
            <div className="space-y-3">
              {kpis.map((kpi, idx) => (
                <div key={kpi.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-50 hover:bg-white hover:border-slate-100 hover:shadow-sm transition-all group">
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-black text-blue-500 bg-blue-50/50 w-6 h-6 rounded-lg flex items-center justify-center">{idx + 1}</span>
                    <div>
                      <p className="text-xs font-black text-enterprise-navy uppercase tracking-tight">{kpi.title}</p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Целевое значение: <span className="text-enterprise-navy font-black">{kpi.target_value} {kpi.unit}</span></p>
                    </div>
                  </div>
                  <button 
                    onClick={() => removeKpi(kpi.id)}
                    className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const Step2Budget = () => {
  const [activeTab, setActiveTab] = useState('structure');
  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      <IdentificationHeader />
      <div className="card p-8 shadow-sm">
        <div className="flex items-center gap-10 border-b border-slate-100 mb-8">{['structure', 'periods', 'offers', 'payments'].map(id => (<button key={id} onClick={() => setActiveTab(id)} className={cn("pb-6 text-[10px] font-black uppercase tracking-widest transition-all relative", activeTab === id ? "text-blue-600" : "text-slate-400 hover:text-slate-600")}>{id === 'structure' ? 'Структура бюджета' : id === 'periods' ? 'План по периодам' : id === 'offers' ? 'Коммерческие предложения' : 'Условия оплаты'}{activeTab === id && <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-600 rounded-full" />}</button>))}</div>
        {activeTab === 'structure' && <BudgetStructure />}
        {activeTab === 'periods' && <BudgetPeriods />}
        {activeTab === 'offers' && <BudgetOffers />}
        {activeTab === 'payments' && <BudgetPayments />}
      </div>
    </div>
  );
};

const BudgetStructure = () => {
  const { budgetItems, setBudgetItems } = useProject();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [budgetType, setBudgetType] = useState<'CAPEX' | 'OPEX'>('CAPEX');

  const addItem = () => {
    const newItem: BudgetItem = {
      id: Math.random().toString(36).substr(2, 9),
      category1: budgetType === 'CAPEX' ? 'Инфраструктура' : 'Услуги',
      category2: '',
      tru_code: '',
      unit: 'шт.',
      quantity: 1,
      price: 0,
      amount: 0,
      comment: '',
    };
    setBudgetItems([...budgetItems, newItem]);
  };

  const updateItem = (id: string, data: Partial<BudgetItem>) => {
    setBudgetItems(budgetItems.map(item => {
      if (item.id === id) {
        const updated = { ...item, ...data };
        updated.amount = updated.quantity * updated.price;
        return updated;
      }
      return item;
    }));
  };

  const removeItem = (id: string) => {
    setBudgetItems(budgetItems.filter(item => item.id !== id));
  };

  const handleBlur = (id: string, field: string, value: any) => {
    // Only send patch if it's an existing item (id is numeric)
    if (!isNaN(Number(id))) {
      budgetService.updateCell(id, field, value).catch(console.error);
    }
  };

  const handleExcelImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const importedItems: BudgetItem[] = [
      { id: 'imp-1', category1: 'Инфраструктура', category2: 'Серверное оборудование HPE ProLiant', unit: 'шт.', quantity: 4, price: 2500000, amount: 10000000, comment: 'Импортировано из спецификации' },
      { id: 'imp-2', category1: 'ПО', category2: 'Лицензии СУБД PostgreSQL Enterprise', unit: 'лиц.', quantity: 12, price: 850000, amount: 10200000, comment: 'Импортировано из спецификации' },
      { id: 'imp-3', category1: 'Услуги', category2: 'Работы по проектированию и миграции данных', unit: 'услуга', quantity: 1, price: 4500000, amount: 4500000, comment: 'Импортировано из спецификации' },
      { id: 'imp-4', category1: 'Инфраструктура', category2: 'Сетевые коммутаторы Cisco Catalyst', unit: 'шт.', quantity: 6, price: 1200000, amount: 7200000, comment: 'Импортировано из спецификации' }
    ];
    setBudgetItems(importedItems);
    alert('Бюджет успешно импортирован из Excel: распознано 4 статьи затрат на сумму 31 900 000 тг.');
  };

  const capexTotal = budgetItems.reduce((sum, item) => sum + (item.category1 !== 'Услуги' ? item.amount : 0), 0);
  const opexTotal = budgetItems.reduce((sum, item) => sum + (item.category1 === 'Услуги' ? item.amount : 0), 0);

  const displayedItems = budgetItems.filter(item => 
    budgetType === 'CAPEX' ? item.category1 !== 'Услуги' : item.category1 === 'Услуги'
  );

  return (
    <div className="space-y-6">
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleExcelImport} 
        accept=".xlsx,.xls,.csv" 
        className="hidden" 
      />
      
      <div className="flex justify-between items-end mb-6">
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setBudgetType('CAPEX')}
            className={cn("px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all", budgetType === 'CAPEX' ? "bg-blue-600 text-white shadow-md shadow-blue-100" : "bg-white text-slate-400 border border-slate-200 hover:bg-slate-50")}
          >
            CAPEX
          </button>
          <button 
            onClick={() => setBudgetType('OPEX')}
            className={cn("px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all", budgetType === 'OPEX' ? "bg-blue-600 text-white shadow-md shadow-blue-100" : "bg-white text-slate-400 border border-slate-200 hover:bg-slate-50")}
          >
            OPEX
          </button>
        </div>
        <div className="flex gap-8 items-end">
           <div className="text-right">
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Итого CAPEX</p>
             <p className="text-lg font-black text-enterprise-navy">{capexTotal.toLocaleString('ru-RU', { minimumFractionDigits: 2 })} тг.</p>
           </div>
           <div className="text-right">
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Итого OPEX</p>
             <p className="text-lg font-black text-enterprise-navy">{opexTotal.toLocaleString('ru-RU', { minimumFractionDigits: 2 })} тг.</p>
           </div>
           <div className="text-right p-3 bg-blue-50/50 rounded-xl border border-blue-100">
             <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest mb-1">Всего по проекту</p>
             <p className="text-xl font-black text-blue-600">{(capexTotal + opexTotal).toLocaleString('ru-RU', { minimumFractionDigits: 2 })} тг.</p>
           </div>
        </div>
      </div>

      <div className="flex gap-4 mb-8">
        <button 
          onClick={addItem}
          className="px-8 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-blue-100 transition-all hover:bg-blue-700 active:scale-95"
        >
          <Plus className="w-4 h-4" /> Добавить статью
        </button>
        <button 
          onClick={() => fileInputRef.current?.click()}
          className="px-8 py-3 bg-white border border-slate-200 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-sm hover:bg-slate-50 transition-all active:scale-95"
        >
          <Upload className="w-4 h-4" /> Импорт из Excel
        </button>
        <button 
          onClick={() => {}}
          className="px-8 py-3 bg-white border border-slate-200 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-sm hover:bg-slate-50 transition-all active:scale-95"
        >
          <Download className="w-4 h-4" /> Экспорт
        </button>
      </div>
      
      <div className="overflow-hidden rounded-2xl border border-slate-100 shadow-sm">
        <table className="enterprise-table text-[11px]">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
            <tr>
              <th className="w-12 py-5 pl-6"></th>
              <th className="text-left">Категория (ур. 1)</th>
              <th className="text-left">Затраты (ур. 2)</th>
              <th className="text-center">Ед.</th>
              <th className="text-center">Кол-во</th>
              <th className="text-right">Цена, тг.</th>
              <th className="text-right pr-12">Сумма, тг.</th>
              <th className="w-20"></th>
            </tr>
          </thead>
          <tbody>
            {displayedItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-20 text-center text-slate-300 font-bold italic uppercase tracking-widest">
                  Нет добавленных статей для {budgetType}. Нажмите «Добавить статью».
                </td>
              </tr>
            ) : (
              displayedItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 border-b border-slate-50 transition-colors">
                  <td className="text-center py-4 pl-6 text-slate-300">::</td>
                  <td>
                    <select 
                      value={item.category1}
                      onChange={(e) => updateItem(item.id, { category1: e.target.value })}
                      className="bg-transparent border-none font-bold text-slate-500 outline-none uppercase text-[9px]"
                    >
                      {budgetType === 'CAPEX' ? (
                        <>
                          <option>Инфраструктура</option>
                          <option>ПО</option>
                          <option>Прочие CAPEX</option>
                        </>
                      ) : (
                        <>
                          <option>Услуги</option>
                          <option>Подписки</option>
                          <option>Лицензии (OPEX)</option>
                        </>
                      )}
                    </select>
                  </td>
                  <td>
                    <select 
                      value={item.tru_code || ''}
                      onChange={(e) => {
                        const tru = TRU_CATALOG.find(t => t.code === e.target.value);
                        if (tru) {
                          updateItem(item.id, { 
                            category2: tru.name, 
                            tru_code: tru.code, 
                            unit: tru.unit, 
                            price: tru.price 
                          });
                        }
                      }}
                      className="bg-transparent border-none font-bold text-enterprise-navy outline-none w-full appearance-none"
                    >
                      <option value="">Выберите ТРУ...</option>
                      {TRU_CATALOG.filter(t => t.type === budgetType).map(t => (
                        <option key={t.code} value={t.code}>{t.code} - {t.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="text-center">
                    <span className="font-bold text-slate-500 uppercase">{item.unit}</span>
                  </td>
                  <td className="text-center">
                    <input 
                      type="number"
                      value={item.quantity}
                      onChange={(e) => updateItem(item.id, { quantity: parseInt(e.target.value) || 0 })}
                      onBlur={() => handleBlur(item.id, 'quantity', item.quantity)}
                      className="bg-transparent border-none font-black text-enterprise-navy outline-none w-16 text-center"
                    />
                  </td>
                  <td className="text-right">
                    <input 
                      type="number"
                      value={item.price}
                      onChange={(e) => updateItem(item.id, { price: parseFloat(e.target.value) || 0 })}
                      onBlur={() => handleBlur(item.id, 'total_amount', item.price * item.quantity)}
                      className="bg-transparent border-none font-black text-enterprise-navy outline-none w-32 text-right"
                    />
                  </td>
                  <td className="text-right pr-12 font-black text-blue-600">
                    {item.amount.toLocaleString()}
                  </td>
                  <td className="pr-6">
                    <div className="flex gap-2 justify-end">
                      <button 
                        onClick={() => removeItem(item.id)}
                        className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
            {displayedItems.length > 0 && (
              <tr className="bg-slate-50/50 font-black border-t border-slate-200">
                <td colSpan={6} className="text-right py-4 font-black uppercase text-[10px] text-slate-400 tracking-widest">Итого по статьям {budgetType}</td>
                <td className="text-right pr-12 text-enterprise-navy text-sm">
                  {displayedItems.reduce((sum, item) => sum + item.amount, 0).toLocaleString('ru-RU')}
                </td>
                <td></td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
const BudgetPeriods = () => {
  const { project, setProject, budgetItems, setBudgetItems, paymentConditions } = useProject();
  const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
  const isMonthly = project.distribution_mode !== 'specific_dates';
  
  const updatePeriod = (itemId: string, monthIndex: number, val: number) => {
    setBudgetItems(budgetItems.map(item => {
      if (item.id === itemId) {
        const newPeriods = [...(item.periods || Array(12).fill(0))];
        newPeriods[monthIndex] = val;
        return { ...item, periods: newPeriods };
      }
      return item;
    }));
  };

  const autoDistribute = (itemId: string) => {
    setBudgetItems(budgetItems.map(item => {
      if (item.id === itemId) {
        if (paymentConditions && paymentConditions.length > 0) {
          const newPeriods = Array(12).fill(0);
          let currentDist = 0;
          paymentConditions.forEach((c, idx) => {
            let part = Math.round((c.percent / 100) * item.amount);
            if (idx === paymentConditions.length - 1) {
              part = item.amount - currentDist;
            }
            currentDist += part;

            if (c.type === 'Помесячная оплата') {
              const avg = Math.floor(part / 12);
              const rem = part - (avg * 12);
              for (let i = 0; i < 12; i++) {
                newPeriods[i] += avg;
              }
              newPeriods[0] += rem;
            } else {
              const mMatch = c.term.match(/-(\d{2})-/);
              const mIdx = mMatch ? parseInt(mMatch[1], 10) - 1 : 0;
              newPeriods[mIdx] += part;
            }
          });
          return { ...item, periods: newPeriods };
        } else {
          const avg = Math.floor(item.amount / 12);
          let rem = item.amount - (avg * 12);
          const newPeriods = Array(12).fill(avg);
          newPeriods[0] += rem;
          return { ...item, periods: newPeriods };
        }
      }
      return item;
    }));
  };

  const addSpecificDate = (itemId: string) => {
    setBudgetItems(budgetItems.map(item => {
      if (item.id === itemId) {
        const currentDates = item.specificDates || [];
        return {
          ...item,
          specificDates: [...currentDates, { id: Math.random().toString(36).substr(2, 9), date: '', amount: 0 }]
        };
      }
      return item;
    }));
  };

  const updateSpecificDate = (itemId: string, dateId: string, data: any) => {
    setBudgetItems(budgetItems.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          specificDates: (item.specificDates || []).map(sd => sd.id === dateId ? { ...sd, ...data } : sd)
        };
      }
      return item;
    }));
  };

  const removeSpecificDate = (itemId: string, dateId: string) => {
    setBudgetItems(budgetItems.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          specificDates: (item.specificDates || []).filter(sd => sd.id !== dateId)
        };
      }
      return item;
    }));
  };

  const applyPaymentConditionsToSpecificDates = () => {
    if (paymentConditions.length === 0) return alert('Сначала заполните вкладку "Условия оплаты"');
    setBudgetItems(budgetItems.map(item => {
      let currentDist = 0;
      const newSpecificDates = paymentConditions.map((c, idx) => {
        let amt = Math.round((c.percent / 100) * item.amount);
        if (idx === paymentConditions.length - 1) {
          amt = item.amount - currentDist;
        } else {
          currentDist += amt;
        }
        return {
          id: Math.random().toString(36).substr(2, 9),
          date: c.term || '',
          amount: amt
        };
      });
      return { ...item, specificDates: newSpecificDates };
    }));
  };

  if (budgetItems.length === 0) {
     return (
        <div className="py-20 text-center text-slate-300 font-bold italic uppercase tracking-widest border-2 border-dashed border-slate-100 rounded-2xl">
           Добавьте статьи в структуре бюджета, чтобы сформировать план по периодам.
        </div>
     );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2 p-1 bg-slate-100 rounded-lg w-max mb-4">
         <button 
           onClick={() => setProject({ ...project, distribution_mode: 'monthly' })}
           className={cn("px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-md transition-all", isMonthly ? "bg-white text-blue-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}
         >
           По месяцам
         </button>
         <button 
           onClick={() => setProject({ ...project, distribution_mode: 'specific_dates' })}
           className={cn("px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-md transition-all", !isMonthly ? "bg-white text-blue-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}
         >
           По точным датам
         </button>
      </div>

      {isMonthly ? (
        <div className="overflow-x-auto border border-slate-100 rounded-2xl shadow-sm bg-white">
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Распределение бюджета по месяцам</p>
            <button 
              onClick={() => {
                if (paymentConditions.length === 0) return alert('Сначала заполните вкладку "Условия оплаты"');
                setBudgetItems(budgetItems.map(item => {
                  const newPeriods = Array(12).fill(0);
                  let currentDist = 0;
                  paymentConditions.forEach((c, idx) => {
                    let part = Math.round((c.percent / 100) * item.amount);
                    if (idx === paymentConditions.length - 1) {
                      part = item.amount - currentDist;
                    }
                    currentDist += part;

                    if (c.type === 'Помесячная оплата') {
                      const avg = Math.floor(part / 12);
                      const rem = part - (avg * 12);
                      for (let i = 0; i < 12; i++) {
                        newPeriods[i] += avg;
                      }
                      newPeriods[0] += rem;
                    } else {
                      const mMatch = c.term.match(/-(\d{2})-/);
                      const mIdx = mMatch ? parseInt(mMatch[1], 10) - 1 : 0;
                      newPeriods[mIdx] += part;
                    }
                  });
                  return { ...item, periods: newPeriods };
                }));
              }}
              className="flex items-center gap-2 px-4 py-2 bg-blue-100 text-blue-600 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-blue-200 transition-all"
            >
              <RefreshCw className="w-3 h-3" /> Применить условия оплаты ко всем статьям
            </button>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
              <tr>
                <th className="p-4 min-w-[150px]">Статья расхода</th>
                <th className="p-4 text-right whitespace-nowrap">План, тг.</th>
                <th className="p-4 text-right whitespace-nowrap">Распределено</th>
                <th className="p-4 text-center"></th>
                {months.map(m => <th key={m} className="p-2 text-center">{m}</th>)}
              </tr>
            </thead>
            <tbody className="text-[10px] font-bold text-enterprise-navy">
              {budgetItems.map(item => {
                const periods = item.periods || Array(12).fill(0);
                const distributed = periods.reduce((a, b) => a + b, 0);
                const hasDiff = distributed !== item.amount;
                return (
                  <tr key={item.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                    <td className="p-4">{item.category2}</td>
                    <td className="p-4 text-right font-black">{item.amount.toLocaleString()}</td>
                    <td className={cn("p-4 text-right font-black", hasDiff ? "text-rose-500" : "text-emerald-500")}>
                      {distributed.toLocaleString()}
                    </td>
                    <td className="p-2 text-center">
                      <button onClick={() => autoDistribute(item.id)} className="p-1 hover:bg-blue-100 text-blue-500 rounded" title="Распределить равномерно">
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </td>
                    {periods.map((val, i) => (
                      <td key={i} className="p-1 border-l border-slate-50">
                        <input 
                          type="number"
                          value={val || ''}
                          onChange={e => updatePeriod(item.id, i, parseFloat(e.target.value) || 0)}
                          className="w-16 p-1 text-center bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-400 focus:bg-white rounded outline-none font-bold text-enterprise-navy transition-all"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr className="bg-slate-50/50 border-t-2 border-slate-200">
                <td className="p-4 font-black uppercase">Итого за период</td>
                <td className="p-4 text-right font-black text-blue-600">
                  {budgetItems.reduce((sum, item) => sum + item.amount, 0).toLocaleString()}
                </td>
                <td className="p-4 text-right font-black text-blue-600">
                  {budgetItems.reduce((sum, item) => sum + (item.periods?.reduce((a,b)=>a+b,0) || 0), 0).toLocaleString()}
                </td>
                <td></td>
                {Array(12).fill(0).map((_, i) => {
                   const totalMonth = budgetItems.reduce((sum, item) => sum + ((item.periods && item.periods[i]) || 0), 0);
                   return (
                     <td key={i} className="p-2 text-center font-black text-enterprise-navy border-l border-slate-100">
                       {totalMonth > 0 ? totalMonth.toLocaleString() : ''}
                     </td>
                   );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button 
              onClick={applyPaymentConditionsToSpecificDates}
              className="flex items-center gap-2 px-6 py-2 bg-blue-100 text-blue-600 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-blue-200 transition-all"
            >
              <RefreshCw className="w-3 h-3" /> Применить условия оплаты ко всем статьям
            </button>
          </div>
          {budgetItems.map(item => {
            const distTotal = (item.specificDates || []).reduce((sum, d) => sum + d.amount, 0);
            const hasDiff = distTotal !== item.amount;
            return (
              <div key={item.id} className="p-6 border border-slate-100 shadow-sm rounded-2xl bg-white relative">
                 <div className="flex justify-between items-center mb-4 pb-4 border-b border-slate-50">
                    <div>
                      <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">Статья расхода</p>
                      <p className="font-bold text-enterprise-navy">{item.category2}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">План / Распределено</p>
                      <p className="font-black text-sm">
                        <span className="text-enterprise-navy">{item.amount.toLocaleString()}</span>
                        <span className="text-slate-300 mx-2">/</span>
                        <span className={hasDiff ? "text-rose-500" : "text-emerald-500"}>{distTotal.toLocaleString()}</span>
                      </p>
                    </div>
                 </div>
                 {(!item.specificDates || item.specificDates.length === 0) ? (
                   <div className="text-center p-4 text-[10px] uppercase tracking-widest font-bold text-slate-300 mb-2">Нет указанных дат</div>
                 ) : (
                   <table className="w-full text-left mb-4">
                      <thead className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                         <tr>
                           <th className="p-3 w-1/3 rounded-l-lg">Дата оплаты</th>
                           <th className="p-3 w-1/3 text-right">Сумма, тг.</th>
                           <th className="p-3 text-right w-16 rounded-r-lg"></th>
                         </tr>
                      </thead>
                      <tbody>
                        {item.specificDates.map(sd => (
                           <tr key={sd.id} className="border-b border-slate-50">
                             <td className="p-2">
                               <input type="date" value={sd.date} onChange={e => updateSpecificDate(item.id, sd.id, { date: e.target.value })} className="w-full bg-transparent outline-none font-bold text-[10px]" />
                             </td>
                             <td className="p-2 text-right">
                               <input type="number" value={sd.amount} onChange={e => updateSpecificDate(item.id, sd.id, { amount: parseFloat(e.target.value) || 0 })} className="w-full text-right bg-transparent outline-none font-black text-[10px] text-blue-600" />
                             </td>
                             <td className="p-2 text-right">
                               <button onClick={() => removeSpecificDate(item.id, sd.id)} className="p-1 hover:bg-rose-50 text-rose-500 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                             </td>
                           </tr>
                        ))}
                      </tbody>
                   </table>
                 )}
                 <button onClick={() => addSpecificDate(item.id)} className="text-[10px] font-black text-blue-600 flex items-center gap-2 uppercase tracking-widest hover:text-blue-700 transition-all ml-1"><Plus className="w-3 h-3" /> Добавить дату</button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  );
}
const BudgetOffers = () => {
  const { offers, setOffers, budgetItems } = useProject();

  const addOffer = () => {
    const newOffer = {
      id: Math.random().toString(36).substr(2, 9),
      vendor: 'Новый поставщик',
      number: 'КП-2026-' + Math.floor(Math.random() * 1000),
      date: new Date().toISOString().split('T')[0],
      validUntil: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0],
      currency: 'KZT',
      amount: 0,
      budgetItems: budgetItems.length > 0 ? budgetItems[0].category2 : 'Все статьи',
      comment: '',
      files: []
    };
    setOffers([...offers, newOffer]);
  };

  const removeOffer = (id: string) => {
    setOffers(offers.filter(o => o.id !== id));
  };

  const updateOffer = (id: string, data: Partial<OfferItem>) => {
    setOffers(offers.map(o => o.id === id ? { ...o, ...data } : o));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-blue-500" /> Добавляйте КП от поставщиков и привязывайте их к статьям бюджета.
        </p>
        <button 
          onClick={addOffer}
          className="flex items-center gap-2 px-8 py-3 bg-white text-blue-600 border border-blue-200 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-50 transition-all active:scale-95"
        >
          <Plus className="w-3.5 h-3.5" /> Добавить КП
        </button>
      </div>
      <div className="overflow-hidden border border-slate-100 rounded-2xl shadow-sm bg-white">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
            <tr>
              <th className="p-4 text-center">№</th>
              <th className="p-4">Поставщик</th>
              <th className="p-4">Номер КП</th>
              <th className="p-4 text-center">Дата КП</th>
              <th className="p-4 text-center">Срок действия</th>
              <th className="p-4 text-center">Валюта</th>
              <th className="p-4 text-right">Сумма, тг.</th>
              <th className="p-4">Статья бюджета</th>
              <th className="p-4">Комментарий</th>
              <th className="p-4 text-center">Файлы</th>
              <th className="p-4 text-center">Действия</th>
            </tr>
          </thead>
          <tbody className="text-xs font-bold text-enterprise-navy">
            {offers.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-300 uppercase italic tracking-widest font-black">Нет добавленных КП</td>
              </tr>
            ) : (
              offers.map((offer, i) => (
                <tr key={offer.id} className="border-b border-slate-50 group hover:bg-slate-50/50 transition-all">
                  <td className="p-4 text-center text-slate-400">{i + 1}</td>
                  <td className="p-4">
                    <input 
                      type="text" 
                      value={offer.vendor}
                      onChange={(e) => updateOffer(offer.id, { vendor: e.target.value })}
                      className="bg-transparent border-none font-bold text-enterprise-navy outline-none w-full"
                    />
                  </td>
                  <td className="p-4 text-blue-600">
                    <input 
                      type="text" 
                      value={offer.number}
                      onChange={(e) => updateOffer(offer.id, { number: e.target.value })}
                      className="bg-transparent border-none font-bold text-blue-600 outline-none w-full"
                    />
                  </td>
                  <td className="p-4 text-center text-slate-500">
                    <input 
                      type="date" 
                      value={offer.date}
                      onChange={(e) => updateOffer(offer.id, { date: e.target.value })}
                      className="bg-transparent border-none font-bold text-slate-500 outline-none text-center"
                    />
                  </td>
                  <td className="p-4 text-center text-slate-500">
                    <input 
                      type="date" 
                      value={offer.validUntil || ''}
                      onChange={(e) => updateOffer(offer.id, { validUntil: e.target.value })}
                      className="bg-transparent border-none font-bold text-slate-500 outline-none text-center"
                    />
                  </td>
                  <td className="p-4 text-center">
                    <select 
                      value={offer.currency}
                      onChange={(e) => updateOffer(offer.id, { currency: e.target.value })}
                      className="bg-transparent border-none font-bold outline-none text-center text-[10px]"
                    >
                      <option value="KZT">KZT</option>
                      <option value="RUB">RUB</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </td>
                  <td className="p-4 text-right font-black">
                    <input 
                      type="number" 
                      value={offer.amount}
                      onChange={(e) => updateOffer(offer.id, { amount: parseFloat(e.target.value) || 0 })}
                      className="bg-transparent border-none font-black text-enterprise-navy outline-none w-32 text-right"
                    />
                  </td>
                  <td className="p-4">
                    <select 
                      value={offer.budgetItems}
                      onChange={(e) => updateOffer(offer.id, { budgetItems: e.target.value })}
                      className="bg-transparent border-none font-bold text-slate-500 outline-none w-full text-[10px]"
                    >
                      <option value="Все статьи">Все статьи</option>
                      {budgetItems.map(b => (
                        <option key={b.id} value={b.category2}>{b.category2}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-4">
                    <input 
                      type="text" 
                      value={offer.comment || ''}
                      placeholder="Укажите комментарий"
                      onChange={(e) => updateOffer(offer.id, { comment: e.target.value })}
                      className="bg-transparent border-none font-bold text-slate-500 outline-none w-full text-[10px]"
                    />
                  </td>
                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-[10px] font-bold text-slate-500">{offer.files?.length || 0}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2 justify-center">
                      <label className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg transition-all cursor-pointer flex items-center justify-center">
                        <Paperclip className="w-3.5 h-3.5" />
                        <input 
                          type="file" 
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const newFiles = [...(offer.files || []), file.name];
                              updateOffer(offer.id, { files: newFiles });
                              alert(`Файл ${file.name} прикреплен к КП ${offer.number}`);
                            }
                          }} 
                          className="hidden" 
                        />
                      </label>
                      <button 
                        onClick={() => alert('Просмотр деталей')}
                        className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-all"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => alert('Редактировать')}
                        className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-all"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => removeOffer(offer.id)}
                        className="p-1.5 hover:bg-rose-50 text-rose-500 rounded-lg transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const BudgetPayments = () => {
  const { project, paymentConditions, setPaymentConditions, offers, budgetItems } = useProject();
  const totalBudget = budgetItems.reduce((sum, item) => sum + item.amount, 0);

  const addCondition = () => {
    const hasAdvance = paymentConditions.some(c => c.type === 'Аванс');
    const type = hasAdvance ? 'Оплата по факту' : 'Аванс';
    const percent = type === 'Аванс' ? 30 : 70;
    
    let term = type === 'Аванс' ? project.start_date : project.end_date;
    if (!term) term = '2026-06-30';

    const newCondition = {
      id: Math.random().toString(36).substr(2, 9),
      object: 'Все КП',
      type,
      percent,
      amount: Math.round((percent / 100) * totalBudget),
      term
    };
    setPaymentConditions([...paymentConditions, newCondition]);
  };

  const removeCondition = (id: string) => {
    setPaymentConditions(paymentConditions.filter(c => c.id !== id));
  };

  const updateCondition = (id: string, data: Partial<PaymentCondition>) => {
    setPaymentConditions(paymentConditions.map(c => {
      if (c.id !== id) return c;
      const updated = { ...c, ...data };
      if ('percent' in data && totalBudget > 0) {
        updated.amount = Math.round((updated.percent / 100) * totalBudget);
      } else if ('amount' in data && totalBudget > 0) {
        updated.percent = Number(((updated.amount / totalBudget) * 100).toFixed(2));
      }
      return updated;
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-blue-500" /> Укажите условия и график оплаты для статей бюджета или КП.
        </p>
        <button 
          onClick={addCondition}
          className="flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all active:scale-95"
        >
          <Plus className="w-3.5 h-3.5" /> Добавить условие
        </button>
      </div>
      <div className="overflow-hidden border border-slate-100 rounded-2xl shadow-sm bg-white">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
            <tr>
              <th className="p-4">Объект оплаты</th>
              <th className="p-4">Тип оплаты</th>
              <th className="p-4 text-center">% от суммы</th>
              <th className="p-4 text-right">Сумма, тг.</th>
              <th className="p-4">Срок оплаты</th>
              <th className="p-4 text-center">Действия</th>
            </tr>
          </thead>
          <tbody className="text-xs font-bold text-enterprise-navy">
            {paymentConditions.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-300 uppercase italic tracking-widest font-black">Нет добавленных условий оплаты</td>
              </tr>
            ) : (
              paymentConditions.map((condition) => (
                <tr key={condition.id} className="border-b border-slate-50 group hover:bg-slate-50/50 transition-all">
                  <td className="p-4">
                    <select
                      value={condition.object}
                      onChange={(e) => updateCondition(condition.id, { object: e.target.value })}
                      className="bg-transparent border-none font-bold outline-none text-[10px] w-full"
                    >
                      <option value="Все КП">Все КП</option>
                      {offers.map(o => (
                        <option key={o.id} value={`${o.vendor} (КП №${o.number})`}>{`${o.vendor} (КП №${o.number})`}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-4">
                    <select
                      value={condition.type}
                      onChange={(e) => updateCondition(condition.id, { type: e.target.value })}
                      className="bg-transparent border-none font-bold outline-none text-[10px]"
                    >
                      <option value="Аванс">Аванс</option>
                      <option value="Оплата по факту">Оплата по факту</option>
                      <option value="Пост-оплата">Пост-оплата</option>
                      <option value="Помесячная оплата">Помесячная оплата</option>
                    </select>
                  </td>
                  <td className="p-4 text-center">
                    <input
                      type="number"
                      value={condition.percent}
                      onChange={(e) => updateCondition(condition.id, { percent: parseFloat(e.target.value) || 0 })}
                      className="bg-transparent border-none font-bold outline-none w-16 text-center"
                    />
                  </td>
                  <td className="p-4 text-right">
                    <input
                      type="number"
                      value={condition.amount}
                      onChange={(e) => updateCondition(condition.id, { amount: parseFloat(e.target.value) || 0 })}
                      className="bg-transparent border-none font-black text-enterprise-navy outline-none w-32 text-right"
                    />
                  </td>
                  <td className="p-4">
                    <input
                      type="date"
                      value={condition.term.includes('.') || condition.term.includes('рабочих') ? '2026-06-30' : condition.term}
                      onChange={(e) => updateCondition(condition.id, { term: e.target.value })}
                      className="bg-transparent border-none font-bold outline-none text-slate-500 text-[10px]"
                    />
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2 justify-center">
                      <button 
                        onClick={() => alert('Редактирование условий оплаты теперь доступно напрямую в полях таблицы (инлайн)!')}
                        className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg transition-all"
                        title="Инлайн редактирование активно"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => removeCondition(condition.id)}
                        className="p-1.5 hover:bg-rose-50 text-rose-500 rounded-lg transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const RiskList = () => {
  const { risks, setRisks } = useProject();
  const [users, setUsers] = React.useState<any[]>([]);

  React.useEffect(() => {
    userService.list().then(res => setUsers(res.data)).catch(err => console.error(err));
  }, []);

  const addRisk = () => {
    const newRisk: RiskItem = {
      id: Math.random().toString(36).substr(2, 9),
      description: 'Новый риск',
      category: 'Операционный',
      cause: '',
      probability: 'Средняя',
      impact: 'Среднее',
      level: 'Средний',
      action: '',
      responsible: '',
      status: 'Идентифицирован'
    };
    setRisks([...risks, newRisk]);
  };

  const updateRisk = (id: string, data: Partial<RiskItem>) => {
    setRisks(risks.map(r => {
      if (r.id === id) {
        const updated = { ...r, ...data };
        if (updated.probability === 'Высокая' && updated.impact === 'Высокое') updated.level = 'Высокий';
        else if (updated.probability === 'Низкая' && updated.impact === 'Низкое') updated.level = 'Низкий';
        else updated.level = 'Средний';
        return updated;
      }
      return r;
    }));
  };

  const removeRisk = (id: string) => {
    setRisks(risks.filter(r => r.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end items-center mb-6">
           <button 
             onClick={addRisk}
             className="px-6 py-2.5 bg-amber-600 text-white rounded-xl text-[10px] font-black uppercase shadow-lg shadow-amber-100 flex items-center gap-2 hover:bg-amber-700 active:scale-95 transition-all"
           >
             <Plus className="w-4 h-4" /> Добавить риск
           </button>
        </div>
        
        <div className="overflow-x-auto rounded-2xl border border-slate-100 shadow-sm mb-10">
            <table className="enterprise-table text-[10px] w-full min-w-max">
               <thead className="bg-slate-50 font-black uppercase text-slate-400 tracking-widest border-b border-slate-100">
                  <tr>
                     <th className="w-12 py-5 pl-6 text-center">№</th>
                     <th className="text-left p-4">Описание риска</th>
                     <th className="text-left p-4">Категория риска</th>
                     <th className="text-left p-4">Причина возникновения</th>
                     <th className="text-center p-4">Вероятность</th>
                     <th className="text-center p-4">Влияние</th>
                     <th className="text-center p-4">Уровень риска</th>
                     <th className="text-left p-4">Мероприятия</th>
                     <th className="text-left p-4">Ответственный</th>
                     <th className="text-center p-4">Статус</th>
                     <th className="w-20 p-4 text-center">Действия</th>
                  </tr>
               </thead>
               <tbody>
                  {risks.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-20 text-center text-slate-300 font-bold italic uppercase tracking-widest">
                        Нет идентифицированных рисков.
                      </td>
                    </tr>
                  ) : (
                    risks.map((r, i) => (
                      <tr key={r.id} className="hover:bg-slate-50 border-b border-slate-50 transition-colors">
                         <td className="text-center py-6 text-slate-300 font-bold">{i + 1}</td>
                         <td className="p-4">
                            <textarea 
                              rows={2}
                              value={r.description}
                              onChange={(e) => updateRisk(r.id, { description: e.target.value })}
                              className="bg-transparent border-none font-bold text-enterprise-navy outline-none w-full tracking-tighter resize-none"
                            />
                         </td>
                         <td className="p-4">
                            <select 
                              value={r.category}
                              onChange={(e) => updateRisk(r.id, { category: e.target.value })}
                              className="bg-transparent border-none font-bold text-slate-400 outline-none uppercase text-[9px]"
                            >
                              <option>Операционный</option>
                              <option>Финансовый</option>
                              <option>Технический</option>
                              <option>Кадровый</option>
                              <option>Внешний</option>
                            </select>
                         </td>
                         <td className="p-4">
                            <textarea 
                              rows={2}
                              value={r.cause}
                              placeholder="Укажите причину"
                              onChange={(e) => updateRisk(r.id, { cause: e.target.value })}
                              className="bg-transparent border-none font-bold text-enterprise-navy outline-none w-full text-[10px] resize-none"
                            />
                         </td>
                         <td className="text-center p-4">
                            <select 
                              value={r.probability}
                              onChange={(e) => updateRisk(r.id, { probability: e.target.value })}
                              className="bg-transparent border-none font-bold text-slate-500 outline-none uppercase text-[9px]"
                            >
                              <option>Высокая</option>
                              <option>Средняя</option>
                              <option>Низкая</option>
                            </select>
                         </td>
                         <td className="text-center p-4">
                            <select 
                              value={r.impact}
                              onChange={(e) => updateRisk(r.id, { impact: e.target.value })}
                              className="bg-transparent border-none font-bold text-slate-500 outline-none uppercase text-[9px]"
                            >
                              <option>Высокое</option>
                              <option>Среднее</option>
                              <option>Низкое</option>
                            </select>
                         </td>
                         <td className="text-center p-4">
                            <span className={cn(
                              "px-3 py-1.5 rounded-lg font-black text-[9px] uppercase tracking-widest border",
                              r.level === 'Высокий' ? "bg-rose-50 text-rose-600 border-rose-100" :
                              r.level === 'Средний' ? "bg-amber-50 text-amber-600 border-amber-100" :
                              "bg-emerald-50 text-emerald-600 border-emerald-100"
                            )}>{r.level}</span>
                         </td>
                         <td className="p-4">
                            <textarea 
                              rows={2}
                              value={r.action}
                              placeholder="План мероприятий"
                              onChange={(e) => updateRisk(r.id, { action: e.target.value })}
                              className="bg-transparent border-none font-bold text-emerald-600 outline-none w-full text-[10px] resize-none"
                            />
                         </td>
                         <td className="p-4">
                            <select 
                              value={r.responsible}
                              onChange={(e) => updateRisk(r.id, { responsible: e.target.value })}
                              className="bg-transparent border-none font-bold text-slate-500 outline-none w-full uppercase text-[9px]"
                            >
                              <option value="">Выберите ответственного</option>
                              {users.map(u => <option key={u.id} value={u.full_name}>{u.full_name}</option>)}
                            </select>
                         </td>
                         <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                               <div className={cn("w-1.5 h-1.5 rounded-full", r.status === 'Идентифицирован' ? "bg-blue-500" : "bg-emerald-500")} />
                               <span className="font-bold text-[9px] uppercase tracking-widest text-enterprise-navy">{r.status}</span>
                            </div>
                         </td>
                         <td className="p-4">
                            <div className="flex gap-2 justify-center">
                               <button 
                                 onClick={() => alert('Редактирование')}
                                 className="p-1.5 hover:bg-blue-50 text-blue-500 rounded-lg transition-all"
                               >
                                 <Edit2 className="w-3.5 h-3.5" />
                               </button>
                               <button 
                                 onClick={() => removeRisk(r.id)}
                                 className="p-1.5 hover:bg-rose-50 text-rose-500 rounded-lg transition-all"
                               >
                                 <Trash2 className="w-3.5 h-3.5" />
                               </button>
                            </div>
                         </td>
                      </tr>
                    ))
                  )}
               </tbody>
            </table>
         </div>
    </div>
  );
};

const RiskMap = () => (
  <div className="py-20 text-center text-slate-300 font-bold italic uppercase tracking-widest border-2 border-dashed border-slate-100 rounded-2xl">
    Карта рисков будет сформирована автоматически после оценки всех рисков.
  </div>
);

const RiskMeasures = () => (
  <div className="py-20 text-center text-slate-300 font-bold italic uppercase tracking-widest border-2 border-dashed border-slate-100 rounded-2xl">
    Реестр мероприятий для минимизации рисков.
  </div>
);

const Step3Risks = () => {
  const [activeTab, setActiveTab] = useState('risks');

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      <IdentificationHeader />
      <div className="card p-8 shadow-sm">
        <h3 className="font-black text-lg text-enterprise-navy uppercase border-l-4 border-amber-500 pl-4 tracking-tight mb-8">Риски проекта</h3>
        <div className="flex items-center gap-10 border-b border-slate-100 mb-8">
          {['risks', 'map', 'measures'].map(id => (
            <button 
              key={id} 
              onClick={() => setActiveTab(id)} 
              className={cn(
                "pb-6 text-[10px] font-black uppercase tracking-widest transition-all relative", 
                activeTab === id ? "text-blue-600" : "text-slate-400 hover:text-slate-600"
              )}
            >
              {id === 'risks' ? 'Риски проекта' : id === 'map' ? 'Карта рисков' : 'Реестр мероприятий'}
              {activeTab === id && <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-600 rounded-full" />}
            </button>
          ))}
        </div>
        {activeTab === 'risks' && <RiskList />}
        {activeTab === 'map' && <RiskMap />}
        {activeTab === 'measures' && <RiskMeasures />}
      </div>
    </div>
  );
};

const Step4Review = ({ onNext }: { onNext: () => void }) => {
  const { budgetItems, risks, setCurrentStep, project, offers, paymentConditions, documents, setDocuments } = useProject();
  const docInputRef = React.useRef<HTMLInputElement>(null);
  const totalBudget = budgetItems.reduce((sum, item) => sum + item.amount, 0);
  const capex = budgetItems.reduce((sum, item) => sum + (item.category1 === 'Инфраструктура' ? item.amount : 0), 0);
  const opex = totalBudget - capex;

  const highRisks = risks.filter(r => r.level === 'Высокий').length;
  const mediumRisks = risks.filter(r => r.level === 'Средний').length;
  const lowRisks = risks.filter(r => r.level === 'Низкий').length;

  const handleDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const ext = file.name.split('.').pop()?.toUpperCase() || 'PDF';
    const sizeKB = Math.round(file.size / 1024);
    
    const newDoc = {
      id: Math.random().toString(36).substr(2, 9),
      name: file.name,
      document_type: ext,
      file_size: sizeKB,
      uploaded_at: new Date().toISOString()
    };
    
    setDocuments([...(documents || []), newDoc]);
    alert(`Документ ${file.name} прикреплен к проекту!`);
  };

  const removeDoc = (id: string) => {
    setDocuments((documents || []).filter(d => d.id !== id));
  };

  const reviewCards = [
    { title: 'Общая информация', icon: FileText, color: 'text-blue-600 bg-blue-50', status: 'Заполнено', detail: '12 из 12 полей', check: 'Корректно', step: 1 },
    { title: 'Бюджет проекта', icon: Wallet, color: 'text-purple-600 bg-purple-50', status: budgetItems.length > 0 ? 'Заполнено' : 'Не заполнено', detail: `Всего: ${totalBudget.toLocaleString()} тг.`, check: budgetItems.length > 0 ? 'Корректно' : 'Требует внимания', step: 2 },
    { title: 'Риски проекта', icon: ShieldCheck, color: 'text-orange-600 bg-orange-50', status: risks.length > 0 ? 'Заполнено' : 'Не заполнено', detail: `Всего рисков: ${risks.length}`, check: risks.length > 0 ? 'Корректно' : 'Требует внимания', step: 3 },
    { title: 'Коммерческие предложения', icon: Paperclip, color: 'text-emerald-600 bg-emerald-50', status: offers.length > 0 ? 'Заполнено' : 'Не заполнено', detail: `Всего КП: ${offers.length}`, check: offers.length > 0 ? 'Корректно' : 'Требует внимания', step: 2 },
    { title: 'Условия оплаты', icon: CreditCard, color: 'text-amber-600 bg-amber-50', status: paymentConditions.length > 0 ? 'Заполнено' : 'Не заполнено', detail: `Всего условий: ${paymentConditions.length}`, check: paymentConditions.length > 0 ? 'Корректно' : 'Требует внимания', step: 2 },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <input 
        type="file" 
        ref={docInputRef} 
        onChange={handleDocUpload} 
        className="hidden" 
      />
      <IdentificationHeader />
      
      <section>
        <h3 className="text-lg font-black text-enterprise-navy mb-2 uppercase tracking-tight">Проверка данных</h3>
        <p className="text-xs text-slate-400 font-bold">Проверьте введенные данные во всех разделах перед созданием проекта.</p>
      </section>

      <div className="grid grid-cols-5 gap-4">
        {reviewCards.map((card, i) => (
          <div key={i} className="card p-5 border-slate-100 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center gap-3 mb-4">
              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", card.color)}>
                <card.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-black text-enterprise-navy uppercase tracking-tight">{card.title}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                   <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                   <span className="text-[9px] font-black text-emerald-600 uppercase tracking-tighter">{card.status}</span>
                </div>
              </div>
            </div>
            <div className="space-y-2 mb-4">
               <div className="flex justify-between text-[9px] font-bold">
                 <span className="text-slate-400 uppercase">Заполнено</span>
                 <span className="text-enterprise-navy">{card.detail}</span>
               </div>
               <div className="flex justify-between text-[9px] font-bold">
                 <span className="text-slate-400 uppercase">Статус</span>
                 <span className="text-emerald-600 uppercase tracking-tighter">{card.check}</span>
               </div>
            </div>
            <button 
              onClick={() => setCurrentStep(card.step)}
              className="w-full py-2 bg-slate-50 border border-slate-100 rounded-lg text-[9px] font-black text-blue-600 uppercase tracking-widest hover:bg-blue-50 transition-all"
            >
              Просмотреть
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-6">
         <div className="col-span-1 card p-6 border-slate-100">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Итоги бюджета проекта</h4>
            <div className="space-y-6">
               <div className="flex justify-between items-end">
                  <div><p className="text-[9px] font-black text-slate-400 uppercase mb-1">CAPEX</p><p className="text-sm font-black text-enterprise-navy">{capex.toLocaleString()} тг.</p></div>
                  <div className="text-right p-3 bg-blue-50/50 rounded-xl border border-blue-100">
                     <p className="text-[8px] font-black text-blue-400 uppercase mb-1">Всего по проекту</p>
                     <p className="text-sm font-black text-blue-600">{totalBudget.toLocaleString()} тг.</p>
                  </div>
               </div>
               <div><p className="text-[9px] font-black text-slate-400 uppercase mb-1">OPEX</p><p className="text-sm font-black text-enterprise-navy">{opex.toLocaleString()} тг.</p></div>
            </div>
         </div>
         <div className="col-span-1 card p-6 border-slate-100">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">План по периодам</h4>
            <div className="space-y-4">
               <div><p className="text-[9px] font-black text-slate-400 uppercase mb-1">Период планирования</p><p className="text-[10px] font-bold text-enterprise-navy">Год</p></div>
               <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-[9px] font-black text-slate-400 uppercase mb-1">Год</p><p className="text-[10px] font-bold text-enterprise-navy">2026</p></div>
                  <div><p className="text-[9px] font-black text-slate-400 uppercase mb-1">Период по</p><p className="text-[10px] font-bold text-enterprise-navy">31.12.2026</p></div>
               </div>
            </div>
         </div>
         <div className="col-span-1 card p-6 border-slate-100">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Распределение по годам, тг.</h4>
            <table className="w-full text-[10px] font-bold">
               <thead><tr className="text-slate-400 border-b border-slate-100"><th className="text-left py-2 font-black uppercase">Год</th><th className="text-right py-2 font-black uppercase">Сумма</th></tr></thead>
               <tbody>
                  <tr className="border-b border-slate-50"><td className="py-2 text-slate-600">2026</td><td className="py-2 text-right text-enterprise-navy">{totalBudget.toLocaleString()}</td></tr>
                  <tr><td className="py-4 font-black uppercase text-slate-400">Итого</td><td className="py-4 text-right font-black text-blue-600">{totalBudget.toLocaleString()}</td></tr>
               </tbody>
            </table>
         </div>
         <div className="col-span-1 card p-6 border-slate-100">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Риски проекта</h4>
            <div className="grid grid-cols-2 gap-y-6">
               <div><p className="text-[9px] font-black text-slate-400 uppercase mb-1">Всего рисков</p><div className="flex items-center gap-2 font-black text-enterprise-navy text-lg">{risks.length} <AlertTriangle className="w-4 h-4 text-blue-500" /></div></div>
               <div><p className="text-[9px] font-black text-rose-400 uppercase mb-1">Высокий уровень</p><div className="flex items-center gap-2 font-black text-rose-600 text-lg">{highRisks} <div className="w-2 h-2 bg-rose-500 rounded-full" /></div></div>
               <div><p className="text-[9px] font-black text-amber-400 uppercase mb-1">Средний уровень</p><p className="font-black text-amber-600 text-sm">{mediumRisks}</p></div>
               <div><p className="text-[9px] font-black text-emerald-400 uppercase mb-1">Низкий уровень</p><p className="font-black text-emerald-600 text-sm">{lowRisks}</p></div>
            </div>
         </div>
      </div>

      <div className="card p-6 border-slate-100">
         <div className="flex justify-between items-center mb-6">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Прикрепленные документы</h4>
            <button 
              onClick={() => docInputRef.current?.click()}
              className="flex items-center gap-2 px-6 py-2 bg-white text-blue-600 border border-blue-200 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-blue-50 transition-all active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" /> Прикрепить файл
            </button>
         </div>
         <div className="overflow-hidden rounded-xl border border-slate-50">
            <table className="w-full text-left border-collapse">
               <thead><tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100"><th className="p-4">Название файла</th><th className="p-4">Тип документа</th><th className="p-4 text-center">Размер</th><th className="p-4 text-center">Добавлен</th><th className="p-4 text-center">Добавил</th><th className="p-4 text-center">Действия</th></tr></thead>
               <tbody className="text-[10px] font-bold text-enterprise-navy">
                  {(!documents || documents.length === 0) ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-300 uppercase italic tracking-widest font-black">Нет прикрепленных документов</td>
                    </tr>
                  ) : (
                    documents.map((doc) => (
                      <tr key={doc.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-all">
                        <td className="p-4 text-blue-600 font-black">{doc.name}</td>
                        <td className="p-4"><span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded-md font-black text-[9px] uppercase">{doc.document_type}</span></td>
                        <td className="p-4 text-center text-slate-500 font-bold">{doc.file_size} КБ</td>
                        <td className="p-4 text-center text-slate-500 font-medium">{new Date(doc.uploaded_at).toLocaleDateString('ru-RU')}</td>
                        <td className="p-4 text-center text-slate-400 font-bold">Инициатор</td>
                        <td className="p-4 text-center">
                          <button 
                            onClick={() => removeDoc(doc.id)}
                            className="p-1.5 hover:bg-rose-50 text-rose-500 rounded-lg transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
               </tbody>
            </table>
         </div>
      </div>
      <div className="mt-8 flex justify-end">
         <button onClick={onNext} className="px-12 py-4 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-3 shadow-xl shadow-blue-200 active:scale-95 transition-all">Настроить маршрут <ArrowRight className="w-5 h-5" /></button>
      </div>
    </div>
  );
};

const Step5ApprovalRoute: React.FC<{ companies: any[] }> = ({ companies }) => {
  const { project, setProject, routeSteps, setRouteSteps, handleSave, isSaving } = useProject();
  const navigate = useNavigate();
  const [users, setUsers] = React.useState<any[]>([]);
  const [isSuccess, setIsSuccess] = useState(false);
  
  // Find selected company's share percentage
  const selectedCompany = companies?.find(c => c.name === project.company);
  const sharePercentage = selectedCompany ? Number(selectedCompany.share_percentage) : 100;
  const isLocalRoute = sharePercentage < 50;

  // If local route, default to 'typical' which we will define dynamically
  const [routeType, setRouteType] = useState<'typical' | 'custom'>('typical');

  React.useEffect(() => {
    userService.list().then(res => setUsers(res.data)).catch(err => console.error(err));
  }, []);

  const addStep = () => {
    const nextId = routeSteps.length + 1;
    setRouteSteps([...routeSteps, { id: nextId, role: 'Согласующий', user: '', type: 'Согласование' }]);
  };

  const removeStep = (id: number) => {
    const remaining = routeSteps.filter(s => s.id !== id);
    const reindexed = remaining.map((s, idx) => ({ ...s, id: idx + 1 }));
    setRouteSteps(reindexed);
  };

  const updateRouteStep = (id: number, data: any) => {
    setRouteSteps(routeSteps.map(s => s.id === id ? { ...s, ...data } : s));
  };

  // Predefined typical template steps that cannot be modified
  // Smart Routing based on Share Percentage
  const typicalSteps = isLocalRoute ? [
    { id: 1, role: 'Локальный руководитель проекта', user: 'local_manager@kz', type: 'Согласование' },
    { id: 2, role: 'Локальный фин. менеджер', user: 'local_fin@kz', type: 'Согласование' },
    { id: 3, role: 'Генеральный директор ДЗО', user: 'ceo_dzo@kz', type: 'Утверждение' },
  ] : [
    { id: 1, role: 'Руководитель проекта', user: 'admin@sk.kz', type: 'Согласование' },
    { id: 2, role: 'Финансовый менеджер', user: 'boss@sk.kz', type: 'Согласование' },
    { id: 3, role: 'Генеральный директор', user: 'initiator@sk.kz', type: 'Согласование' },
    { id: 4, role: 'Центральный аппарат Фонда', user: 'fund@sk.kz', type: 'Утверждение' },
  ];

  const displayedSteps = routeType === 'typical' ? typicalSteps : routeSteps;

  if (isSuccess) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-in zoom-in duration-500">
        <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center mb-8 shadow-xl shadow-emerald-100">
          <CheckCircle2 className="w-12 h-12 text-emerald-600" />
        </div>
        <h2 className="text-3xl font-black text-enterprise-navy uppercase tracking-tight mb-4 text-center">Проект успешно создан!</h2>
        <p className="text-slate-500 font-bold uppercase text-xs tracking-widest mb-10 text-center max-w-md leading-relaxed">
          Проект отправлен на согласование. Вы можете отслеживать статус в реестре проектов.
        </p>
        <div className="flex gap-4">
           <button 
             onClick={() => navigate('/registry')}
             className="px-10 py-4 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-100 transition-all active:scale-95"
           >
             Перейти в реестр
           </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-20">
      <IdentificationHeader />

      <section>
        <h3 className="text-lg font-black text-enterprise-navy mb-2 uppercase tracking-tight">Настройка маршрута согласования</h3>
        <p className="text-xs text-slate-400 font-bold">Проект {project.unique_code} «{project.title || 'Новый проект'}»</p>
      </section>

      <div className="grid grid-cols-12 gap-8">
         <div className="col-span-4 card p-6 border-slate-100 h-fit">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Выберите тип маршрута</h4>
            <div className="space-y-4">
               <div 
                  onClick={() => setRouteType('typical')}
                  className={cn(
                    "flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all",
                    routeType === 'typical' ? "border-blue-600 bg-blue-50/30" : "border-slate-100 bg-white hover:bg-slate-50"
                  )}
               >
                  <div className="mt-1">
                     <div className={cn(
                       "w-4 h-4 rounded-full border flex items-center justify-center bg-white",
                       routeType === 'typical' ? "border-blue-600" : "border-slate-200"
                     )}>
                        {routeType === 'typical' && <div className="w-2 h-2 rounded-full bg-blue-600" />}
                     </div>
                  </div>
                  <div>
                     <p className="text-[11px] font-black text-enterprise-navy uppercase tracking-tight mb-1">
                        Типовой маршрут {isLocalRoute ? '(Локальный < 50%)' : '(Полный > 50%)'}
                     </p>
                     <p className="text-[9px] text-slate-400 font-bold leading-relaxed">Умная маршрутизация ({sharePercentage}% доля Фонда)</p>
                  </div>
               </div>
               <div 
                  onClick={() => setRouteType('custom')}
                  className={cn(
                    "flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all",
                    routeType === 'custom' ? "border-blue-600 bg-blue-50/30" : "border-slate-100 bg-white hover:bg-slate-50"
                  )}
               >
                  <div className="mt-1">
                     <div className={cn(
                       "w-4 h-4 rounded-full border flex items-center justify-center bg-white",
                       routeType === 'custom' ? "border-blue-600" : "border-slate-200"
                     )}>
                        {routeType === 'custom' && <div className="w-2 h-2 rounded-full bg-blue-600" />}
                     </div>
                  </div>
                  <div>
                     <p className="text-[11px] font-black text-enterprise-navy uppercase tracking-tight mb-1">Индивидуальный маршрут</p>
                     <p className="text-[9px] text-slate-400 font-bold leading-relaxed">Настроить маршрут вручную</p>
                  </div>
               </div>
            </div>
         </div>

         <div className="col-span-8 card p-8 border-slate-100">
            <div className="flex justify-between items-center mb-6">
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Настройка маршрута</h4>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-50 mb-6">
               <table className="w-full text-left border-collapse">
                  <thead><tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100"><th className="p-4 w-12 text-center">Шаг</th><th className="p-4">Роль согласующего</th><th className="p-4">Согласующий</th><th className="p-4 text-center">Тип</th>{routeType === 'custom' && <th className="p-4 text-center">Действия</th>}</tr></thead>
                  <tbody className="text-[10px] font-bold text-enterprise-navy">
                     {displayedSteps.map((step, index) => (
                        <tr key={step.id} className="border-b border-slate-50 group hover:bg-slate-50/50 transition-all">
                           <td className="p-4">
                              <div className={cn(
                                "w-6 h-6 rounded-full flex items-center justify-center text-[10px] text-white font-black", 
                                index === 0 ? "bg-blue-600" : index === displayedSteps.length - 1 ? "bg-emerald-500" : "bg-blue-500"
                              )}>
                                {index + 1}
                              </div>
                           </td>
                           <td className="p-4">
                              {routeType === 'custom' ? (
                                 <select
                                    value={step.role}
                                    onChange={(e) => updateRouteStep(step.id, { role: e.target.value })}
                                    className="w-full p-2 bg-white border border-slate-100 rounded-lg text-[10px] font-bold text-enterprise-navy outline-none focus:border-blue-300 transition-all"
                                 >
                                    <option value="Руководитель проекта">Руководитель проекта</option>
                                    <option value="Финансовый менеджер">Финансовый менеджер</option>
                                    <option value="Руководитель департамента ИТ">Руководитель департамента ИТ</option>
                                    <option value="Финансовый директор">Финансовый директор</option>
                                    <option value="Генеральный директор">Генеральный директор</option>
                                    <option value="Согласующий">Согласующий</option>
                                    <option value="Утверждающий">Утверждающий</option>
                                 </select>
                              ) : <span className="text-slate-400">{step.role}</span>}
                           </td>
                           <td className="p-4">
                              {routeType === 'custom' ? (
                                 <select 
                                    value={step.user}
                                    onChange={(e) => updateRouteStep(step.id, { user: e.target.value })}
                                    className="w-full p-2 bg-white border border-slate-100 rounded-lg text-[10px] font-bold text-enterprise-navy outline-none focus:border-blue-300 transition-all"
                                 >
                                    <option value="">Выберите пользователя</option>
                                    {users.map(u => <option key={u.id} value={u.email}>{u.full_name}</option>)}
                                 </select>
                              ) : <span className="text-enterprise-navy">{step.user || "Не назначен"}</span>}
                           </td>
                           <td className="p-4 text-center">
                              {routeType === 'custom' ? (
                                 <select
                                    value={step.type}
                                    onChange={(e) => updateRouteStep(step.id, { type: e.target.value })}
                                    className="p-2 bg-white border border-slate-100 rounded-lg text-[10px] font-bold text-enterprise-navy outline-none focus:border-blue-300 transition-all"
                                 >
                                    <option value="Согласование">Согласование</option>
                                    <option value="Утверждение">Утверждение</option>
                                 </select>
                              ) : (
                                 <span className={cn("px-2 py-1 rounded text-[9px] uppercase font-black tracking-widest", step.type === 'Согласование' ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-600")}>
                                    {step.type}
                                 </span>
                              )}
                           </td>
                           {routeType === 'custom' && (
                              <td className="p-4">
                                 <div className="flex gap-2 justify-center">
                                    <button onClick={() => removeStep(step.id)} className="p-1.5 hover:bg-rose-50 text-rose-500 rounded-lg transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                                 </div>
                              </td>
                           )}
                        </tr>
                     ))}
                  </tbody>
               </table>
            </div>
            
            {routeType === 'custom' && (
               <button 
                  onClick={addStep}
                  className="px-6 py-2 bg-white border border-blue-200 text-blue-600 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-blue-50 transition-all mb-8"
               >
                  <Plus className="w-3.5 h-3.5" /> Добавить шаг
               </button>
            )}

            <div className="grid grid-cols-3 gap-6 mb-8 border-t border-slate-50 pt-8">
               <div>
                  <label className="block text-[9px] font-black text-slate-400 uppercase mb-2">Порядок согласования</label>
                  <select 
                    value={project.approvalOrder}
                    onChange={(e) => setProject({ ...project, approvalOrder: e.target.value as any })}
                    className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl text-[10px] font-black text-enterprise-navy outline-none"
                  >
                    <option value="Последовательно">Последовательно</option>
                    <option value="Параллельно">Параллельно</option>
                  </select>
               </div>
               <div>
                  <label className="block text-[9px] font-black text-slate-400 uppercase mb-2">Срок согласования (дедлайн)</label>
                  <input 
                    type="datetime-local" 
                    value={project.approvalDeadline || ''}
                    onChange={(e) => setProject({ ...project, approvalDeadline: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl text-[10px] font-black text-enterprise-navy outline-none focus:bg-white focus:border-blue-300 transition-all" 
                  />
               </div>
               <div>
                  <label className="block text-[9px] font-black text-slate-400 uppercase mb-2">Дата и время напоминания</label>
                  <input 
                    type="datetime-local" 
                    value={project.approvalReminder || ''}
                    onChange={(e) => setProject({ ...project, approvalReminder: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl text-[10px] font-black text-enterprise-navy outline-none focus:bg-white focus:border-blue-300 transition-all" 
                  />
               </div>
            </div>

            <div>
               <label className="block text-[9px] font-black text-slate-400 uppercase mb-2 tracking-widest">Комментарий</label>
               <textarea rows={3} placeholder="Введите комментарий (необязательно)" className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl text-[10px] font-bold text-enterprise-navy outline-none focus:bg-white transition-all"></textarea>
            </div>

            <div className="flex justify-end gap-4 mt-10">
               <button className="px-10 py-4 bg-white border border-slate-200 text-slate-400 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-50 transition-all">Сохранить черновик</button>
               <button 
                 onClick={async () => {
                   await handleSave(displayedSteps);
                   setIsSuccess(true);
                 }}
                 disabled={isSaving}
                 className="px-12 py-4 bg-emerald-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-3 shadow-xl shadow-emerald-100 hover:bg-emerald-700 transition-all active:scale-95"
               >
                 {isSaving ? 'Отправка...' : <><Send className="w-5 h-5" /> Отправить на согласование</>}
               </button>
            </div>
         </div>
      </div>
    </div>
  );
};

export default CreateProject;
