import { api } from '../lib/api';

/**
 * Auth endpoints for both account types.
 *   staff ("user"):      POST /login            GET /me            POST /logout
 *   customer ("master"): POST /customer/login   GET /customer/me   POST /customer/logout
 */
const PREFIX = { user: '', master: '/customer' };

/**
 * Staff send { username, password }; customers send { email, password }.
 * -> { token, token_type, expires_at, user }
 */
export async function login(type, credentials) {
  const { data } = await api.post(`${PREFIX[type]}/login`, credentials);
  return data.data;
}

export async function fetchMe(type) {
  const { data } = await api.get(`${PREFIX[type]}/me`);
  return data.data;
}

export async function logout(type) {
  await api.post(`${PREFIX[type]}/logout`);
}

/**
 * GET /permissions (staff only: the caller's own permissions)
 * -> { names: ['leads.view', ...], categories: [{ key, label, permissions: [{ name, description }] }] }
 * Categories and descriptions come from the backend's RolePermissionsSeeder, so nothing is hard-coded here.
 */
export async function fetchPermissions() {
  const { data } = await api.get('/permissions');
  return { names: data.data ?? [], categories: data.categories ?? [] };
}
