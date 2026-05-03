function getApiBaseUrl() {
  const configuredUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

  if (typeof window === 'undefined') {
    return configuredUrl;
  }

  try {
    const apiUrl = new URL(configuredUrl);
    const appHost = window.location.hostname;
    const localHosts = new Set(['localhost', '127.0.0.1']);

    if (localHosts.has(apiUrl.hostname) && localHosts.has(appHost) && apiUrl.hostname !== appHost) {
      apiUrl.hostname = appHost;
      return apiUrl.toString().replace(/\/$/, '');
    }
  } catch {
    return configuredUrl;
  }

  return configuredUrl;
}

export const API_BASE_URL = getApiBaseUrl();

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  try {
    const headers = options.body instanceof FormData ? options.headers || {} : { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      headers,
      ...options,
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;

    if (!response.ok) {
      throw new ApiError(data?.detail || 'Request failed', response.status);
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(error.message || 'Network error', 0);
  }
}

export const api = {
  get: (path) => request(path),
  post: (path, body) =>
    request(path, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  put: (path, body) =>
    request(path, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  delete: (path) => request(path, { method: 'DELETE' }),
  upload: (path, formData, onProgress) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}${path}`);
      xhr.withCredentials = true;
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () => {
        const data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new ApiError(data?.detail || 'Upload failed', xhr.status));
      };
      xhr.onerror = () => reject(new ApiError('Network error', 0));
      xhr.send(formData);
    }),
};
