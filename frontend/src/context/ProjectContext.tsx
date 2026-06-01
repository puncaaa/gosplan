import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface ProjectData {
  company: string;
  initiation_year: number;
  unique_code: string;
  title: string;
  description: string;
  goal: string;
  project_type: string;
  scale: string;
  priority: string;
  duration_class: string;
  initiator: string;
  responsible: string;
  sponsor: string;
  start_date: string;
  end_date: string;
  execution_type: string;
  financing: string;
  currency: string;
  related_programs: string;
  vendor: string;
  initiation_year?: string;
  project_type?: string;
  scale?: string;
  priority?: string;
  distribution_mode?: 'monthly' | 'specific_dates';
  approvalOrder?: 'Последовательно' | 'Параллельно';
  approvalDeadline?: string;
  approvalReminder?: string;
}

export interface BudgetItem {
  id: string;
  category1: string;
  category2: string;
  tru_code?: string;
  unit: string;
  quantity: number;
  price: number;
  amount: number;
  comment: string;
  periods?: number[];
  specificDates?: { id: string; date: string; amount: number }[];
}

export interface RiskItem {
  id: string;
  description: string;
  category: string;
  cause: string;
  probability: string;
  impact: string;
  level: string;
  action: string;
  responsible: string;
  status: string;
}

export interface OfferItem {
  id: string;
  vendor: string;
  number: string;
  date: string;
  currency: string;
  amount: number;
  budgetItems: string;
  validUntil?: string;
  comment?: string;
  files?: string[];
}

export interface PaymentCondition {
  id: string;
  object: string;
  type: string;
  percent: number;
  amount: number;
  term: string;
}

export interface RouteStep {
  id: number;
  role: string;
  user: string;
  type: string;
}

export interface KPIItem {
  id: string;
  title: string;
  target_value: string;
  current_value: string;
  unit: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  document_type: string;
  file_size: number;
  uploaded_at: string;
}

interface ProjectContextType {
  project: ProjectData;
  setProject: (data: Partial<ProjectData>) => void;
  budgetItems: BudgetItem[];
  setBudgetItems: (items: BudgetItem[]) => void;
  risks: RiskItem[];
  setRisks: (risks: RiskItem[]) => void;
  offers: OfferItem[];
  setOffers: (offers: OfferItem[]) => void;
  paymentConditions: PaymentCondition[];
  setPaymentConditions: (conditions: PaymentCondition[]) => void;
  routeSteps: RouteStep[];
  setRouteSteps: (steps: RouteStep[]) => void;
  kpis: KPIItem[];
  setKpis: (kpis: KPIItem[]) => void;
  documents: DocumentItem[];
  setDocuments: (docs: DocumentItem[]) => void;
  currentStep: number;
  setCurrentStep: (step: number) => void;
  handleSave: (steps?: RouteStep[]) => Promise<any>;
  isSaving: boolean;
  loadProject: (id: string) => Promise<void>;
  resetProject: () => void;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const [project, setProjectState] = useState<ProjectData>({
    company: 'ПК Энерго',
    initiation_year: 2026,
    unique_code: 'PKE-2026-' + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
    title: '',
    description: '',
    goal: '',
    project_type: 'Корпоративный',
    scale: 'Вертикальный',
    priority: 'Высокий',
    duration_class: 'Среднесрочный (1-3 года)',
    initiator: '',
    responsible: '',
    sponsor: '',
    start_date: '',
    end_date: '',
    execution_type: 'Внутренний',
    financing: 'Собственные средства',
    currency: 'RUB',
    related_programs: '',
    vendor: '',
    distribution_mode: 'monthly',
  });

  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([]);
  const [risks, setRisks] = useState<RiskItem[]>([]);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [paymentConditions, setPaymentConditions] = useState<PaymentCondition[]>([]);
  const [kpis, setKpis] = useState<KPIItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [routeSteps, setRouteSteps] = useState<RouteStep[]>([
    { id: 1, role: 'Руководитель проекта', user: 'Петров П.П.', type: 'Согласование' },
    { id: 2, role: 'Финансовый менеджер', user: '', type: 'Согласование' },
    { id: 3, role: 'Руководитель департамента ИТ', user: '', type: 'Согласование' },
    { id: 4, role: 'Финансовый директор', user: '', type: 'Согласование' },
    { id: 5, role: 'Генеральный директор', user: '', type: 'Утверждение' },
  ]);

