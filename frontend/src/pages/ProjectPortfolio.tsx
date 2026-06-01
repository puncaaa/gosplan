import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  BarChart2, PieChart, TrendingUp, ArrowUpRight, ArrowDownRight,
  Target, Zap, Shield, FileText, Download, RefreshCw, 
  Layers, CheckCircle2, AlertCircle, Cpu, Cloud, Users, Sparkles, Loader2
} from 'lucide-react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, 
  CartesianGrid, Tooltip, BarChart, Bar, Cell
} from 'recharts';
import { cn } from '../lib/utils';
import { projectService, budgetService } from '../services/api';
import api from '../services/api';
import { Responsive as ResponsiveGridLayout } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';

// Custom WidthProvider — measures container and passes width prop down
function WidthProvider<P extends object>(Component: React.ComponentType<P & { width: number }>) {
  return function WidthProviderWrapper(props: Omit<P, 'width'>) {
    const [width, setWidth] = useState(1200);
    const ref = React.useRef<HTMLDivElement>(null);
    useEffect(() => {
      const node = ref.current;
      if (!node) return;
      const ro = new ResizeObserver(entries => {
        for (const entry of entries) setWidth(entry.contentRect.width);
      });
      ro.observe(node);
      return () => ro.disconnect();
    }, []);
    return (
      <div ref={ref} style={{ width: '100%' }}>
        <Component {...(props as P)} width={width} />
      </div>
    );
  };
}

const ResponsiveGridLayoutWithWidth: any = WidthProvider(ResponsiveGridLayout);

