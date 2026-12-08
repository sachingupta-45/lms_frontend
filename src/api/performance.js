/**
 * Sales performance: the main Dashboard, Agent Performance, Team Summary and Appointment Leads.
 *
 * The backend has no endpoints for these yet, so this module serves the sample figures from the
 * Fintrix prototype ("Fintrix Sales CRM.html"). Pages read only what these functions return, so
 * when the API lands each function becomes one request (for example
 * GET /performance/dashboard?period=month) and the pages keep working.
 */
export const IS_SAMPLE = true;

/* ---------- shared ---------- */

/** ₹4.7L, ₹1.8 Cr, ₹42,000: the prototype's short money format */
export function lakh(v) {
  if (v >= 1e7) return `₹${(v / 1e7).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 1 })}L`;
  return `₹${Math.round(v).toLocaleString('en-IN')}`;
}

/** 138 minutes -> "2h 18m" */
export function hm(min) {
  const m = Math.round(min);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

/** 4.76 minutes -> "4m 46s" */
export function ms(min) {
  return `${Math.floor(min)}m ${String(Math.round((min % 1) * 60)).padStart(2, '0')}s`;
}

/* ---------- main dashboard ---------- */

export const DASH_PERIODS = [['today', 'Today'], ['yday', 'Yesterday'], ['month', 'This month']];
const DASH_SCALE = { today: 0.06, yday: 0.05, month: 1 };

const APPROVED_BY_AGENT = [['Riya', 4700000], ['Rishabh Kumar', 4250000], ['Md Wasim', 4050000], ['Indu', 3700000], ['Arman Ansari', 3650000]];
const DISBURSED_BY_AGENT = [['Md Wasim', 3900000], ['Indu', 3700000], ['Arman Ansari', 3700000], ['Shiwani', 3450000], ['Rituraj Bhardwaj', 3200000]];
const BEFORE_CALL = [['Fresh lead', 188], ['Callback requested', 104], ['Follow-up scheduled', 72], ['Not contacted', 56]];
const AFTER_CALL = [['Interested / docs pending', 136], ['Appointment fixed', 96], ['Not contactable / RNR', 88], ['Not interested / ineligible', 80]];
const MONTH_TARGET = 30000000; // ₹3 Cr disbursed
const TREND_DAYS = 30;

/** A smooth, repeatable daily shape (no randomness, so the chart doesn't jump between renders) */
const slow = (n, seed, a) => Array.from({ length: n }, (_, i) => 1 + a * Math.sin(i * 0.42 + seed) + a * 0.5 * Math.sin(i * 0.21 + seed * 3) + 0.06 * Math.cos(i * 1.3 + seed));
const spread = (shape, total) => {
  const s = shape.reduce((x, y) => x + y, 0);
  return shape.map((v) => Math.round((v / s) * total / 1000) * 1000);
};
const sum = (list) => list.reduce((a, [, v]) => a + v, 0);

export function getDashboard(period) {
  const k = DASH_SCALE[period];
  const today = new Date();
  const days = today.getDate(); // 1..today of this month
  const approvedMonth = sum(APPROVED_BY_AGENT);
  const disbursedMonth = sum(DISBURSED_BY_AGENT);
  const daysLeft = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - days;

  return {
    kpis: [
      { label: 'Follow ups', value: Math.round(184 * k).toLocaleString('en-IN'), change: 12 },
      { label: 'Appointments', value: Math.round(96 * k).toLocaleString('en-IN'), change: 8 },
      { label: 'Bank added', value: Math.round(41 * k).toLocaleString('en-IN'), change: -4 },
      { label: 'Approved', value: lakh(approvedMonth * k), sub: `${Math.round(38 * k)} cases`, change: 18 },
      { label: 'Disbursed', value: lakh(disbursedMonth * k), sub: `${Math.round(27 * k)} cases`, change: 9 },
    ],
    followUps: { missed: 3, upcoming: 8 },
    // Always the last 30 days, so early in a month the chart isn't a few dots
    trend: {
      label: 'Daily, last 30 days',
      days: Array.from({ length: TREND_DAYS }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() - (TREND_DAYS - 1 - i));
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      }),
      approved: spread(slow(TREND_DAYS, 1, 0.3), approvedMonth),
      disbursed: spread(slow(TREND_DAYS, 2.4, 0.32), disbursedMonth),
    },
    target: { done: disbursedMonth, goal: MONTH_TARGET, daysLeft: Math.max(daysLeft, 1) },
    approvedByAgent: APPROVED_BY_AGENT.map(([n, v]) => [n, v * k]),
    disbursedByAgent: DISBURSED_BY_AGENT.map(([n, v]) => [n, v * k]),
    beforeCall: BEFORE_CALL.map(([n, v]) => [n, Math.round(v * k)]),
    afterCall: AFTER_CALL.map(([n, v]) => [n, Math.round(v * k)]),
  };
}

