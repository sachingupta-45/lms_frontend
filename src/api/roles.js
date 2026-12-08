import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { keys } from './keys';

const fetchRoles = async () => (await api.get('/roles')).data.data;

/** GET /roles: every role ranked below the caller's, sorted by level (most senior first) */
export function useRoles({ enabled = true } = {}) {
  return useQuery({
    queryKey: keys.roles.all,
    queryFn: fetchRoles,
    enabled,
  });
}

function useRoleMutation(fn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars) => fn(vars, qc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.roles.all }); // create/delete shift other roles' levels
      qc.invalidateQueries({ queryKey: keys.users.all }); // role names / levels shown on users
    },
  });
}

/** POST /roles {name, level?, permissions?} (Super Admin). level = insert above the role at that level; omit = bottom */
export function useCreateRole() {
  return useRoleMutation(async (body) => (await api.post('/roles', body)).data.data);
}

/** PATCH /roles/{id} {name?, permissions?} (Super Admin; each role's permissions are independent) */
export function useUpdateRole() {
  return useRoleMutation(async ({ id, ...body }) => (await api.patch(`/roles/${id}`, body)).data.data);
}

/**
 * Grant or revoke one permission: { roleId, name, grant: true | false }.
 *
 * The backend has no per-permission endpoint: PATCH /roles/{id} {permissions} REPLACES the role's
 * whole list. So this re-reads the role from GET /roles first (not the possibly stale cache), adds or
 * removes the one name, and sends the complete list. Sending only the new name would wipe the rest.
 */
export function useSetRolePermission() {
  return useRoleMutation(async ({ roleId, name, grant }, qc) => {
    const roles = await qc.fetchQuery({ queryKey: keys.roles.all, queryFn: fetchRoles, staleTime: 0 });
    const role = roles.find((r) => r.id === roleId);
    if (!role) throw new Error('This role no longer exists. Reload the page.');

    const current = new Set(role.permissions ?? []);
    grant ? current.add(name) : current.delete(name);

    return (await api.patch(`/roles/${roleId}`, { permissions: [...current].sort() })).data.data;
  });
}

/** DELETE /roles/{id} (Super Admin; unused, non-system roles only) */
export function useDeleteRole() {
  return useRoleMutation(async (id) => {
    await api.delete(`/roles/${id}`);
  });
}
