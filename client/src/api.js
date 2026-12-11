import axios from 'axios';

let accessToken;
let refreshPromise;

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
    const message = error.response?.data?.error?.message || 'Something went wrong';
    return Promise.reject(new Error(message));
  },
);

export default api;
