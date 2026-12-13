import axios from 'axios';

const SESSION = 'resolveiq.session';
// Allow time for the hosted API to wake up after inactivity.
export const api = axios.create({ baseURL: '/api', timeout: import.meta.env.PROD ? 75000 : 10000 });

api.interceptors.request.use(config => {
  const token = sessionStorage.getItem(SESSION);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(response => response.data, error => {
  const token = sessionStorage.getItem(SESSION);
  if (token && error.config?.headers?.Authorization === `Bearer ${token}` && error.response?.status === 401 && !['/auth/login', '/auth/register'].includes(error.config?.url)) {
    saveToken('');
    window.dispatchEvent(new Event('resolveiq:expired'));
  }
  return Promise.reject(new Error(error.response?.data?.message ?? 'ResolveIQ could not reach the server. Try again.'));
});

export function saveToken(token) {
  if (token) sessionStorage.setItem(SESSION, token);
  else sessionStorage.removeItem(SESSION);
}

export function hasToken() {
  return Boolean(sessionStorage.getItem(SESSION));
}
