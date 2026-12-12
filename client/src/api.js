import axios from 'axios';

let accessToken;
let refreshPromise;

export function getApiErrorMessage(error) {
  const response = error?.response;
  const payload = response?.data?.error;
  const status = response?.status;

  if (payload?.message && status && status < 500) {
    if (payload.details && typeof payload.details === 'object') {
      const details = Object.entries(payload.details)
        .flatMap(([field, issues]) => (Array.isArray(issues) ? issues : [issues])
          .filter(Boolean)
          .map((issue) => `${field}: ${issue}`));
      if (details.length) return `${payload.message}: ${details.join(', ')}`;
    }
    return payload.message;
  }
  if (!response) return 'Unable to reach the EVENTORA server. Check that the API is running and try again.';
  if (status === 503) return 'EVENTORA is temporarily unavailable because the database is offline. Please try again after MongoDB reconnects.';
  if (status >= 500) return 'The EVENTORA server could not complete this request. Please try again later.';
  return 'The request could not be completed. Please try again.';
}

export function setAccessToken(token) {
  accessToken = token || undefined;
}

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = api.post('/auth/refresh')
      .then(({ data }) => {
        setAccessToken(data.token);
        return data.token;
      })
      .catch((error) => {
        setAccessToken();
        globalThis.dispatchEvent?.(new Event('eventora:session-expired'));
        throw error;
      })
      .finally(() => {
        refreshPromise = undefined;
      });
  }
  return refreshPromise;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  timeout: 12000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  const csrfToken = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('eventora_csrf='))
    ?.split('=')[1];
  if (csrfToken && ['post', 'put', 'patch', 'delete'].includes(config.method?.toLowerCase())) {
    config.headers['X-CSRF-Token'] = decodeURIComponent(csrfToken);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const authRequest = originalRequest?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !authRequest) {
      originalRequest._retry = true;
      try {
        const token = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      } catch {
        setAccessToken();
      }
    }
    const message = getApiErrorMessage(error);
    return Promise.reject(new Error(message));
  },
);

export default api;
