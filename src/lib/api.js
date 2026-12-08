import axios from 'axios';
import { tokenStore } from './tokenStore';

/**
 * One axios instance for the whole app.
 * - baseURL is /api/v1 (proxied to Laravel in dev)
 * - adds "Authorization: Bearer <token>" from the stored session
 * - on 401 (expired / revoked token) tells AuthContext to sign out
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  const session = tokenStore.read();
  if (session?.token) config.headers.Authorization = `Bearer ${session.token}`;
  return config;
});

let onUnauthorized = () => {};

/** AuthContext registers what happens when the API says the token is no longer valid. */
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url ?? '';
    // A failed login is a 422, never a 401, but skip auth endpoints to be safe
    if (status === 401 && !url.endsWith('/login')) onUnauthorized();
    return Promise.reject(error);
  },
);
