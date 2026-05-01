import axios from 'axios';

const getApiBaseUrl = () => {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const host = window.location.hostname;
  const isLanHost = host && host !== 'localhost' && host !== '127.0.0.1';

  if (isLanHost && (!configuredUrl || configuredUrl.includes('localhost') || configuredUrl.includes('127.0.0.1'))) {
    return `${window.location.protocol}//${host}:8000/api`;
  }

  return configuredUrl || 'http://localhost:8000/api';
};

export const API_BASE_URL = getApiBaseUrl();
export const API_ROOT_URL = API_BASE_URL.replace(/\/api\/?$/, '');
export const API_TIMEOUT = 12000;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT
});

api.interceptors.request.use((config) => {
  // SECURITY NOTE: Token is stored in localStorage for demo purposes.
  // In production, use HttpOnly cookies via a /api/auth/refresh endpoint.
  const token = localStorage.getItem('crm_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // Authorization header is attached by request interceptor.
  // CORS is configured on the FastAPI backend; do not add credentials: 'include'
  // unless switching to cookie-based auth.
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.error ||
      error.response?.data?.detail ||
      error.message ||
      'Request failed';
    return Promise.reject(new Error(message));
  }
);

export const unwrap = (response) => {
  if (!response || !response.data) {
    throw new Error('Empty API response');
  }
  if (Object.prototype.hasOwnProperty.call(response.data, 'success')) {
    if (!response.data.success) {
      throw new Error(response.data.error || 'Unknown API error');
    }
    return response.data.data;
  }
  return response.data;
};

export const authApi = {
  login: (payload) => api.post('/auth/login', payload),
  me: () => api.get('/auth/me')
};

export const dashboardApi = {
  stats: () => api.get('/dashboard/stats'),
  topHcps: () => api.get('/dashboard/top-hcps'),
  alerts: () => api.get('/dashboard/alerts'),
  trends: () => api.get('/dashboard/trends'),
  interactionTypes: () => api.get('/dashboard/interaction-types'),
  weeklyComparison: () => api.get('/dashboard/weekly-comparison'),
  hcpEngagement: () => api.get('/dashboard/hcp-engagement')
};

export const hcpApi = {
  list: (params = {}) => api.get('/hcps', { params }),
  get: (id) => api.get(`/hcps/${id}`),
  create: (payload) => api.post('/hcps', payload),
  update: (id, payload) => api.put(`/hcps/${id}`, payload),
  delete: (id) => api.delete(`/hcps/${id}`)
};

export const interactionApi = {
  list: (params = {}) => api.get('/interactions', { params }),
  get: (id) => api.get(`/interactions/${id}`),
  create: (payload) => api.post('/interactions/log', payload),
  update: (id, payload) => api.put(`/interactions/${id}/edit`, payload),
  delete: (id) => api.delete(`/interactions/${id}`),
  processChat: (payload) => api.post('/interactions/process-chat', payload),
  insights: (id) => api.get(`/interactions/${id}/insights`),
  history: (id) => api.get(`/interactions/${id}/history`)
};

export const insightsApi = {
  list: (params = {}) => api.get('/insights', { params }),
  summary: () => api.get('/insights/summary')
};

export const systemApi = {
  health: () => axios.get(`${API_ROOT_URL}/health`, { timeout: API_TIMEOUT })
};

export default api;
