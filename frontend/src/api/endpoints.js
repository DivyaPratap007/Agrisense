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

export const marketplaceApi = {
  products: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null),
    );
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return api.get(`/marketplace/products${suffix}`);
  },
  product: (id) => api.get(`/marketplace/products/${id}`),
  myProducts: () => api.get('/marketplace/products/mine'),
  createProduct: (payload) => api.post('/marketplace/products', payload),
  updateProduct: (id, payload) => api.put(`/marketplace/products/${id}`, payload),
  deleteProduct: (id) => api.delete(`/marketplace/products/${id}`),
  uploadProductImage: (id, formData, onProgress) => api.upload(`/marketplace/products/${id}/image`, formData, onProgress),
  createOrder: (items) => api.post('/marketplace/orders', { items }),
  orders: () => api.get('/marketplace/orders'),
  updateOrderStatus: (id, status) => api.put(`/marketplace/orders/${id}/status`, { status }),
  cancelOrder: (id) => api.delete(`/marketplace/orders/${id}`),
  createReview: (payload) => api.post('/marketplace/reviews', payload),
  farmerReviews: (id) => api.get(`/marketplace/farmers/${id}/reviews`),
  messages: (orderId) => api.get(`/marketplace/orders/${orderId}/messages`),
  sendMessage: (orderId, content) => api.post(`/marketplace/orders/${orderId}/messages`, { content }),
};

export const healthApi = {
  scan: (formData, onProgress) => api.upload('/health/scan', formData, onProgress),
  batchScan: (formData, onProgress) => api.upload('/health/scan/batch', formData, onProgress),
  scans: (page = 1) => api.get(`/health/scans?page=${page}&page_size=10`),
  scanDetail: (id) => api.get(`/health/scans/${id}`),
};

export const marketsApi = {
  all: () => api.get('/markets'),
  recommend: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null),
    );
    return api.get(`/markets/recommend?${query.toString()}`);
  },
  detail: (id) => api.get(`/markets/${id}`),
  prices: (id, params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null),
    );
    return api.get(`/markets/${id}/prices?${query.toString()}`);
  },
  saved: () => api.get('/markets/saved'),
  save: (marketId) => api.post('/markets/saved', { market_id: marketId }),
  removeSaved: (marketId) => api.delete(`/markets/saved/${marketId}`),
};

export const chatApi = {
  sessions: () => api.get('/chat/sessions'),
  createSession: (language = 'en') => api.post('/chat/sessions', { language }),
  messages: (sessionId, page = 1) => api.get(`/chat/sessions/${sessionId}/messages?page=${page}&page_size=20`),
  sendMessage: (sessionId, content) => api.post(`/chat/sessions/${sessionId}/messages`, { content }),
  deleteSession: (sessionId) => api.delete(`/chat/sessions/${sessionId}`),
};

export const weatherApi = {
  saveLocation: (payload) => api.post('/weather/location', payload),
  forecast: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null),
    );
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return api.get(`/weather/forecast${suffix}`);
  },
  alerts: () => api.get('/weather/alerts'),
  regions: () => api.get('/weather/regions'),
};
