import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add CSRF token to requests
api.interceptors.request.use((config) => {
  const csrfToken = document.cookie
    .split('; ')
    .find(row => row.startsWith('csrftoken='))
    ?.split('=')[1];

  if (csrfToken) {
    config.headers['X-CSRFToken'] = csrfToken;
  }
  return config;
});

// Survey API
export const getSurveys = () => api.get('/surveys/');
export const getSurvey = (id) => api.get(`/surveys/${id}/`);
export const createSurvey = (data) => api.post('/surveys/', data);
export const updateSurvey = (id, data) => api.patch(`/surveys/${id}/`, data);
export const deleteSurvey = (id) => api.delete(`/surveys/${id}/`);
export const publishSurvey = (id) => api.post(`/surveys/${id}/publish/`);
export const unpublishSurvey = (id) => api.post(`/surveys/${id}/unpublish/`);
export const importSurvey = (file, title) => {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);
  return api.post('/surveys/import_survey/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

// Responses API
export const getSurveyResponses = (id) => api.get(`/surveys/${id}/responses/`);
export const getSurveyAnalytics = (id) => api.get(`/surveys/${id}/analytics/`);
export const exportSurveyCSV = (id) => api.get(`/surveys/${id}/export/`, { responseType: 'blob' });

// Public API
export const getPublicSurvey = (id) => api.get(`/public/surveys/${id}/`);
export const submitResponse = (id, data) => api.post(`/public/surveys/${id}/submit/`, data);

// Auth API
export const login = (username, password) => api.post('/auth/login/', { username, password });
export const logout = () => api.post('/auth/logout/');
export const getCurrentUser = () => api.get('/auth/me/');

export default api;
