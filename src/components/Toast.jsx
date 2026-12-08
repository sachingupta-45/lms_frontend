import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Icon from './Icon';

/** Tiny toast: const toast = useToast(); toast('User created') */
const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null);
  const timer = useRef();

  const show = useCallback((text, tone = 'good') => {
    clearTimeout(timer.current);
    setMsg({ text, tone, id: Date.now() });
    timer.current = setTimeout(() => setMsg(null), 3200);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={`toast${msg ? ' show' : ''}`} role="status" aria-live="polite">
        {msg && (
          <>
            <Icon name={msg.tone === 'bad' ? 'alert' : 'check'} />
            {msg.text}
          </>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
