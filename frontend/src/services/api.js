import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('agritwin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const config = err.config;
    const status = err.response?.status;

    // Retry briefly when backend is warming up its database (503) or proxy reconnects (500/502/504)
    if (config && !config._retryCount) config._retryCount = 0;
    const isTransient = status === 503 || status === 502 || status === 504 || (!err.response && err.code === 'ERR_NETWORK');
    if (config && isTransient && config._retryCount < 4) {
      config._retryCount += 1;
      await new Promise((r) => setTimeout(r, 1500));
      return api(config);
    }

    if (status === 401 && !window.location.pathname.startsWith('/login')) {
      localStorage.removeItem('agritwin_token');
      localStorage.removeItem('agritwin_user');
    }
    return Promise.reject(err);
  }
);

export const getErrorMessage = (err, fallback = 'Something went wrong') =>
  err?.response?.data?.message || err?.message || fallback;

export default api;
