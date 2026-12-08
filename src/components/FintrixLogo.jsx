import { useId } from 'react';

/**
 * FINTRIX — DESIGNED FOR GROWTH.
 * The FX emblem is the vector from the "Fintrix CRM futuristic" prototype.
 * useId keeps the gradient ids unique if the logo appears more than once on a page.
 */
export function FxMark({ size = 40 }) {
  const id = useId().replaceAll(':', '');
  const g = (n) => `${id}-${n}`;
  return (
    <svg width={size} height={size * 56 / 64} viewBox="0 0 64 56" fill="none" aria-hidden="true" className="fx-mark">
      <defs>
        <linearGradient id={g('top')} x1="16" y1="6" x2="48" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B63E5" /><stop offset="60%" stopColor="#0B4FBF" /><stop offset="100%" stopColor="#061539" />
        </linearGradient>
        <linearGradient id={g('mid')} x1="10" y1="20" x2="46" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B63E5" /><stop offset="55%" stopColor="#0B4FBF" /><stop offset="100%" stopColor="#061539" />
        </linearGradient>
        <linearGradient id={g('leg')} x1="10" y1="26" x2="18" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#061539" /><stop offset="50%" stopColor="#0B4FBF" /><stop offset="100%" stopColor="#0B63E5" />
        </linearGradient>
        <linearGradient id={g('swoosh')} x1="18" y1="48" x2="58" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B63E5" /><stop offset="45%" stopColor="#00B4FF" /><stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <path d="M18 6H48C48 11.2 44.5 14.5 39 14.5H15.5L18 6Z" fill={`url(#${g('top')})`} />
      <path d="M13.5 24H21.5L16.5 43C15.6 46.2 13 48 9.5 48H7L13.5 24Z" fill={`url(#${g('leg')})`} />
      <path d="M14.5 20.5C15.3 18 17.6 16.5 20.5 16.5H32.5C35.8 16.5 38.2 18.2 39.8 21.2L51 48H43.5C40.5 48 38.4 46.5 37 43.5L28.5 24.5H13.5L14.5 20.5Z" fill={`url(#${g('mid')})`} />
      <path d="M17.5 48C26.5 35.5 39.5 20.5 59 5.5C44.5 19.5 34.5 32.5 27.5 44C25.8 46.8 23.5 48 20 48H17.5Z" fill={`url(#${g('swoosh')})`} />
    </svg>
  );
}

/** Emblem + FINTRIX wordmark + "— DESIGNED FOR GROWTH —" tagline */
export default function FintrixLogo() {
  return (
    <span className="fx-logo">
      <FxMark size={34} />
      <span className="fx-word">
        <b>FINTRIX</b>
        <small><i />Designed for growth<i /></small>
      </span>
    </span>
  );
}
