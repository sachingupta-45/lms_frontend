/**
 * Where the Sanctum token lives between page loads.
 *
 * "Keep me signed in" -> localStorage (survives closing the browser),
 * otherwise sessionStorage (gone when the tab closes).
 *
 * Session shape: { token, type: 'user' | 'master', expiresAt: ISO string | null }
 */
const KEY = 'fx-auth';

function parse(raw) {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (!s?.token || !s?.type) return null;
    if (s.expiresAt && new Date(s.expiresAt) <= new Date()) return null; // expired
    return s;
  } catch {
    return null;
  }
}

export const tokenStore = {
  read() {
    try {
      return parse(sessionStorage.getItem(KEY)) ?? parse(localStorage.getItem(KEY));
    } catch {
      return null;
    }
  },

  save(session, remember) {
    this.clear();
    try {
      (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session));
    } catch {
      /* storage blocked: the session still works until reload */
    }
  },

  clear() {
    try {
      sessionStorage.removeItem(KEY);
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};
