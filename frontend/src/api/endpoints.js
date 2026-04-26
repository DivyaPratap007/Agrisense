import { api } from './client';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout', {}),
};

export const predictionApi = {
  predict: (payload) => api.post('/predict', payload),
  history: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null),
    );
    return api.get(`/predict/history?${query.toString()}`);
  },
  detail: (id) => api.get(`/predict/${id}`),
};

export const analyticsApi = {
  modelMetrics: () => api.get('/analytics/model-metrics'),
  confusionMatrix: () => api.get('/analytics/confusion-matrix'),
  errorOverTime: () => api.get('/analytics/error-over-time'),
  featureImportance: () => api.get('/analytics/feature-importance'),
  demandDistribution: () => api.get('/analytics/demand-distribution'),
};

export const datasetApi = {
  sample: (limit = 25) => api.get(`/dataset/sample?limit=${limit}`),
  retrain: () => api.post('/dataset/retrain', {}),
};

