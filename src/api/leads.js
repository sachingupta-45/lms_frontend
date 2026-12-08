import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { keys } from './keys';

/**
 * Personal loan leads.
 *
 * The backend has the tables (lead_masters, lead_personal_loans, lead_allocates, lead_feedbacks)
 * but no endpoints yet, so this module serves the Fintrix prototype's sample leads.
 * When the API lands, only fetchLeads / assignLeads change:
 *
 *   const { data } = await api.get('/leads/personal-loan', { params: filters });  return data.data;
 *   await api.post('/leads/assign', { lead_ids, agent_id });
 *
 * and the page keeps working (filtering can then move server-side: see filterLeads).
 */
export const IS_SAMPLE = true;

export const FEEDBACK = {
  Interested: { tone: 'int', subs: ['Docs pending', 'Callback requested', 'Personal loan inquiry'] },
  'Follow up': { tone: 'fol', subs: ['Callback requested', 'Docs pending'] },
  'Not contactable': { tone: 'not', subs: ['Language barrier', 'Ringing / no answer', 'Switched off'] },
};
export const OCCUPATIONS = ['Salaried', 'Self-employed', 'Self-employed (Dr/CA)'];
export const INCOME_BANDS = [
  ['', 'Any income'],
  ['lt', 'Under ₹50,000'],
  ['mid', '₹50,000 – ₹1,00,000'],
  ['hi', '₹1,00,000 and above'],
];

/** "YYYY-MM-DD HH:MM:SS" for N days before today at the given time */
function at(daysAgo, time) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${ymd} ${time}`;
}

function sampleLeads() {
  const rows = [
    { id: 13774378, fx: 'FX38455749', name: 'Aarav Sharma', city: 'Delhi', mobile: '875770****', occupation: 'Salaried', income: 55000, feedback: 'Interested', sub: 'Docs pending', comment: 'Salary slip uploaded', created: at(0, '14:20:10'), updated: at(0, '15:10:05'), agent: 'Rachit', company: 'Infosys Ltd', loan: 500000 },
    { id: 13774392, fx: 'FX38455812', name: 'Priya Verma', city: 'Noida', mobile: '981142****', occupation: 'Salaried', income: 72000, feedback: 'Follow up', sub: 'Callback requested', comment: 'Callback at 6 PM', created: at(0, '12:45:30'), updated: at(0, '13:05:18'), agent: 'Neha', company: 'HCL Technologies', loan: 800000 },
    { id: 13774405, fx: 'FX38455904', name: 'Rohan Mehta', city: 'Gurugram', mobile: '997108****', occupation: 'Self-employed', income: 95000, feedback: 'Interested', sub: 'Callback requested', comment: 'ITR verified', created: at(1, '16:12:44'), updated: at(1, '17:00:12'), agent: 'Rachit', company: 'Mehta Traders', loan: 1200000 },
    { id: 13774419, fx: 'FX38455988', name: 'Sneha Kapoor', city: 'Mumbai', mobile: '982045****', occupation: 'Self-employed (Dr/CA)', income: 140000, feedback: 'Not contactable', sub: 'Language barrier', comment: 'Retry tomorrow morning', created: at(1, '11:08:19'), updated: at(1, '11:30:40'), agent: 'Amit', company: '', loan: 1500000 },
    { id: 13774432, fx: 'FX38456015', name: 'Vikram Singh', city: 'Bengaluru', mobile: '989112****', occupation: 'Salaried', income: 42000, feedback: 'Follow up', sub: 'Docs pending', comment: 'Bank statement pending', created: at(4, '10:15:08'), updated: at(4, '10:42:50'), agent: 'Neha', company: 'Wipro', loan: 300000 },
  ];
  return rows.map((l) => ({
    ...l,
    history: [
      { at: l.updated, agent: l.agent, feedback: l.feedback, sub: l.sub, comment: l.comment },
      { at: l.created, agent: l.agent, feedback: 'Not contactable', sub: 'Ringing / no answer', comment: 'First outbound attempt via dialer' },
    ],
  }));
}

async function fetchLeads() {
  return sampleLeads();
}

export function useLeads() {
  return useQuery({ queryKey: keys.leads.personalLoan, queryFn: fetchLeads, staleTime: Infinity });
}

/** Assign or reassign leads to an agent. Sample mode: updates the cached rows only. */
export function useAssignLeads() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadIds, agent }) => ({ leadIds, agent }),
    onSuccess: ({ leadIds, agent }) => {
      const ids = new Set(leadIds);
      qc.setQueryData(keys.leads.personalLoan, (rows = []) => rows.map((l) => (ids.has(l.id) ? { ...l, agent: agent.username } : l)));
    },
  });
}

/* ---------- filtering (client-side until the API filters) ---------- */

export const DEFAULT_FILTERS = { fb: '', occ: '', date: 'all', from: '', to: '', sub: '', inc: '', city: '', q: '', sort: 'new' };
export const DATE_PRESETS = [['all', 'All dates'], ['today', 'Today'], ['yday', 'Yesterday'], ['7d', 'Last 7 days'], ['custom', 'Custom']];

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function dayOffset(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return ymd(d);
}

function inDate(lead, f) {
  const d = lead.created.slice(0, 10);
  if (f.date === 'today') return d === dayOffset(0);
  if (f.date === 'yday') return d === dayOffset(-1);
  if (f.date === '7d') return d > dayOffset(-7) && d <= dayOffset(0);
  if (f.date === 'custom') return (!f.from || d >= f.from) && (!f.to || d <= f.to);
  return true;
}

function inIncome(v, band) {
  if (!band) return true;
  if (band === 'lt') return v < 50000;
  if (band === 'mid') return v >= 50000 && v < 100000;
  return v >= 100000;
}

export function filterLeads(leads, f) {
  const q = f.q.trim().toLowerCase();
  const rows = leads.filter(
    (l) =>
      (!f.fb || l.feedback === f.fb) &&
      (!f.occ || l.occupation === f.occ) &&
      (!f.sub || l.sub === f.sub) &&
      (!f.city || l.city === f.city) &&
      inIncome(l.income, f.inc) &&
      inDate(l, f) &&
      (!q || `${l.name} ${l.fx} ${l.city} ${l.id}`.toLowerCase().includes(q)),
  );
  const by = {
    new: (a, b) => b.created.localeCompare(a.created),
    old: (a, b) => a.created.localeCompare(b.created),
    inc: (a, b) => b.income - a.income,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  return rows.sort(by[f.sort] ?? by.new);
}

/** Filters set in the drawer only (not visible in the quick bar) */
export const drawerOnlyCount = (f) => [f.sub, f.inc, f.city].filter(Boolean).length;
export const anyFilter = (f) => Object.keys(DEFAULT_FILTERS).some((k) => k !== 'sort' && f[k] !== DEFAULT_FILTERS[k]);