/* ---------- agents (performance + summary) ---------- */

export const TEAM_LEAD = 'Kapil';
export const AGENTS = ['Rachit', 'Neha', 'Amit', 'Sana'];
export const AGENT_PERIODS = [['today', 'Today'], ['yday', 'Yesterday'], ['week', 'Last week'], ['month', 'Last month']];
const AGENT_SCALE = { today: 1, yday: 1.1, week: 5.6, month: 23 };

// c calls, k connected, m talktime (min), f follow ups, ap appointments,
// ac/aa approved cases/amount, dc/da disbursed cases/amount, h talktime by 2-hour slot
const BASE = {
  Rachit: { c: 42, k: 29, m: 138, f: 9, ap: 4, ac: 1, aa: 450000, dc: 1, da: 320000, h: [24, 41, 33, 40] },
  Neha: { c: 51, k: 33, m: 152, f: 12, ap: 5, ac: 2, aa: 780000, dc: 1, da: 410000, h: [30, 44, 38, 40] },
  Amit: { c: 36, k: 21, m: 97, f: 6, ap: 2, ac: 1, aa: 350000, dc: 0, da: 0, h: [18, 29, 26, 24] },
  Sana: { c: 47, k: 27, m: 121, f: 8, ap: 3, ac: 1, aa: 500000, dc: 1, da: 250000, h: [22, 37, 31, 31] },
};
const HOURS = ['10 AM', '12 PM', '2 PM', '4 PM'];

/** One agent over a period: stats, talktime/calls by hour, team ranking and day-wise rows */
export function getAgentPerformance(agent, period) {
  const b = BASE[agent] ?? BASE[AGENTS[0]];
  const x = AGENT_SCALE[period];
  const v = (key) => Math.round(b[key] * x);
  const dayFactors = [1, 0.86, 0.93, 1.08, 0.71];
  const dayCount = period === 'today' || period === 'yday' ? 1 : 5;
  const start = period === 'yday' ? 1 : 0;

  return {
    stats: {
      calls: v('c'), connected: v('k'), talk: v('m'), followUps: v('f'), appointments: v('ap'),
      approvedCases: v('ac'), approvedAmount: v('aa'), disbursedCases: v('dc'), disbursedAmount: v('da'),
    },
    byHour: HOURS.map((label, i) => ({ label, talk: Math.round(b.h[i] * x), calls: Math.round((b.h[i] / 3.3) * x) })),
    team: AGENTS.map((n) => [n, Math.round(BASE[n].m * x)]).sort((p, q) => q[1] - p[1]),
    days: Array.from({ length: dayCount }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (start + i));
      const f = dayFactors[start + i];
      const r = (key) => Math.round(b[key] * f);
      return {
        date: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
        talk: r('m'), calls: r('c'), connected: r('k'), followUps: r('f'), appointments: r('ap'),
        approvedCases: r('ac'), approvedAmount: Math.round((b.aa * f) / 10000) * 10000,
        disbursedCases: r('dc'), disbursedAmount: Math.round((b.da * f) / 10000) * 10000,
      };
    }),
  };
}

/** Every agent under the team lead, today */
export function getTeamSummary() {
  return AGENTS.map((name) => {
    const b = BASE[name];
    return { name, calls: b.c, connected: b.k, talk: b.m, followUps: b.f, appointments: b.ap, approved: b.aa, disbursed: b.da };
  });
}

/* ---------- appointment leads ---------- */

export const APPT_STATUS = {
  Scheduled: 'acc',
  Completed: 'int',
  Missed: 'not',
  Rescheduled: 'fol',
};

