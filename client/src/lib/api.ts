
import axios from 'axios';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1' });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('abacushub_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
export function saveToken(token: string) { localStorage.setItem('abacushub_token', token); }
export function clearToken() { localStorage.removeItem('abacushub_token'); }
