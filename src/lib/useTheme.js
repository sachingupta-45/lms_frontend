import { useState } from 'react';

/** Light / dark toggle. Saved in localStorage; index.html applies it before first paint. */
export function useTheme() {
  const [theme, setTheme] = useState(() => {
    const saved = document.documentElement.dataset.theme;
    if (saved) return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('fx-theme', next); } catch { /* ignore */ }
    setTheme(next);
  }

  return { theme, toggle };
}
