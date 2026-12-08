import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { api } from '../lib/api';
import { keys } from './keys';

/* ---------- requests ---------- */

/** GET /users?page=N -> Laravel paginator { data, meta, links } (50 per page, caller's whole team, sorted by username) */
async function fetchTeamPage(page) {
  const { data } = await api.get('/users', { params: { page } });
  return data;
}

/** Every page of /users, for dropdowns (managers, users to move). */
async function fetchWholeTeam() {
  const first = await fetchTeamPage(1);
  const rest = [];
  for (let p = 2; p <= (first.meta?.last_page ?? 1); p++) rest.push(fetchTeamPage(p));
  const pages = await Promise.all(rest);
  return [first, ...pages].flatMap((pg) => pg.data);
}

/* ---------- queries ---------- */

export function useTeam(page, { enabled = true } = {}) {
  return useQuery({
    queryKey: keys.users.page(page),
    queryFn: () => fetchTeamPage(page),
    placeholderData: keepPreviousData, // keep the table on screen while the next page loads
    enabled,
  });
}

export function useWholeTeam({ enabled = true } = {}) {
  return useQuery({ queryKey: keys.users.everyone, queryFn: fetchWholeTeam, enabled });
}

/** GET /me/chain: the caller's managers, nearest first, up to Super Admin */
export function useMyChain({ enabled = true } = {}) {
  return useQuery({
    queryKey: keys.myChain,
    queryFn: async () => (await api.get('/me/chain')).data.data,
    enabled,
  });
}

/** GET /users/{id}/chain: chain of someone in the caller's team */
export function useUserChain(userId) {
  return useQuery({
    queryKey: keys.users.chain(userId),
    queryFn: async () => (await api.get(`/users/${userId}/chain`)).data.data,
    enabled: !!userId,
  });
}

/**
 * GET /users/{id}/permissions (needs users.permissions): someone in the caller's team ->
 * { user_id, username, role, role_permissions, extra_permissions, permissions }
 * role_permissions come from their role; extra_permissions were given to this user only.
 */
export function useUserPermissions(userId) {
  return useQuery({
    queryKey: keys.users.permissions(userId),
    queryFn: async () => (await api.get(`/users/${userId}/permissions`)).data.data,
    enabled: !!userId,
  });
}

/* ---------- mutations ---------- */

/**
 * PUT /users/{id}/permissions { permissions } = the user's COMPLETE list of extra permissions
 * ([] removes them all). Returns the same shape as GET. The caller may only add or remove
 * permissions they hold; extras they don't hold must be sent back unchanged.
 */
export function useSyncUserPermissions(userId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (permissions) => (await api.put(`/users/${userId}/permissions`, { permissions })).data.data,
    onSuccess: (data) => qc.setQueryData(keys.users.permissions(userId), data),
  });
}

/** POST /users {username, email, mobile_number, password, password_confirmation, role_id, parent_id} */
export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => (await api.post('/users', body)).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.users.all });
      qc.invalidateQueries({ queryKey: keys.roles.all }); // users_count changes
    },
  });
}

/** POST /users/move {user_ids, new_manager_id, dry_run} -> summary. Only a real move refreshes data. */
export function useMoveUsers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => (await api.post('/users/move', body)).data.data,
    onSuccess: (_, body) => {
      if (!body.dry_run) qc.invalidateQueries({ queryKey: keys.users.all });
    },
  });
}

/* ---------- the caller's own profile (no permission needed) ---------- */

/** Both profile endpoints return the updated user, shaped like GET /me: put it straight in the /me cache */
function useProfileMutation(fn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body) => (await fn(body)).data.data,
    onSuccess: (user) => {
      qc.setQueryData(keys.me('user'), user);
      qc.invalidateQueries({ queryKey: keys.users.all }); // lists and chains show the picture too
    },
  });
}

/**
 * POST /profile/update/profile-picture, multipart field "profile_pic" (jpeg/jpg/png, up to 2 MB).
 * POST rather than PATCH because PHP only parses multipart bodies on POST.
 */
export function useUpdateProfilePicture() {
  return useProfileMutation((file) => {
    const body = new FormData();
    body.append('profile_pic', file);
    return api.post('/profile/update/profile-picture', body); // axios sets the multipart boundary
  });
}

/**
 * PATCH /profile/change-password {current_password, password, password_confirmation}
 * Every other session of this user is signed out; this one stays signed in.
 */
export function useChangePassword() {
  return useProfileMutation((body) => api.patch('/profile/change-password', body));
}

/** POST /users/{id}/deactivate */
export function useDeactivateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id) => (await api.post(`/users/${id}/deactivate`)).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.users.all });
      qc.invalidateQueries({ queryKey: keys.roles.all });
    },
  });
}
