import { useEffect, useId, useRef, useState } from 'react';
import { colorFor, initials } from '../lib/format';

/**
 * The charts of the Fintrix prototype's "Performance dashboard" (Fintrix Sales CRM.html #dashboard),
 * ported to React: KPI sparkline, gradient area chart, ring gauge, vertical bars, leaderboard and donut.
 * Styles live under .pd in styles.css so they don't touch the other pages.
 */

/** Solid round avatar with initials, as in the prototype's leaderboards */
export function SolidAvatar({ name }) {
  return <span className="pd-ava" style={{ '--h': colorFor(name) }}>{initials(name)}</span>;
}

/** Smooth curve through points (Catmull-Rom -> cubic Bézier), as the prototype draws it */
function smooth(P) {
  if (P.length < 2) return '';
  let d = `M${P[0][0]},${P[0][1]}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/** Small filled sparkline along the bottom of a KPI card */
export function Spark({ values, color }) {
  const id = useId().replaceAll(':', '');
  const mx = Math.max(...values), mn = Math.min(...values);
  const P = values.map((x, i) => [(i / (values.length - 1)) * 100, 6 + (1 - (x - mn) / (mx - mn || 1)) * 30]);
  const d = smooth(P);
  return (
    <svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L100,40 L0,40Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function useSize() {
  const ref = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

/**
 * Area chart with gradient fills and a dark hover tooltip.
 * series: [{ name, color, values }], labels: x labels, format: value -> text
 */
export function AreaChart({ labels, series, format }) {
  const id = useId().replaceAll(':', '');
  const [ref, { w: W, h: H }] = useSize();
  const [hover, setHover] = useState(null);
  const pl = 48, pr = 8, pt = 10, pb = 26, n = labels.length;
  const mx = Math.max(...series.flatMap((s) => s.values), 1);
  const step = Math.ceil(mx / 4 / 100000) * 100000, top = step * 4;
  const X = (i) => pl + (i * (W - pl - pr)) / (n - 1);
  const Y = (v) => pt + (H - pt - pb) * (1 - v / top);
  const every = W < 520 ? 10 : 5;

  function onMove(e) {
    const b = e.currentTarget.ownerSVGElement.getBoundingClientRect();
    setHover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left - pl) / (W - pl - pr)) * (n - 1)))));
  }

  return (
    <div className="area" ref={ref}>
      {W > 0 && (
        <svg>
          <defs>
            {series.map((s, k) => (
              <linearGradient key={s.name} id={`${id}-${k}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={s.color} stopOpacity=".25" />
                <stop offset="1" stopColor={s.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <line x1={pl} x2={W - pr} y1={Y(step * i)} y2={Y(step * i)} stroke="var(--line)" strokeDasharray={i ? '3 4' : undefined} />
              <text x={pl - 8} y={Y(step * i) + 4} textAnchor="end" fontSize="11" fill="var(--mute)">{i ? `₹${(step * i) / 1e5}L` : '0'}</text>
            </g>
          ))}
          {labels.map((l, i) => (i % every === 0 || i === n - 1) && (
            <text key={i} x={X(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--mute)">{l}</text>
          ))}
          {series.map((s, k) => {
            const d = smooth(s.values.map((v, i) => [X(i), Y(v)]));
            return (
              <g key={s.name}>
                <path d={`${d} L${X(n - 1)},${Y(0)} L${X(0)},${Y(0)}Z`} fill={`url(#${id}-${k})`} />
                <path d={d} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinecap="round" />
              </g>
            );
          })}
          {hover !== null && (
            <g>
              <line x1={X(hover)} x2={X(hover)} y1={pt} y2={Y(0)} stroke="var(--mute)" strokeDasharray="3 3" />
              {series.map((s) => <circle key={s.name} cx={X(hover)} cy={Y(s.values[hover])} r="5" fill="var(--card)" stroke={s.color} strokeWidth="2.5" />)}
            </g>
          )}
          <rect x={pl} y="0" width={Math.max(W - pl - pr, 0)} height={H} fill="transparent" onMouseMove={onMove} onMouseLeave={() => setHover(null)} />
        </svg>
      )}
      <div className="tip" style={hover === null ? undefined : { opacity: 1, left: X(hover), top: Y(Math.max(...series.map((s) => s.values[hover]))) }}>
        {hover !== null && (
          <>
            <b>{labels[hover]}</b>
            {series.map((s) => <div key={s.name}><i style={{ background: s.color }} />{s.name} {format(s.values[hover])}</div>)}
          </>
        )}
      </div>
    </div>
  );
}

