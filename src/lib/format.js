export function initials(name = '') {
  // "Priya Sharma" and the username "priya.sharma" both give "PS"
  const parts = (name ?? '').trim().split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}

export function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** ₹1,20,000 (Indian grouping) */
export const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

/** Stable, muted accent per name, for avatars */
const HUES = ['#2563eb', '#0f766e', '#7c3aed', '#b45309', '#be185d', '#0e7490', '#15803d', '#4f46e5'];
export function colorFor(name = '') {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}