/** "YYYY-MM-DDTHH:MM" N days from today */
function slot(daysFromToday, time) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${ymd}T${time}`;
}

export function getAppointments() {
  return [
    { id: 13774378, fx: 'FX38455749', name: 'Aarav Sharma', city: 'Delhi', mobile: '875770****', at: slot(0, '11:30'), mode: 'Branch visit', agent: 'Rachit', status: 'Completed', loan: 500000 },
    { id: 13774405, fx: 'FX38455904', name: 'Rohan Mehta', city: 'Gurugram', mobile: '997108****', at: slot(0, '16:00'), mode: 'Doorstep', agent: 'Rachit', status: 'Scheduled', loan: 1200000 },
    { id: 13774392, fx: 'FX38455812', name: 'Priya Verma', city: 'Noida', mobile: '981142****', at: slot(0, '18:00'), mode: 'Video call', agent: 'Neha', status: 'Scheduled', loan: 800000 },
    { id: 13774451, fx: 'FX38456102', name: 'Kavya Iyer', city: 'Chennai', mobile: '944012****', at: slot(-1, '15:30'), mode: 'Branch visit', agent: 'Sana', status: 'Missed', loan: 650000 },
    { id: 13774463, fx: 'FX38456140', name: 'Arjun Nair', city: 'Kochi', mobile: '902233****', at: slot(1, '10:30'), mode: 'Doorstep', agent: 'Amit', status: 'Rescheduled', loan: 400000 },
    { id: 13774470, fx: 'FX38456177', name: 'Meera Joshi', city: 'Pune', mobile: '976540****', at: slot(2, '12:00'), mode: 'Video call', agent: 'Neha', status: 'Scheduled', loan: 950000 },
    { id: 13774212, fx: 'FX38455120', name: 'Vikram Singh', city: 'Jaipur', mobile: '941455****', at: slot(-9, '11:00'), mode: 'Branch visit', agent: 'Amit', status: 'Completed', loan: 750000 },
    { id: 13774236, fx: 'FX38455188', name: 'Sneha Kulkarni', city: 'Pune', mobile: '982290****', at: slot(-7, '14:30'), mode: 'Video call', agent: 'Neha', status: 'Completed', loan: 300000 },
    { id: 13774251, fx: 'FX38455230', name: 'Farhan Qureshi', city: 'Lucknow', mobile: '983910****', at: slot(-7, '17:00'), mode: 'Doorstep', agent: 'Sana', status: 'Missed', loan: 1500000 },
    { id: 13774288, fx: 'FX38455301', name: 'Ananya Rao', city: 'Bengaluru', mobile: '990078****', at: slot(-4, '10:00'), mode: 'Branch visit', agent: 'Rachit', status: 'Completed', loan: 2000000 },
    { id: 13774302, fx: 'FX38455347', name: 'Harsh Agarwal', city: 'Kolkata', mobile: '983001****', at: slot(-3, '12:30'), mode: 'Video call', agent: 'Amit', status: 'Completed', loan: 550000 },
    { id: 13774318, fx: 'FX38455390', name: 'Divya Menon', city: 'Kochi', mobile: '944721****', at: slot(-3, '16:30'), mode: 'Doorstep', agent: 'Sana', status: 'Rescheduled', loan: 420000 },
    { id: 13774333, fx: 'FX38455421', name: 'Kunal Bansal', city: 'Chandigarh', mobile: '981530****', at: slot(-2, '11:30'), mode: 'Branch visit', agent: 'Neha', status: 'Missed', loan: 680000 },
    { id: 13774480, fx: 'FX38456203', name: 'Ishita Ghosh', city: 'Kolkata', mobile: '983122****', at: slot(2, '15:00'), mode: 'Branch visit', agent: 'Rachit', status: 'Scheduled', loan: 1100000 },
    { id: 13774494, fx: 'FX38456240', name: 'Siddharth Jain', city: 'Indore', mobile: '942511****', at: slot(2, '17:30'), mode: 'Doorstep', agent: 'Amit', status: 'Scheduled', loan: 350000 },
    { id: 13774502, fx: 'FX38456266', name: 'Pooja Reddy', city: 'Hyderabad', mobile: '970104****', at: slot(2, '18:30'), mode: 'Video call', agent: 'Sana', status: 'Scheduled', loan: 900000 },
    { id: 13774515, fx: 'FX38456291', name: 'Nikhil Patil', city: 'Mumbai', mobile: '982011****', at: slot(4, '11:00'), mode: 'Branch visit', agent: 'Neha', status: 'Scheduled', loan: 2500000 },
    { id: 13774533, fx: 'FX38456320', name: 'Tanvi Shah', city: 'Ahmedabad', mobile: '942800****', at: slot(7, '13:00'), mode: 'Video call', agent: 'Rachit', status: 'Scheduled', loan: 600000 },
    { id: 13774547, fx: 'FX38456355', name: 'Rahul Bhatia', city: 'Delhi', mobile: '981004****', at: slot(9, '16:00'), mode: 'Doorstep', agent: 'Amit', status: 'Scheduled', loan: 1300000 },
    { id: 13774561, fx: 'FX38456389', name: 'Aditi Saxena', city: 'Noida', mobile: '971770****', at: slot(12, '12:00'), mode: 'Branch visit', agent: 'Neha', status: 'Scheduled', loan: 450000 },
  ];
}