/** Ring gauge toward a goal, with "still to go" and "needed per day" */
export function Gauge({ done, goal, daysLeft, format }) {
  const id = useId().replaceAll(':', '');
  const r = 80, C = 2 * Math.PI * r, p = Math.min(done / goal, 1), left = Math.max(goal - done, 0);
  return (
    <div className="gauge">
      <div className="gw">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#5b9bff" /><stop offset="1" stopColor="#0b57d0" />
            </linearGradient>
          </defs>
          <circle cx="100" cy="100" r={r} fill="none" stroke="var(--raise)" strokeWidth="18" />
          <circle cx="100" cy="100" r={r} fill="none" stroke={`url(#${id})`} strokeWidth="18" strokeLinecap="round"
            strokeDasharray={`${C * p} ${C}`} transform="rotate(-90 100 100)" />
        </svg>
        <div className="gv"><b className="num">{Math.round(p * 100)}%</b><small>{format(done)} of {format(goal)}</small></div>
      </div>
      <div className="gstats">
        <div><span>Still to go</span><b className="num">{format(left)}</b></div>
        <div><span>Needed per day</span><b className="num">{format(Math.round(left / Math.max(daysLeft, 1)))}</b></div>
      </div>
    </div>
  );
}

/** Vertical bars with the value on top and the person under each bar; the first bar is solid */
export function VBars({ items, color, format }) {
  const m = Math.max(...items.map(([, v]) => v), 1);
  return (
    <>
      <div className="vbars">
        {items.map(([n, v], i) => (
          <div key={n} className={`vb${i === 0 ? ' top' : ''}`} style={{ '--c': color }} title={`${n}: ${format(v)}`}>
            <em className="num">{format(v)}</em>
            <i style={{ height: `${(v / m) * 85}%` }} />
          </div>
        ))}
      </div>
      <div className="vnames">
        {items.map(([n]) => <div key={n}><SolidAvatar name={n} /><span>{n}</span></div>)}
      </div>
    </>
  );
}

/** Ranked leaderboard: gold / silver / bronze rank numbers, avatar, bar, amount */
export function Board({ items, color, format }) {
  const m = Math.max(...items.map(([, v]) => v), 1);
  return (
    <div className="lb">
      {items.map(([n, v], i) => (
        <div key={n} className={`m${i + 1}`}>
          <span className="rk2">{i + 1}</span>
          <SolidAvatar name={n} />
          <span className="nm2">{n}<small><i style={{ width: `${(v / m) * 100}%`, '--c': color }} /></small></span>
          <b className="num">{format(v)}</b>
        </div>
      ))}
    </div>
  );
}

/** Donut with the total in the middle and a legend row per part. items: [[label, value, color]] */
export function Donut({ items, label }) {
  const t = items.reduce((a, [, v]) => a + v, 0);
  const r = 70, C = 2 * Math.PI * r, gap = 4;
  let acc = 0;
  return (
    <div className="dn2">
      <div className="rw">
        <svg viewBox="0 0 170 170" role="img" aria-label={label}>
          {items.map(([n, v, c]) => {
            const L = t ? (v / t) * C : 0, o = acc;
            acc += L;
            return (
              <circle key={n} cx="85" cy="85" r={r} fill="none" stroke={c} strokeWidth="20"
                strokeDasharray={`${Math.max(L - gap, 0)} ${C}`} strokeDashoffset={-o}>
                <title>{`${n}: ${v}`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="cv"><div><b className="num">{t.toLocaleString('en-IN')}</b><small>{label}</small></div></div>
      </div>
      <div className="dlg">
        {items.map(([n, v, c]) => (
          <div key={n}><i style={{ background: c }} /><span>{n}</span><em className="num">{v.toLocaleString('en-IN')}</em><b className="num">{t ? Math.round((v / t) * 100) : 0}%</b></div>
        ))}
      </div>
    </div>
  );
}