  const resetProject = () => {
    setProjectState({
      company: 'ПК Энерго',
      initiation_year: 2026,
      unique_code: 'PKE-2026-' + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
      title: '',
      description: '',
      goal: '',
      project_type: 'Корпоративный',
      scale: 'Вертикальный',
      priority: 'Высокий',
      duration_class: 'Среднесрочный (1-3 года)',
      initiator: '',
      responsible: '',
      sponsor: '',
      start_date: '',
      end_date: '',
      execution_type: 'Внутренний',
      financing: 'Собственные средства',
      currency: 'RUB',
      related_programs: '',
      vendor: '',
      distribution_mode: 'monthly',
    });
    setBudgetItems([]);
    setRisks([]);
    setOffers([]);
    setPaymentConditions([]);
    setKpis([]);
    setDocuments([]);
    setRouteSteps([
      { id: 1, role: 'Руководитель проекта', user: 'Петров П.П.', type: 'Согласование' },
      { id: 2, role: 'Финансовый менеджер', user: '', type: 'Согласование' },
      { id: 3, role: 'Руководитель департамента ИТ', user: '', type: 'Согласование' },
      { id: 4, role: 'Финансовый директор', user: '', type: 'Согласование' },
      { id: 5, role: 'Генеральный директор', user: '', type: 'Утверждение' },
    ]);
    setCurrentStep(1);
  };

  const loadProject = async (id: string) => {
    const { projectService } = await import('../services/api');
    const res = await projectService.get(id);
    const p = res.data;
    
    setProjectState({
      company: p.company_name || 'ПК Энерго',
      initiation_year: p.initiation_year || 2026,
      unique_code: p.unique_code,
      title: p.title || '',
      description: p.description || '',
      goal: p.expected_results || '',
      project_type: p.project_type || 'Корпоративный',
      scale: p.scale || 'Вертикальный',
      priority: p.priority || 'MEDIUM',
      duration_class: p.duration_class || 'Среднесрочный (1-3 года)',
      initiator: p.initiator || '',
      responsible: p.responsible || '',
      sponsor: p.sponsor || '',
      start_date: p.start_date || '',
      end_date: p.end_date || '',
      execution_type: p.execution_type || 'Внутренний',
      financing: p.financing || 'Собственные средства',
      currency: p.currency || 'RUB',
      related_programs: p.related_programs || '',
      vendor: p.vendor || '',
      distribution_mode: p.distribution_mode || 'monthly',
      approvalOrder: p.approvalOrder || 'Последовательно',
      approvalDeadline: p.approvalDeadline || '',
      approvalReminder: p.approvalReminder || '',
    });

    setBudgetItems((p.budget_items || []).map((b: any) => ({
      id: b.id.toString(),
      category1: b.category,
      category2: b.tru_code,
      unit: 'шт',
      quantity: 1,
      price: b.total_amount,
      amount: b.total_amount,
      comment: ''
    })));

    setRisks((p.project_risks || []).map((r: any) => ({
      id: r.id.toString(),
      description: r.title,
      category: 'Технический',
      cause: 'Внешние факторы',
      probability: r.probability === 'High' ? 'Высокая' : r.probability === 'Medium' ? 'Средняя' : 'Низкая',
      impact: r.impact === 'High' ? 'Высокое' : r.impact === 'Medium' ? 'Среднее' : 'Низкое',
      level: 'Умеренный',
      action: 'Мониторинг',
      responsible: 'Руководитель проекта',
      status: 'Активен'
    })));

    setOffers((p.offers || []).map((o: any) => ({
      id: o.id.toString(),
      vendor: o.vendor_name,
      number: o.number,
      date: o.date,
      currency: o.currency,
      amount: o.amount,
      budgetItems: ''
    })));

    setPaymentConditions((p.payment_conditions || []).map((pay: any) => ({
      id: pay.id.toString(),
      object: pay.object_name,
      type: pay.payment_type,
      percent: pay.percent,
      amount: pay.amount,
      term: pay.term
    })));

    if (p.route_steps && p.route_steps.length > 0) {
      setRouteSteps(p.route_steps.map((s: any) => ({
        id: s.id,
        role: s.name,
        user: s.user,
        type: s.status === 'APPROVED' ? 'Утверждение' : 'Согласование'
      })));
    }
  };

  const setProject = (data: Partial<ProjectData>) => {
    setProjectState(prev => ({ ...prev, ...data }));
  };

  const handleSave = async (customRouteSteps?: RouteStep[]) => {
    setIsSaving(true);
    try {
      const payload = {
        project,
        budgetItems,
        risks,
        offers,
        paymentConditions,
        kpis,
        documents,
        routeSteps: customRouteSteps || routeSteps
      };
      const { projectService } = await import('../services/api');
      const response = await projectService.createFull(payload);
      console.log('Project created successfully:', response.data);
      return response.data;
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message;
      console.error('Save failed:', errorMessage);
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ProjectContext.Provider value={{ 
      project, 
      setProject, 
      budgetItems, 
      setBudgetItems, 
      risks, 
      setRisks,
      offers,
      setOffers,
      paymentConditions,
      setPaymentConditions,
      routeSteps,
      setRouteSteps,
      kpis,
      setKpis,
      documents,
      setDocuments,
      currentStep,
      setCurrentStep,
      handleSave,
      isSaving,
      loadProject,
      resetProject
    }}>
      {children}
    </ProjectContext.Provider>
  );
};

export const useProject = () => {
  const context = useContext(ProjectContext);
  if (!context) throw new Error('useProject must be used within a ProjectProvider');
  return context;
};