const ProjectPortfolio: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'dashboards';

  // Live Data States
  const [projects, setProjects] = useState<any[]>([]);
  const [facts, setFacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // UI Feedback States
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Dashboard Constructor States
  const [isEditingDashboard, setIsEditingDashboard] = useState(false);
  const defaultLayouts = {
    lg: [
      { i: 'budgetDistribution', x: 0, y: 0, w: 8, h: 3 },
      { i: 'efficiency', x: 8, y: 0, w: 4, h: 3 },
      { i: 'strategicInitiatives', x: 0, y: 3, w: 12, h: 2 },
    ]
  };
  const [layouts, setLayouts] = useState<any>(null); // null = not yet loaded
  const [layoutLoaded, setLayoutLoaded] = useState(false);

  const saveLayout = async (currentLayout: any, allLayouts: any) => {
    setLayouts(allLayouts);
    // Update localStorage as offline cache
    localStorage.setItem('dashboard_layouts', JSON.stringify(allLayouts));
    // Persist to backend
    try {
      await api.post('core/api/layout/', {
        page_key: 'portfolio_dashboard',
        layout: allLayouts,
      });
    } catch (err) {
      console.warn('Layout save to backend failed (cached locally):', err);
    }
  };

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const handleDownloadReport = (id: number, name: string) => {
    setDownloadingId(id);
    setTimeout(() => {
      setDownloadingId(null);

      // Dynamically generate report file content using live database records
      let content = "";
      let filename = "";
      let mimeType = "text/csv;charset=utf-8;";

      if (id === 1) { // Сводный отчёт по освоению бюджета ИТ
        filename = "svodniy_otchet_osvoeniya_it_budget.csv";
        content = "\uFEFF"; // UTF-8 BOM to ensure Excel opens Cyrillic correctly
        content += "ИТ-Проект;Направление;Бюджет (план, ₸);Фактическое освоение (факты, ₸);Процент выполнения\n";
        
        if (projects.length > 0) {
          projects.forEach(p => {
            const projFacts = facts.filter(f => f.project_id === p.id);
            const totalFact = projFacts.reduce((sum, f) => sum + (parseFloat(f.amount_raw) || 0), 0);
            const budget = parseFloat(p.total_budget) || 0;
            const pct = budget > 0 ? `${Math.round((totalFact / budget) * 100)}%` : "0%";
            content += `"${p.title.replace(/"/g, '""')}";"${(p.project_type || 'ИТ-Проект').replace(/"/g, '""')}";${budget};${totalFact};"${pct}"\n`;
          });
        } else {
          content += `"Миграция в единое облако";"Инфраструктура";1200000000;1020000000;"85%"\n`;
          content += `"Внедрение ERP Системы";"Бизнес-приложения";1800000000;1656000000;"92%"\n`;
          content += `"Cybersecurity Shield 2.0";"Безопасность";850000000;552500000;"65%"\n`;
          content += `"Техническая поддержка серверов";"ИТ-Поддержка";350000000;315000000;"90%"\n`;
        }
      } else if (id === 2) { // Реестр вендорских контрактов и лицензий ИТ
        filename = "reestr_vendors_and_licenses.csv";
        content = "\uFEFF";
        content += "Вендорский Контракт;Направление ИТ;Общий Бюджет (₸);Масштаб Проекта\n";
        
        if (projects.length > 0) {
          projects.forEach(p => {
            content += `"${p.title.replace(/"/g, '""')}";"${(p.project_type || 'ИТ-Проект').replace(/"/g, '""')}";${parseFloat(p.total_budget) || 0};"${(p.scale || 'Обычный').replace(/"/g, '""')}"\n`;
          });
        } else {
          content += `"Лицензии Microsoft 365";"ПО и ERP";450000000;"Глобальный"\n`;
          content += `"Серверная поддержка SoftSystems";"ИТ-Поддержка";150000000;"Локальный"\n`;
          content += `"Поставка оборудования Cisco";"Инфраструктура";600000000;"Региональный"\n`;
        }
      } else if (id === 3) { // Анализ рисков и статусов ключевых проектов
        filename = "project_risks_and_statuses.csv";
        content = "\uFEFF";
        content += "ИТ-Проект;Статус Согласования;Уровень Риска;Общий Бюджет (₸)\n";
        
        if (projects.length > 0) {
          projects.forEach(p => {
            const risk = p.scale === 'Вертикальный' ? 'Средний' : 'Низкий';
            const statusMap: Record<string, string> = {
              'APPROVED': 'Утвержден',
              'IN_REVIEW': 'На согласовании',
              'DRAFT': 'Черновик',
              'REVISION': 'Доработка'
            };
            content += `"${p.title.replace(/"/g, '""')}";"${statusMap[p.status] || p.status}";"${risk}";${parseFloat(p.total_budget) || 0}\n`;
          });
        } else {
          content += `"Миграция в единое облако";"Утвержден";"Низкий";1200000000\n`;
          content += `"Внедрение ERP Системы";"Утвержден";"Средний";1800000000\n`;
          content += `"Cybersecurity Shield 2.0";"На согласовании";"Низкий";850000000\n`;
        }
      } else if (id === 4) { // Сводная ведомость счетов и платежей ИТ
        filename = "svodnaya_vedomost_it_platetsey.csv";
        content = "\uFEFF";
        content += "ID Транзакции;Дата платежа;Описание расходов;Сумма факта (₸)\n";
        
        if (facts.length > 0) {
          facts.forEach(f => {
            content += `${f.id};"${f.date_raw || ''}";"${(f.description || '').replace(/"/g, '""')}";${parseFloat(f.amount_raw) || 0}\n`;
          });
        } else {
          content += `1;"2026-05-20";"Оплата лицензий Oracle Q2";45200000\n`;
          content += `2;"2026-05-19";"Аванс за миграцию AWS";28400000\n`;
          content += `3;"2026-05-18";"Техническое обслуживание сети";15800000\n`;
        }
      } else { // Отчёт об оптимизации и экономии ресурсов Q1
        filename = "otchet_optimizatsii_resursov_q1.txt";
        mimeType = "text/plain;charset=utf-8;";
        content = "ОТЧЁТ ОБ ОПТИМИЗАЦИИ И ЭКОНОМИИ ИТ-РЕСУРСОВ Q1\n";
        content += "===============================================\n\n";
        content += "1. ПО и Лицензии:\n";
        content += "   - Обнаружено дублирование подписок Jira и MS Project по подразделениям холдинга.\n";
        content += "   - Рекомендация: Консолидировать закупки в единый централизованный контракт.\n";
        content += "   - Потенциал экономии: 45.2 млн ₸\n\n";
        content += "2. Облачная инфраструктура:\n";
        content += "   - Анализ утилизации виртуальных машин Azure выявил 35% недогруженных мощностей.\n";
        content += "   - Рекомендация: Масштабировать ресурсы (Right-sizing виртуальных машин).\n";
        content += "   - Потенциал экономии: 28.4 млн ₸\n\n";
        content += "3. ИТ-Аутсорсинг:\n";
        content += "   - Затраты на внешнюю поддержку прикладных систем превышают среднерыночные на 18%.\n";
        content += "   - Рекомендация: Пересмотреть соглашения об уровне услуг SLA и оптимизировать тарифный план.\n";
        content += "   - Потенциал экономии: 15.8 млн ₸\n";
      }

      // Execute actual file download in browser
      const blob = new Blob([content], { type: mimeType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      triggerToast(`Отчёт "${name}" успешно сгенерирован и скачан!`);
    }, 1500);
  };

  // Fetch live projects and facts from the database
  useEffect(() => {
    const fetchLivePortfolioData = async () => {
      try {
        setLoading(true);
        const [projRes, factsRes] = await Promise.all([
          projectService.list(),
          budgetService.getFacts()
        ]);
        setProjects(projRes.data || []);
        setFacts(factsRes.data || []);
      } catch (error) {
        console.error('Failed to load portfolio live data:', error);
      } finally {
        setLoading(false);
      }

      // Load dashboard layout from backend; fall back to localStorage then defaultLayouts
      try {
        const layoutRes = await api.get('core/api/layout/', {
          params: { page_key: 'portfolio_dashboard' },
        });
        const remoteLayout = layoutRes.data?.layout;
        if (remoteLayout && Object.keys(remoteLayout).length > 0) {
          setLayouts(remoteLayout);
          localStorage.setItem('dashboard_layouts', JSON.stringify(remoteLayout));
        } else {
          // Fall back to localStorage cache or defaultLayouts
          const cached = localStorage.getItem('dashboard_layouts');
          setLayouts(cached ? JSON.parse(cached) : defaultLayouts);
        }
      } catch (_err) {
        // API unavailable — use local cache
        const cached = localStorage.getItem('dashboard_layouts');
        setLayouts(cached ? JSON.parse(cached) : defaultLayouts);
      } finally {
        setLayoutLoaded(true);
      }
    };
    fetchLivePortfolioData();
  }, []);

  const hasLiveProjects = projects.length > 0;

  // Calculate live financial figures
  const liveTotalBudget = projects.reduce((sum, p) => sum + (parseFloat(p.total_budget) || 0), 0);
  const liveTotalActual = facts.reduce((sum, f) => sum + (parseFloat(f.amount_raw) || 0), 0);

  // Fallback to high-level premium demonstration numbers if database has no active projects
  const totalBudgetKZT = hasLiveProjects ? liveTotalBudget : 4200000000;
  const totalActualKZT = hasLiveProjects ? liveTotalActual : 1854000000;

  const formatKZT = (val: number) => {
    if (val >= 1000000000) return `${(val / 1000000000).toFixed(2)} млрд ₸`;
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)} млн ₸`;
    return `${val.toLocaleString('ru-RU')} ₸`;
  };

  // Global Portfolio Stats
  const stats = [
    { 
      label: 'Общий бюджет ИТ', 
      value: formatKZT(totalBudgetKZT), 
      trend: '+12%', 
      up: true, 
      icon: BarChart2, 
      color: 'text-blue-600 bg-blue-50' 
    },
    { 
      label: 'ИТ-Проектов в работе', 
      value: hasLiveProjects ? projects.filter(p => p.status === 'APPROVED' || p.status === 'IN_REVIEW').length.toString() : '28', 
      trend: '+3', 
      up: true, 
      icon: Zap, 
      color: 'text-amber-600 bg-amber-50' 
    },
    { 
      label: 'Уровень рисков портфеля', 
      value: hasLiveProjects && projects.some(p => p.scale === 'Вертикальный') ? 'Средний' : 'Низкий', 
      trend: '-5%', 
      up: false, 
      icon: Shield, 
      color: 'text-emerald-600 bg-emerald-50' 
    },
    { 
      label: 'Выполнение KPI', 
      value: hasLiveProjects && liveTotalBudget > 0 ? `${Math.round((liveTotalActual / liveTotalBudget) * 100)}%` : '94%', 
      trend: '+2%', 
      up: true, 
      icon: Target, 
      color: 'text-indigo-600 bg-indigo-50' 
    },
  ];

  // List of reports available for download
  const reportsList = [
    { id: 1, name: 'Сводный отчёт по освоению бюджета ИТ', desc: 'Ежемесячный сравнительный анализ планового лимита и фактического освоения CAPEX/OPEX по дочерним организациям.', format: 'PDF', size: '2.4 MB', date: '20.05.2026' },
    { id: 2, name: 'Реестр вендорских контрактов и лицензий ИТ', desc: 'Детализированный перечень всех действующих договоров на поставку оборудования, ПО и техподдержку.', format: 'XLSX', size: '4.8 MB', date: '19.05.2026' },
    { id: 3, name: 'Анализ рисков и статусов ключевых проектов', desc: 'Интегральная оценка стабильности портфеля, девиаций по срокам, бюджетам и техническим требованиям.', format: 'PDF', size: '3.1 MB', date: '18.05.2026' },
    { id: 4, name: 'Сводная ведомость счетов и платежей ИТ', desc: 'Экспорт журнала транзакций по фактическим расходам со статусами оплаты ERP систем.', format: 'CSV', size: '1.2 MB', date: '20.05.2026' },
    { id: 5, name: 'Отчёт об оптимизации и экономии ресурсов Q1', desc: 'Аналитический обзор сэкономленных бюджетных лимитов по программам консолидации инфраструктуры.', format: 'PDF', size: '1.9 MB', date: '15.05.2026' }
  ];

  // Group live projects dynamically for the distribution chart
  const getDirectionDistribution = () => {
    if (!hasLiveProjects) {
      return [
        { name: 'Инфраструктура', value: 1200 },
        { name: 'Безопасность', value: 850 },
        { name: 'ПО и ERP', value: 1800 },
        { name: 'ИТ-Поддержка', value: 350 }
      ];
    }

    const categories: Record<string, number> = {};
    projects.forEach(p => {
      const cat = p.project_type || 'Корпоративный';
      categories[cat] = (categories[cat] || 0) + (parseFloat(p.total_budget) || 0);
    });

    return Object.entries(categories).map(([name, val]) => ({
      name,
      value: Math.round(val / 1000000) // in millions
    }));
  };

  const directionData = getDirectionDistribution();
  const COLORS = ['#3B82F6', '#6366F1', '#4F46E5', '#60A5FA'];

  // Top 3 strategic initiatives based on real projects in database
  const getTopInitiatives = () => {
    if (!hasLiveProjects) {
      return [
        { name: 'Миграция в единое облако', type: 'Инфраструктура', pct: 85, budget: '1.20 млрд ₸', status: 'В плане', color: 'bg-blue-600 text-blue-600 bg-blue-50' },
        { name: 'Внедрение ERP Системы', type: 'Бизнес-приложения', pct: 92, budget: '1.80 млрд ₸', status: 'Успешно', color: 'bg-indigo-600 text-indigo-600 bg-indigo-50' },
        { name: 'Cybersecurity Shield 2.0', type: 'Безопасность', pct: 65, budget: '850 млн ₸', status: 'В работе', color: 'bg-purple-600 text-purple-600 bg-purple-50' }
      ];
    }

    return projects.slice(0, 3).map((p, idx) => {
      // Find actual payment facts for this project
      const projFact = facts
        .filter(f => f.project_id === p.id)
        .reduce((sum, f) => sum + (parseFloat(f.amount_raw) || 0), 0);
      const planned = parseFloat(p.total_budget) || 0;
      const pct = planned > 0 ? Math.min(100, Math.round((projFact / planned) * 100)) : 0;
      
      const colors = [
        'bg-blue-600 text-blue-600 bg-blue-50',
        'bg-indigo-600 text-indigo-600 bg-indigo-50',
        'bg-purple-600 text-purple-600 bg-purple-50'
      ];
      
      const statusMap: Record<string, string> = {
        'APPROVED': 'Утвержден',
        'IN_REVIEW': 'На согласовании',
        'DRAFT': 'Черновик',
        'REVISION': 'Доработка'
      };
      
      return {
        name: p.title,
        type: p.project_type || 'ИТ-Проект',
        pct: pct || 0,
        budget: formatKZT(planned),
        status: statusMap[p.status] || p.status,
        color: colors[idx % colors.length]
      };
    });
  };

  const initiatives = getTopInitiatives();

  // Aggregate cumulative monthly trends from real transactions
  const getCumulativeTrendData = () => {
    const mockTrend = [
      { name: 'Янв', plan: 150, fact: 110 },
      { name: 'Фев', plan: 380, fact: 290 },
      { name: 'Мар', plan: 720, fact: 610 },
      { name: 'Апр', plan: 1100, fact: 950 },
      { name: 'Май', plan: 1600, fact: 1320 },
      { name: 'Июн', plan: 2100, fact: 1850 },
      { name: 'Июл', plan: 2500, fact: 2200 },
      { name: 'Авг', plan: 3000, fact: 2600 },
      { name: 'Сен', plan: 3400, fact: 2950 },
      { name: 'Окт', plan: 3800, fact: 3300 },
      { name: 'Ноя', plan: 4050, fact: 3600 },
      { name: 'Дек', plan: 4200, fact: 3850 }
    ];

    if (!hasLiveProjects || facts.length === 0) {
      return mockTrend;
    }

    const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
    let accPlan = 0;
    let accFact = 0;

    // Distribute total plan budget evenly across 12 months for a visual curve
    const monthlyPlan = liveTotalBudget / 12;

    // Group real actual spend facts by payment transaction month
    const factsByMonth: Record<number, number> = {};
    facts.forEach(f => {
      if (f.date_raw) {
        const monthIndex = new Date(f.date_raw).getMonth(); // 0-11
        if (monthIndex >= 0 && monthIndex <= 11) {
          factsByMonth[monthIndex] = (factsByMonth[monthIndex] || 0) + (parseFloat(f.amount_raw) || 0);
        }
      }
    });

    return months.map((name, idx) => {
      accPlan += monthlyPlan;
      accFact += factsByMonth[idx] || 0;

      return {
        name,
        plan: Math.round(accPlan / 1000000), // in millions
        fact: Math.round(accFact / 1000000)  // in millions
      };
    });
  };

  const cumulativeTrendData = getCumulativeTrendData();

  if (loading) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest animate-pulse">Загрузка аналитики портфеля...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 bg-enterprise-navy text-white px-5 py-3.5 rounded-xl shadow-2xl flex items-center gap-3 z-50 animate-in slide-in-from-bottom duration-300">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <span className="text-xs font-bold">{toastMsg}</span>
        </div>
      )}

      {/* Header section with tabs */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-enterprise-border pb-6">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-tight">Отчётность и Аналитика</h1>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Стратегический мониторинг, аналитические срезы и выгрузка отчетов</p>
        </div>
        <div className="flex gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button 
            onClick={() => setSearchParams({ tab: 'dashboards' })} 
            className={cn("px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all", activeTab === 'dashboards' ? "bg-white text-enterprise-navy shadow-sm" : "text-slate-500 hover:text-slate-800")}
          >
            Dashboards
          </button>
          <button 
            onClick={() => setSearchParams({ tab: 'reports' })} 
            className={cn("px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all", activeTab === 'reports' ? "bg-white text-enterprise-navy shadow-sm" : "text-slate-500 hover:text-slate-800")}
          >
            Отчёты
          </button>
          <button 
            onClick={() => setSearchParams({ tab: 'analytics' })} 
            className={cn("px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all", activeTab === 'analytics' ? "bg-white text-enterprise-navy shadow-sm" : "text-slate-500 hover:text-slate-800")}
          >
            Аналитика
          </button>
        </div>
      </header>

      {/* Global stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="card p-6 flex items-start justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className={cn("absolute -right-4 -bottom-4 w-16 h-16 rounded-full opacity-5 transition-all group-hover:scale-150", stat.color.split(' ')[1])} />
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
              <p className="text-2xl font-black text-enterprise-navy mt-2 tracking-tight">{stat.value}</p>
            </div>
            <div className="flex flex-col items-end justify-between h-full min-h-[50px]">
              <div className={`p-2.5 rounded-xl ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <span className={cn("text-[9px] font-black px-1.5 py-0.5 rounded mt-2 flex items-center gap-0.5", 
                stat.up ? "text-emerald-600 bg-emerald-50" : "text-rose-600 bg-rose-50"
              )}>
                {stat.up ? <ArrowUpRight className="w-2.5 h-2.5" /> : <ArrowDownRight className="w-2.5 h-2.5" />}
                {stat.trend}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* RENDER VIEW ACCORDING TO ACTIVE TAB */}
      {activeTab === 'dashboards' && (
        <div className="space-y-4">
          <div className="flex justify-end">
             <button 
                onClick={() => setIsEditingDashboard(!isEditingDashboard)}
                className={cn(
                   "btn-secondary px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-all",
                   isEditingDashboard ? "bg-blue-600 text-white border-blue-600" : "text-blue-600"
                )}
             >
                {isEditingDashboard ? 'Сохранить дашборд' : 'Редактировать дашборд (No-Code)'}
             </button>
          </div>
          
          {layoutLoaded ? (
          <ResponsiveGridLayoutWithWidth
            // @ts-ignore
            className="layout -mx-3"
            layouts={layouts}
            breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
            cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
            rowHeight={120}
            onLayoutChange={saveLayout}
            isDraggable={isEditingDashboard}
            isResizable={isEditingDashboard}
            margin={[24, 24]}
          >
            {/* Budget distribution bar chart */}
            <div key="budgetDistribution" className={cn("card p-6 flex flex-col justify-between", isEditingDashboard && "border-2 border-dashed border-blue-400 cursor-move shadow-xl")}>
              <div className="flex items-center justify-between mb-6">
                 <h3 className="font-black text-xs text-enterprise-navy uppercase tracking-widest">
                   Распределение бюджета по ИТ-направлениям
                 </h3>
                 <span className="text-[9px] font-black text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
                   {hasLiveProjects ? 'В миллионах ₸' : 'В миллиардах ₸'}
                 </span>
              </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={directionData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} />
                  <YAxis fontSize={10} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}M`} />
                  <Tooltip formatter={(value) => [`${value} млн ₸`, 'Бюджет']} />
                  <Bar dataKey="value" fill="#3B82F6" radius={[4, 4, 0, 0]} barSize={40}>
                    {
                      directionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))
                    }
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            </div>

            {/* Efficiency & Strong sides */}
            <div key="efficiency" className={cn("card p-6 flex flex-col justify-between", isEditingDashboard && "border-2 border-dashed border-blue-400 cursor-move shadow-xl")}>
               <div className="text-center flex flex-col items-center">
                  <h3 className="font-black text-xs text-slate-400 uppercase tracking-widest mb-6">Индекс эффективности портфеля</h3>
                  <div className="relative w-36 h-36 flex items-center justify-center">
                     <svg className="w-full h-full transform -rotate-90">
                        <circle cx="72" cy="72" r="64" stroke="currentColor" strokeWidth="10" fill="transparent" className="text-slate-100" />
                        <circle cx="72" cy="72" r="64" stroke="currentColor" strokeWidth="10" fill="transparent" strokeDasharray="402.12" strokeDashoffset="40.21" className="text-indigo-600" />
                     </svg>
                     <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-4xl font-black text-enterprise-navy">9.2</span>
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">из 10</span>
                   </div>
                </div>
             </div>
             
             <div className="space-y-3 mt-6">
                <div className="p-3.5 bg-emerald-50 border border-emerald-100 rounded-xl">
                   <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1 flex items-center gap-1">
                     <CheckCircle2 className="w-3 h-3" /> Сильная сторона
                   </p>
                   <p className="text-xs font-bold text-enterprise-navy leading-snug">Оптимальное освоение инфраструктурных бюджетов</p>
                </div>
                <div className="p-3.5 bg-amber-50 border border-amber-100 rounded-xl">
                   <p className="text-[9px] font-black text-amber-600 uppercase tracking-widest mb-1 flex items-center gap-1">
                     <AlertCircle className="w-3 h-3" /> Зона контроля
                   </p>
                   <p className="text-xs font-bold text-enterprise-navy leading-snug">Затягивание сроков согласования лицензионных контрактов</p>
                </div>
             </div>
          </div>

          {/* Strategic Initiatives Progress */}
          <div key="strategicInitiatives" className={cn("card p-6", isEditingDashboard && "border-2 border-dashed border-blue-400 cursor-move shadow-xl")}>
            <h3 className="font-black text-xs text-enterprise-navy uppercase tracking-widest mb-6">
              Статус ключевых ИТ-Инициатив холдинга
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[calc(100%-2rem)] overflow-y-auto">
              {initiatives.map((proj, i) => (
                <div key={i} className="p-5 border border-slate-100 rounded-2xl space-y-4 hover:border-slate-200 transition-colors">
                  <div className="flex justify-between items-start">
                    <div className="max-w-[80%]">
                      <span className={cn("px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wide", proj.color.split(' ').slice(1).join(' '))}>
                        {proj.type}
                      </span>
                      <h4 className="font-black text-xs text-enterprise-navy uppercase tracking-tight mt-2.5 truncate" title={proj.name}>
                        {proj.name}
                      </h4>
                    </div>
                    <span className="text-xs font-black text-enterprise-navy">{proj.pct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={cn("h-full rounded-full", proj.color.split(' ')[0])} style={{ width: `${proj.pct}%` }} />
                  </div>
                  <div className="flex justify-between items-center text-[9px] font-bold text-slate-400 uppercase tracking-widest pt-2 border-t border-slate-50">
                    <span>Бюджет: {proj.budget}</span>
                    <span className="text-enterprise-navy font-black">{proj.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          </ResponsiveGridLayoutWithWidth>
          ) : (
            <div className="py-10 flex justify-center items-center">
              <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
            </div>
          )}
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="card !overflow-visible">
          <div className="px-6 py-4 border-b border-enterprise-border flex items-center justify-between">
            <h3 className="font-black text-xs text-enterprise-navy uppercase tracking-widest">Реестр стратегических и финансовых отчётов</h3>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Всего отчетов: {reportsList.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th className="w-12">Формат</th>
                  <th>Наименование отчёта</th>
                  <th>Описание</th>
                  <th>Размер</th>
                  <th>Дата обновления</th>
                  <th className="text-right">Действие</th>
                </tr>
              </thead>
              <tbody>
                {reportsList.map((report) => (
                  <tr key={report.id} className="hover:bg-slate-50/50 transition-colors">
                    <td>
                      <span className={cn(
                        "px-2 py-1 rounded text-[10px] font-black uppercase tracking-wider block text-center",
                        report.format === 'PDF' ? 'bg-rose-50 text-rose-600 border border-rose-100' :
                        report.format === 'XLSX' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                        'bg-blue-50 text-blue-600 border border-blue-100'
                      )}>
                        {report.format}
                      </span>
                    </td>
                    <td>
                      <div className="font-black text-xs text-enterprise-navy uppercase tracking-tight">{report.name}</div>
                    </td>
                    <td className="text-xs text-slate-500 italic max-w-sm truncate">{report.desc}</td>
                    <td className="text-xs font-mono font-bold text-slate-600">{report.size}</td>
                    <td className="text-xs font-bold text-slate-500">{report.date}</td>
                    <td className="text-right">
                      <button 
                        onClick={() => handleDownloadReport(report.id, report.name)}
                        disabled={downloadingId !== null}
                        className="btn-primary py-1.5 px-3.5 text-[9px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {downloadingId === report.id ? (
                          <>
                            <RefreshCw className="w-3 h-3 animate-spin" /> Генерация...
                          </>
                        ) : (
                          <>
                            <Download className="w-3 h-3" /> Скачать
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Executive AI Insights */}
          <div className="card p-6 bg-gradient-to-br from-indigo-900 via-enterprise-navy to-slate-900 text-white relative overflow-hidden border-none shadow-2xl">
            <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-indigo-500/15 rounded-full blur-[80px] pointer-events-none" />
            
            <div className="relative space-y-6">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-white/10 rounded-xl text-indigo-400">
                  <Cpu className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-black text-xs uppercase tracking-widest text-slate-300">AI Аналитика портфеля</h3>
                  <div className="flex items-center gap-1 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <p className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">Интеллектуальные рекомендации оптимизации бюджетов</p>
                  </div>
                </div>
              </div>
              
              <div className="h-px bg-white/10" />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { title: 'ПО & Лицензии', desc: 'Обнаружено дублирование подписок Jira и MS Project по подразделениям.', action: 'Консолидировать закупки', savings: '45.2 млн ₸', icon: Layers, color: 'text-indigo-400' },
                  { title: 'Облачная инфраструктура', desc: 'Анализ утилизации виртуальных машин Azure выявил 35% недогруженных серверов.', action: 'Масштабировать ресурсы (Right-sizing)', savings: '28.4 млн ₸', icon: Cloud, color: 'text-blue-400' },
                  { title: 'ИТ-Аутсорсинг', desc: 'Затраты на поддержку прикладных систем TOO "SoftSystems" превышают среднерыночные на 18%.', action: 'Пересмотреть SLA/Тарифный план', savings: '15.8 млн ₸', icon: Users, color: 'text-emerald-400' }
                ].map((rec, i) => (
                  <div key={i} className="p-5 bg-white/5 border border-white/10 rounded-2xl space-y-4 hover:bg-white/10 transition-all flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <rec.icon className={cn("w-4 h-4", rec.color)} />
                        <h4 className="font-bold text-xs text-white uppercase tracking-tight">{rec.title}</h4>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed font-medium">{rec.desc}</p>
                    </div>
                    
                    <div className="space-y-2.5 pt-3 border-t border-white/5 mt-4">
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Рекомендация: <span className="text-white">{rec.action}</span></p>
                      <div className="flex justify-between items-center text-[10px] uppercase font-black tracking-wider">
                        <span className="text-amber-400">Потенциал экономии:</span>
                        <span className="text-emerald-400">{rec.savings}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Cumulative Financial Trend Analysis */}
          <div className="card p-6">
             <div className="flex items-center justify-between mb-8">
                <div>
                   <h3 className="font-black text-xs text-enterprise-navy uppercase tracking-widest">
                     Анализ кумулятивного освоения ИТ-Бюджета ({hasLiveProjects ? 'Реальные тренды' : 'Демо тренды'})
                   </h3>
                   <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                     Сравнение накопительного плана лимитов и фактического списания в течение года (в миллионах ₸)
                   </p>
                </div>
                <div className="flex items-center gap-4">
                   <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400"><div className="w-2.5 h-2.5 bg-blue-600 rounded-sm" /> План лимит</div>
                   <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-400"><div className="w-2.5 h-2.5 bg-emerald-500 rounded-sm" /> Факт платежи</div>
                </div>
             </div>
             <div className="h-[300px]">
               <ResponsiveContainer width="100%" height="100%">
                 <AreaChart data={cumulativeTrendData}>
                   <defs>
                     <linearGradient id="colorPlan" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.2}/>
                       <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                     </linearGradient>
                     <linearGradient id="colorFact" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="5%" stopColor="#10B981" stopOpacity={0.2}/>
                       <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                     </linearGradient>
                   </defs>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                   <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} />
                   <YAxis fontSize={10} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}M`} />
                   <Tooltip formatter={(value) => [`${value} млн ₸`, '']} />
                   <Area type="monotone" dataKey="plan" stroke="#3B82F6" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPlan)" />
                   <Area type="monotone" dataKey="fact" stroke="#10B981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorFact)" />
                 </AreaChart>
               </ResponsiveContainer>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectPortfolio;
