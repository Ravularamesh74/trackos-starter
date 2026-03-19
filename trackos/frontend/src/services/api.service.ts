import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { store, setAccessToken, logout } from '../store';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const api: AxiosInstance = axios.create({
  baseURL: `${BASE_URL}/api`,
  timeout: 10000,
});

// Inject access token on every request
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = store.getState().auth.accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh on 401
let refreshing = false;
let refreshQueue: Array<(token: string) => void> = [];

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status !== 401 || original._retry) {
      return Promise.reject(err);
    }

    if (refreshing) {
      return new Promise((resolve) => {
        refreshQueue.push((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          resolve(api(original));
        });
      });
    }

    original._retry = true;
    refreshing = true;

    try {
      const refreshToken = store.getState().auth.refreshToken;
      const { data } = await axios.post(`${BASE_URL}/api/auth/refresh`, { refreshToken });
      store.dispatch(setAccessToken(data.accessToken));
      refreshQueue.forEach((cb) => cb(data.accessToken));
      refreshQueue = [];
      original.headers.Authorization = `Bearer ${data.accessToken}`;
      return api(original);
    } catch {
      store.dispatch(logout());
      window.location.href = '/login';
      return Promise.reject(err);
    } finally {
      refreshing = false;
    }
  }
);

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }).then((r) => r.data),
  register: (name: string, email: string, password: string) =>
    api.post('/auth/register', { name, email, password }).then((r) => r.data),
  logout: (userId: string) => api.post('/auth/logout', { userId }),
};

// ─── Users ───────────────────────────────────────────────────────────────────
export const usersApi = {
  getAll: () => api.get('/users').then((r) => r.data),
  getMe: () => api.get('/users/me').then((r) => r.data),
  update: (id: string, data: object) => api.patch(`/users/${id}`, data).then((r) => r.data),
};

// ─── Locations ───────────────────────────────────────────────────────────────
export const locationsApi = {
  getHistory: (userId: string, from?: string, to?: string) =>
    api.get(`/locations/${userId}/history`, { params: { from, to } }).then((r) => r.data),
  getLatest: (userId: string) =>
    api.get(`/locations/${userId}/latest`).then((r) => r.data),
  exportCSV: (userId: string) =>
    api.get(`/locations/${userId}/export`, { params: { format: 'csv' }, responseType: 'blob' }),
};

// ─── Geofences ───────────────────────────────────────────────────────────────
export const geofencesApi = {
  getAll: () => api.get('/geofences').then((r) => r.data),
  create: (data: object) => api.post('/geofences', data).then((r) => r.data),
  delete: (id: string) => api.delete(`/geofences/${id}`),
};

export default api;
