import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as authApi from '../api/auth';
import { keys } from '../api/keys';
import { setUnauthorizedHandler } from '../lib/api';
import { tokenStore } from '../lib/tokenStore';

/**
 * Auth state for the whole app.
 *
 * - The token lives in tokenStore (local/session storage); React state mirrors it.
 * - The signed-in account comes from GET /me (or /customer/me) through TanStack Query,
 *   so it is cached and refetched like any other server data.
 * - Staff also get their permissions (GET /permissions) for can('users.create') checks.
 * - A 401 from any request, or the token's expires_at passing, signs the user out.
 */
const AuthContext = createContext(null);

export const SUPER_ADMIN = 'Super Admin';
export const HOME = { user: '/dashboard', master: '/customer' };

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [session, setSession] = useState(() => tokenStore.read());
  const type = session?.type ?? null;

  // Local sign-out: forget the token and every cached response
  const clearSession = useCallback(() => {
    tokenStore.clear();
    setSession(null);
    qc.clear();
  }, [qc]);

  // Any 401 means the token was revoked or expired on the server
  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(() => {});
  }, [clearSession]);

  // Sign out when the token's lifetime (SANCTUM_EXPIRATION, default 120 min) runs out
  useEffect(() => {
    if (!session?.expiresAt) return;
    const ms = new Date(session.expiresAt).getTime() - Date.now();
    const t = setTimeout(clearSession, Math.max(ms, 0));
    return () => clearTimeout(t);
  }, [session, clearSession]);

  const meQuery = useQuery({
    queryKey: keys.me(type),
    queryFn: () => authApi.fetchMe(type),
    enabled: !!session,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const permsQuery = useQuery({
    queryKey: keys.permissions,
    queryFn: authApi.fetchPermissions,
    enabled: type === 'user',
    staleTime: 5 * 60_000,
    retry: false,
  });

  const loginMutation = useMutation({
    mutationFn: ({ type, remember, ...credentials }) => authApi.login(type, credentials),
    onSuccess: (data, { type, remember }) => {
      const next = { token: data.token, type, expiresAt: data.expires_at };
      tokenStore.save(next, remember);
      qc.clear();
      qc.setQueryData(keys.me(type), data.user); // no extra /me round trip after login
      setSession(next);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => authApi.logout(type),
    // Even if the request fails (offline, token already gone) the user is signed out here
    onSettled: clearSession,
  });

  const value = useMemo(() => {
    const user = meQuery.data ?? null;
    const permissions = new Set(permsQuery.data?.names ?? []);
    // [{ key, label, permissions: [{ name, description }] }]: how the backend groups and describes them
    const permissionCategories = permsQuery.data?.categories ?? [];
    return {
      session,
      type,
      user,
      isAuthenticated: !!session && !!user,
      // Waiting for /me (and /permissions for staff) before the first render of protected pages
      isLoading: !!session && (meQuery.isPending || (type === 'user' && permsQuery.isPending)),
      permissions,
      permissionCategories,
      can: (p) => permissions.has(p),
      isSuperAdmin: user?.role?.name === SUPER_ADMIN,
      login: loginMutation.mutateAsync,
      loginState: loginMutation,
      logout: logoutMutation.mutate,
      isLoggingOut: logoutMutation.isPending,
      refreshMe: () => qc.invalidateQueries({ queryKey: keys.me(type) }),
    };
  }, [session, type, meQuery.data, meQuery.isPending, permsQuery.data, permsQuery.isPending, loginMutation, logoutMutation, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
