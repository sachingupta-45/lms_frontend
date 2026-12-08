import { useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon';
import { colorFor, initials } from '../lib/format';
import { errorMessage } from '../lib/errors';

/**
 * Round avatar: the profile picture when there is one (user.profile_picture_url),
 * otherwise initials on a stable colour per name. A broken image falls back to initials.
 */
export function Avatar({ name, src, size, className = 'ava' }) {
  const [failed, setFailed] = useState(null);
  const showImg = src && failed !== src;
  return (
    <span className={className} style={{ '--h': colorFor(name), ...(size ? { width: size, height: size, fontSize: size * 0.38 } : {}) }}>
      {showImg ? <img src={src} alt="" onError={() => setFailed(src)} /> : initials(name)}
    </span>
  );
}

/** Page title, one line of context, and the page's actions (one primary at most) */
export function PageHeader({ title, lede, children }) {
  return (
    <div className="ph">
      <div>
        <h1>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
      </div>
      {children && <div className="ph-act">{children}</div>}
    </div>
  );
}

/** Label + control + error message. Pass the input as children. */
export function Field({ label, error, hint, required, children, htmlFor }) {
  return (
    <div className={`fld${error ? ' bad' : ''}`}>
      {label && (
        <label htmlFor={htmlFor}>
          {label}
          {required && <b> *</b>}
        </label>
      )}
      {children}
      {hint && !error && <div className="hint">{hint}</div>}
      {error && <div className="err" role="alert">{error}</div>}
    </div>
  );
}

export function Spinner({ dark }) {
  return <span className={`spin${dark ? ' dark' : ''}`} aria-hidden="true" />;
}

/** Button that shows a spinner while busy */
export function Button({ busy, children, className = '', disabled, ...rest }) {
  return (
    <button className={`btn ${className}`} disabled={busy || disabled} {...rest}>
      {busy && <Spinner dark={!className.includes('pri') && !className.includes('red')} />}
      {children}
    </button>
  );
}

/** Red banner for a failed request */
export function ErrorBanner({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="banner bad" role="alert">
      <Icon name="alert" />
      <span>{typeof error === 'string' ? error : errorMessage(error)}</span>
      {onRetry && <button className="link" onClick={onRetry}>Try again</button>}
    </div>
  );
}

/** Skeleton rows while a list loads */
export function Skeleton({ rows = 4, height = 44 }) {
  return (
    <div className="skel-list" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => <i key={i} style={{ height }} />)}
    </div>
  );
}

export function EmptyState({ icon = 'users', title, children, action }) {
  return (
    <div className="state">
      <span className="si"><Icon name={icon} /></span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Pill({ tone = 'acc', children }) {
  return <span className={`pill p-${tone}`}>{children}</span>;
}

/**
 * Accessible modal dialog. Closes on Escape and on the scrim.
 * footer: buttons row at the bottom.
 */
export function Modal({ open, title, subtitle, onClose, children, footer, width = 520 }) {
  const titleId = useId();
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    // focus the first field, or the dialog itself
    requestAnimationFrame(() => {
      const el = boxRef.current?.querySelector('input:not([type=checkbox]),select,textarea') ?? boxRef.current;
      el?.focus();
    });
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-wrap">
      <div className="scrim show" onClick={onClose} />
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={boxRef} tabIndex={-1} style={{ width: `min(${width}px, calc(100vw - 32px))` }}>
        <div className="dh">
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="mb">{children}</div>
        {footer && <div className="df">{footer}</div>}
      </div>
    </div>
  );
}

/** Right-hand drawer, same look as the prototype's filter drawer */
export function Drawer({ open, title, subtitle, onClose, children, footer }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <>
      <div className={`scrim${open ? ' show' : ''}`} onClick={onClose} />
      <aside className={`drawer${open ? ' show' : ''}`} role="dialog" aria-modal="true" aria-hidden={!open} aria-label={title}>
        <div className="dh">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="db">{open && children}</div>
        {footer && <div className="df">{footer}</div>}
      </aside>
    </>
  );
}

/** Confirm dialog for destructive actions */
export function ConfirmDialog({ open, title, children, confirmLabel = 'Confirm', danger, busy, error, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={busy ? undefined : onClose}
      width={440}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <Button className={danger ? 'red' : 'pri'} busy={busy} onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="confirm-body">{children}</div>
      <ErrorBanner error={error} />
    </Modal>
  );
}
