import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { ProjectProvider } from './context/ProjectContext';
import Dashboard from './pages/Dashboard';
import ProjectRegistry from './pages/ProjectRegistry';
import CreateProject from './pages/CreateProject';
import ProjectPortfolio from './pages/ProjectPortfolio';
import ProjectDetail from './pages/ProjectDetail';
import BudgetExecution from './pages/BudgetExecution';
import MyTasks from './pages/MyTasks';
import MyApprovals from './pages/MyApprovals';
import NotificationsPage from './pages/NotificationsPage';
import CalendarPage from './pages/CalendarPage';
import FavoritesPage from './pages/FavoritesPage';
import CompaniesPage from './pages/CompaniesPage';
import VendorsPage from './pages/VendorsPage';
import BudgetCategoriesPage from './pages/BudgetCategoriesPage';
import TruPage from './pages/TruPage';
import AdminUsersPage from './pages/AdminUsersPage';
import LoginPage from './pages/LoginPage';
import { useAuth } from './context/AuthContext';
import { useWebSocket } from './hooks/useWebSocket';
import { Settings } from 'lucide-react';
import { checkPermission } from './lib/permissions';
import ConsolidationPage from './pages/ConsolidationPage';

// ... (WorkInProgress component remains unchanged above)
const WorkInProgress: React.FC<{ title: string }> = ({ title }) => (
  <div className="h-full flex flex-col items-center justify-center p-12 text-center animate-in fade-in zoom-in duration-700 bg-slate-50/30 rounded-3xl border border-dashed border-slate-200 m-6">
    <div className="w-24 h-24 bg-white rounded-3xl flex items-center justify-center mb-8 shadow-2xl shadow-blue-100/50 border border-blue-50">
       <Settings className="w-12 h-12 text-blue-600 animate-[spin_8s_linear_infinite]" />
    </div>
    <h2 className="text-3xl font-black text-enterprise-navy uppercase tracking-[0.2em]">{title}</h2>
    <div className="w-20 h-1 bg-blue-600 my-6 rounded-full mx-auto" />
    <p className="text-slate-500 mt-2 max-w-md font-medium leading-relaxed">
      Этот раздел находится в стадии активной разработки. <br/>
      Мы готовим для вас полноценный функционал.
    </p>
  </div>
);

const App: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth();
  useWebSocket(user?.id ? Number(user.id) : undefined);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <BrowserRouter>
      <ProjectProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            
            {/* Projects Registry & Portfolio */}
            <Route path="/registry" element={
              checkPermission(user?.role, 'proj_view') ? <ProjectRegistry /> : <Navigate to="/dashboard" replace />
            } />
            <Route path="/projects/create" element={
              checkPermission(user?.role, 'proj_create') ? <CreateProject /> : <Navigate to="/dashboard" replace />
            } />
            <Route path="/portfolio" element={
              checkPermission(user?.role, 'proj_view') ? <ProjectPortfolio /> : <Navigate to="/dashboard" replace />
            } />
            <Route path="/projects/:id" element={
              checkPermission(user?.role, 'proj_view') ? <ProjectDetail /> : <Navigate to="/dashboard" replace />
            } />
            <Route path="/consolidation" element={
              checkPermission(user?.role, 'proj_view') ? <ConsolidationPage /> : <Navigate to="/dashboard" replace />
            } />
            
            {/* Budgeting */}
            <Route path="/budget" element={
              checkPermission(user?.role, 'budget_view') || checkPermission(user?.role, 'budget_facts') ? <BudgetExecution /> : <Navigate to="/dashboard" replace />
            } />
            
            {/* Tasks, Approvals, Personal items */}
            <Route path="/tasks" element={<MyTasks />} />
            <Route path="/my-approvals" element={
              checkPermission(user?.role, 'proj_approve') ? <MyApprovals /> : <Navigate to="/dashboard" replace />
            } />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            
            {/* Directories / Lookups */}
            <Route path="/companies" element={
              checkPermission(user?.role, 'dict_view') ? <CompaniesPage /> : <Navigate to="/dashboard" replace />
            } />
            <Route path="/vendors" element={
              checkPermission(user?.role, 'dict_view') ? <VendorsPage /> : <Navigate to="/dashboard" replace />
            } />
            <Route path="/budget-categories" element={
              checkPermission(user?.role, 'dict_view') ? <BudgetCategoriesPage /> : <Navigate to="/dashboard" replace />
            } />
            <Route path="/tru" element={
              checkPermission(user?.role, 'dict_view') ? <TruPage /> : <Navigate to="/dashboard" replace />
            } />
            
            {/* System Administration */}
            <Route path="/admin/users" element={
              (checkPermission(user?.role, 'admin_users') || checkPermission(user?.role, 'admin_roles') || checkPermission(user?.role, 'admin_settings')) 
                ? <AdminUsersPage /> 
                : <Navigate to="/dashboard" replace />
            } />
            
            <Route path="*" element={<WorkInProgress title="Раздел не найден" />} />
          </Routes>
        </Layout>
      </ProjectProvider>
    </BrowserRouter>
  );
};

export default App;
