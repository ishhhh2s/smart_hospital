import axios from 'axios';

export const KEYS = { token: 'sh_token', user: 'sh_user' };

export function readSession() {
  for (const store of [localStorage, sessionStorage]) {
    const token = store.getItem(KEYS.token);
    if (token) {
      try {
        return { token, user: JSON.parse(store.getItem(KEYS.user)), remember: store === localStorage };
      } catch { /* corrupted – ignore */ }
    }
  }
  return { token: null, user: null, remember: false };
}

export function clearSession() {
  [localStorage, sessionStorage].forEach((s) => { s.removeItem(KEYS.token); s.removeItem(KEYS.user); });
}

export function writeSession(token, user, remember) {
  clearSession();
  const store = remember ? localStorage : sessionStorage;
  store.setItem(KEYS.token, token);
  store.setItem(KEYS.user, JSON.stringify(user));
}

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const { token } = readSession();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && !url.startsWith('/auth/login')) {
      clearSession();
      if (!window.location.pathname.startsWith('/login')) window.location.assign('/login?expired=1');
    }
    return Promise.reject(error);
  }
);

export const errMsg = (e) =>
  e?.response?.data?.message ||
  (e?.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the backend running?' : e?.message || 'Something went wrong');

export default api;
