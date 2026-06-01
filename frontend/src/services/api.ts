import axios from 'axios';

const API_URL = `${window.location.protocol}//${window.location.host}/api/v1/`;
const WS_URL = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/`;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor for JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor for 401 errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.reload(); // Force redirect to login via App.tsx logic
    }
    return Promise.reject(error);
  }
);

export const projectService = {
  create: (data: any) => api.post('core/projects/', data),
  createFull: (data: any) => api.post('core/projects/create_full/', data),
  get: (id: string) => api.get(`core/projects/${id}/`),
  getAudits: (id: string) => api.get(`core/projects/${id}/audits/`),
  list: () => api.get('core/projects/'),
  update: (id: string, data: any) => api.patch(`core/projects/${id}/update/`, data),
  delete: (id: string) => api.delete(`core/projects/${id}/`),
  returnRevision: (id: string) => api.post(`core/projects/${id}/return_revision/`),
  startApproval: (id: string, signature_hash?: string) => api.post(`core/projects/${id}/start_approval/`, { signature_hash }),
  approveStep: (id: string | number, comments: string, signature_hash?: string) => api.post(`core/projects/${id}/approve_step/`, { comments, signature_hash }),
  getActivityLog: () => api.get('core/api/activity_log/'),
  myApprovals: () => api.get('core/api/my_approvals/'),
  addComment: (id: string, text: string) => api.post(`core/project/${id}/comment/`, { text }),
  getDashboardStats: () => api.get('core/dashboard/stats/'),
};

export const userService = {
  list: () => api.get('core/users/'),
  create: (data: any) => api.post('core/users/', data),
  update: (id: number, data: any) => api.patch(`core/users/${id}/`, data),
  delete: (id: number) => api.delete(`core/users/${id}/`),
};

export const budgetService = {
  addItems: (projectId: string, items: any[]) => api.post(`/budget/items/bulk_create/`, { project: projectId, items }),
  getBudget: (projectId: string) => api.get(`/budget/items/?project=${projectId}`),
  updateCell: (itemId: string | number, field: string, value: any) => api.patch(`/budget/item/cell-update/${itemId}/`, { field, value }),
  getStats: () => api.get('/budget/stats/'),
  getFacts: () => api.get('/budget/facts/'),
  createFact: (data: any) => api.post('/budget/facts/', data),
  updateFact: (id: number, data: any) => api.patch(`/budget/facts/${id}/`, data),
  deleteFact: (id: number) => api.delete(`/budget/facts/${id}/`),
  downloadFact: (id: number) => api.get(`/budget/facts/${id}/download/`, { responseType: 'blob' }),
  exportRegistry: () => api.get('/budget/export/', { responseType: 'blob' }),
  requestRedistribution: () => api.post('/budget/redistribute/'),
};

export const workflowService = {
  createRoute: (data: any) => api.post('/workflow/routes/', data),
  startApproval: (projectId: string) => api.post(`/workflow/start/`, { project: projectId }),
  getTasks: () => api.get('core/api/tasks/'),
  createTask: (data: any) => api.post('core/api/tasks/', data),
  updateTask: (id: number, data: any) => api.patch(`core/api/tasks/${id}/`, data),
  deleteTask: (id: number, type: string = 'personal') => api.delete(`core/api/tasks/${id}/?type=${type}`),
};

export const companyService = {
  list: () => api.get('companies/orgs/'),
  create: (data: any) => api.post('companies/orgs/', data),
  update: (id: number, data: any) => api.patch(`companies/orgs/${id}/`, data),
  delete: (id: number) => api.delete(`companies/orgs/${id}/`),
};

export const vendorService = {
  list: () => api.get('companies/vendors/'),
  create: (data: any) => api.post('companies/vendors/', data),
  update: (id: number, data: any) => api.patch(`companies/vendors/${id}/`, data),
  delete: (id: number) => api.delete(`companies/vendors/${id}/`),
};

export const notificationService = {
  list: () => api.get('core/api/notifications/'),
  delete: (id: number) => api.delete(`core/api/notifications/${id}/`),
  clearAll: () => api.post('core/api/notifications/clear/'),
};

export const calendarService = {
  getEvents: () => api.get('core/api/calendar/'),
  createEvent: (data: any) => api.post('core/api/calendar/', data),
};

export default api;
