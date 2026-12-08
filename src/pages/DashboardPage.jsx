import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { DASH_PERIODS, IS_SAMPLE, getDashboard, lakh } from '../api/performance';
import { AreaChart, Board, Donut, Gauge, Spark, VBars } from '../components/DashCharts';

/**
 * Dashboard: the Fintrix prototype's "Performance dashboard" (Fintrix Sales CRM.html #dashboard),
 * same layout and charts: KPI cards with sparklines, the follow-up queue, approvals vs disbursements,
 * the monthly target gauge, agent bars and leaderboard, and before / after call donuts.
 * Sample data until the performance API exists (see api/performance.js).
 * Needs dashboard.view; staff without it land on their profile.
 */

// Prototype colours
const BLUE = '#0b57d0', TEAL = '#0f9f8f', AMBER = '#f59e0b', CYAN = '#0891b2', GREEN = '#16a34a', RED = '#e5484d', SLATE = '#94a3b8';

// Prototype line icons (24x24, stroke)
const IC = {
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
  cal: <><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  bank: <path d="M3 10 12 4l9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18" />,
  rupee: <path d="M7 5h10M7 9h10M7 5c6 0 6 8 0 8l7 7" />,
  card: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /></>,
  timer: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></>,
  alert: <><path d="M12 8v5M12 16.5v.5" /><circle cx="12" cy="12" r="9" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  grid: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
};
const Tile = ({ icon, color, sm }) => (
  <span className={`tile${sm ? ' sm' : ''}`} style={{ '--h': color }}><svg viewBox="0 0 24 24">{IC[icon]}</svg></span>
);

/** The prototype's sparkline shape: repeatable waves, one per card */
const wave = (n, seed, amp) => Array.from({ length: n }, (_, i) => 10 * (1 + amp * Math.sin(i * 1.7 + seed) + amp * 0.6 * Math.cos(i * 0.9 + seed * 2)));

const KPI_LOOK = [
  { icon: 'phone', color: BLUE },
  { icon: 'cal', color: AMBER },
  { icon: 'bank', color: CYAN },
  { icon: 'rupee', color: GREEN },
  { icon: 'card', color: TEAL },
];

export default function DashboardPage() {
  const { can } = useAuth();
  const [period, setPeriod] = useState('month');

  if (!can('dashboard.view')) return <Navigate to="/profile" replace />;

  const d = getDashboard(period);
  const series = [
    { name: 'Approved', color: BLUE, values: d.trend.approved },
    { name: 'Disbursed', color: TEAL, values: d.trend.disbursed },
  ];
  const followUps = '/leads/personal-loan?fb=Follow+up';

  return (
    <div className="pd">
      <div className="ph">
        <div className="pt">
          <Tile icon="grid" color={BLUE} />
          <div><h1>Performance dashboard</h1><p className="lede">Your team's follow-ups, approvals and disbursements</p></div>
        </div>
        <div className="seg" role="group" aria-label="Period">
          {DASH_PERIODS.map(([v, t]) => <button key={v} aria-pressed={period === v} onClick={() => setPeriod(v)}>{t}</button>)}
        </div>
      </div>

      <div className="kpis">
        {d.kpis.map((k, i) => (
          <div className="card kpi2" key={k.label}>
            <div className="top"><Tile icon={KPI_LOOK[i].icon} color={KPI_LOOK[i].color} sm /><span>{k.label}</span></div>
            <b className="num">{k.value}</b>
            <div className="sub">
              <span className={`delta ${k.change >= 0 ? 'up' : 'dn'}`}>{k.change >= 0 ? '↑' : '↓'} {Math.abs(k.change)}%</span>
              {k.sub ?? 'vs last month'}
            </div>
            <Spark values={wave(12, i + 1, i > 2 ? 0.35 : 0.3)} color={KPI_LOOK[i].color} />
          </div>
        ))}
      </div>

      <div className="card alerts2">
        <div className="at"><Tile icon="timer" color={RED} sm /><div><b>Follow-up queue</b><small>Calls your team promised customers today</small></div></div>
        <Link className="qbtn" to={followUps}><Tile icon="alert" color={RED} sm /><span><b className="num">{d.followUps.missed}</b><small>Missed today</small></span></Link>
        <Link className="qbtn" to={followUps}><Tile icon="clock" color={GREEN} sm /><span><b className="num">{d.followUps.upcoming}</b><small>Upcoming today</small></span></Link>
      </div>

      <div className="dg">
        <div className="card panel">
          <div className="ch">
            <div><h3>Approvals vs disbursements</h3><p>{d.trend.label}</p></div>
            <div className="legend" style={{ marginLeft: 'auto' }}>
              {series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}
            </div>
          </div>
          <AreaChart labels={d.trend.days} series={series} format={lakh} />
        </div>
        <div className="card panel">
          <div className="ch"><div><h3>Monthly target</h3><p>Disbursed against {lakh(d.target.goal)} goal</p></div></div>
          <Gauge done={d.target.done} goal={d.target.goal} daysLeft={d.target.daysLeft} format={lakh} />
        </div>
      </div>

      <div className="two-up">
        <div className="card panel">
          <div className="ch"><div><h3>Approvals by agent</h3><p>Top agents by sanctioned amount</p></div></div>
          <VBars items={d.approvedByAgent} color={BLUE} format={lakh} />
        </div>
        <div className="card panel">
          <div className="ch"><div><h3>Disbursement leaderboard</h3><p>Net disbursed loan value</p></div></div>
          <Board items={d.disbursedByAgent} color={TEAL} format={lakh} />
        </div>
        <div className="card panel">
          <div className="ch"><div><h3>Disposition before call</h3><p>Lead queue before dialer outreach</p></div></div>
          <Donut label="Total leads" items={d.beforeCall.map(([n, v], i) => [n, v, [BLUE, AMBER, TEAL, SLATE][i]])} />
        </div>
        <div className="card panel">
          <div className="ch"><div><h3>Disposition after call</h3><p>Outcome after the conversation</p></div></div>
          <Donut label="Disposed" items={d.afterCall.map(([n, v], i) => [n, v, [GREEN, BLUE, SLATE, RED][i]])} />
        </div>
      </div>

      {IS_SAMPLE && <p className="note">Sample data. The performance API isn't built yet</p>}
    </div>
  );
}
