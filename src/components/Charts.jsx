import { useEffect, useRef, useState } from 'react';
import { Avatar } from './ui';

/**
 * Small, dependency-free charts for the performance pages.
 * One accent per chart (the brand blue); everything else is a neutral step.
 */

/** Width of an element, kept up to date (for SVG charts that draw in pixels) */
function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Round the axis top up to a tidy step (4 grid lines) */
function niceTop(max) {
  if (max <= 0) return 4;
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw);
  return step * 4;
}

/**
 * Line chart over days. series: [{ name, values, accent? }]: the accent series is blue,
 * the others a neutral line. Hover shows the day's values.
 */
export function LineChart({ labels, series, format, height = 280, labelFor = (l) => l }) {
  const [ref, W] = useWidth();
  const [hover, setHover] = useState(null);
  const H = height, pl = 56, pr = 12, pt = 12, pb = 28, n = labels.length;
  const top = niceTop(Math.max(...series.flatMap((s) => s.values), 0));
  const X = (i) => pl + (n > 1 ? (i * (W - pl - pr)) / (n - 1) : 0);
  const Y = (v) => pt + (H - pt - pb) * (1 - v / top);
  const every = Math.max(1, Math.ceil(n / (W < 520 ? 5 : 10)));

  function onMove(e) {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left - pl) / (W - pl - pr)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  }

  return (
    <div className="lchart" ref={ref} style={{ height: H }}>
      {W > 0 && (
        <svg width={W} height={H} role="img" aria-label={series.map((s) => s.name).join(' and ')} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          {[0, 1, 2, 3, 4].map((g) => (
            <g key={g}>
              <line x1={pl} x2={W - pr} y1={Y((top / 4) * g)} y2={Y((top / 4) * g)} className={g ? 'grid' : 'base'} />
              <text x={pl - 8} y={Y((top / 4) * g) + 4} textAnchor="end">{g ? format((top / 4) * g) : '0'}</text>
            </g>
          ))}
          {labels.map((l, i) => (i % every === 0 || i === n - 1) && (
            <text key={l} x={X(i)} y={H - 8} textAnchor="middle">{l}</text>
          ))}
          {series.map((s) => (
            <path key={s.name} className={s.accent ? 'ln acc' : 'ln'} d={s.values.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join(' ')} />
          ))}
          {hover !== null && (
            <g>
              <line className="hov" x1={X(hover)} x2={X(hover)} y1={pt} y2={Y(0)} />
              {series.map((s) => <circle key={s.name} className={s.accent ? 'pt acc' : 'pt'} cx={X(hover)} cy={Y(s.values[hover])} r="4" />)}
            </g>
          )}
        </svg>
      )}
      {hover !== null && W > 0 && (
        <div className="ltip" style={{ left: Math.min(Math.max(X(hover), 90), W - 90), top: 0 }}>
          <b>{labelFor(labels[hover])}</b>
          {series.map((s) => <span key={s.name}><i className={s.accent ? 'acc' : ''} />{s.name}<em>{format(s.values[hover])}</em></span>)}
        </div>
      )}
    </div>
  );
}

/** Legend line for LineChart */
export function Legend({ series }) {
  return (
    <div className="legend">
      {series.map((s) => <span key={s.name}><i className={s.accent ? 'acc' : ''} />{s.name}</span>)}
    </div>
  );
}

/** Ranked people with a thin bar each. highlight: the name to mark (e.g. the selected agent) */
export function RankList({ items, format, highlight }) {
  const max = Math.max(...items.map(([, v]) => v), 1);
  return (
    <ol className="rank">
      {items.map(([name, v], i) => (
        <li key={name} className={name === highlight ? 'on' : undefined}>
          <span className="rk num">{i + 1}</span>
          <Avatar name={name} />
          <span className="nm">
            {name}
            <i><i style={{ width: `${(v / max) * 100}%` }} /></i>
          </span>
          <b className="num">{format(v)}</b>
        </li>
      ))}
    </ol>
  );
}

/**
 * Share of a whole: one stacked bar, then a row per part with count and %.
 * items: [[label, value, tone]] where tone is acc | good | bad | n1 | n2 | n3 (neutral steps)
 */
export function ShareBar({ items, totalLabel }) {
  const total = items.reduce((a, [, v]) => a + v, 0);
  const pct = (v) => (total ? Math.round((v / total) * 100) : 0);
  return (
    <div className="share">
      <div className="share-top"><b className="num">{total.toLocaleString('en-IN')}</b><span>{totalLabel}</span></div>
      <div className="share-bar" role="img" aria-label={items.map(([l, v]) => `${l} ${pct(v)}%`).join(', ')}>
        {items.map(([l, v, tone]) => v > 0 && <i key={l} className={`t-${tone}`} style={{ flexGrow: v }} />)}
      </div>
      <ul>
        {items.map(([l, v, tone]) => (
          <li key={l}><i className={`t-${tone}`} />{l}<em className="num">{v.toLocaleString('en-IN')}</em><b className="num">{pct(v)}%</b></li>
        ))}
      </ul>
    </div>
  );
}

/** Vertical bars for a few buckets; the biggest one is the accent */
export function Bars({ items, format, height = 220 }) {
  const top = niceTop(Math.max(...items.map((x) => x.value), 0));
  const peak = items.reduce((p, x, i) => (x.value > items[p].value ? i : p), 0);
  return (
    <div className="vbars2" style={{ height }}>
      <div className="yax">{[4, 3, 2, 1, 0].map((g) => <span key={g} className="num">{g ? format((top / 4) * g) : '0'}</span>)}</div>
      <div className="plot">
        {items.map((x, i) => (
          <div key={x.label} className={i === peak ? 'col acc' : 'col'}>
            <div className="bar-wrap"><em className="num">{format(x.value)}</em><i style={{ height: `${(x.value / top) * 100}%` }} /></div>
            <span>{x.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Progress toward a goal */
export function Progress({ value, max }) {
  const p = Math.min(value / max, 1);
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <i style={{ width: `${p * 100}%` }} />
    </div>
  );
}
