import { useSearchParams } from 'react-router';
import { AGENTS, AGENT_PERIODS, IS_SAMPLE, TEAM_LEAD, getAgentPerformance, hm, ms } from '../api/performance';
import { Bars, RankList } from '../components/Charts';
import Icon from '../components/Icon';
import { Avatar, PageHeader } from '../components/ui';
import { inr } from '../lib/format';

/**
 * My Team Performance > Agent Performance: one agent's calls, talktime, follow ups and money
 * over a period, talktime by hour, where they rank in the team, and a day-wise table.
 * Agent, period and chart metric live in the URL (?agent=Neha&period=week&metric=calls),
 * so Team Summary can link straight to an agent. Sample data (see api/performance.js).
 */
export default function AgentPerformancePage() {
  const [params, setParams] = useSearchParams();
  const agent = AGENTS.includes(params.get('agent')) ? params.get('agent') : AGENTS[0];
  const period = AGENT_PERIODS.some(([v]) => v === params.get('period')) ? params.get('period') : 'today';
  const metric = params.get('metric') === 'calls' ? 'calls' : 'talk';
  const set = (patch) => setParams({ agent, period, metric, ...patch }, { replace: true });

  const p = getAgentPerformance(agent, period);
  const s = p.stats;
  const periodLabel = AGENT_PERIODS.find(([v]) => v === period)[1];
  const hours = p.byHour.map((h) => ({ label: h.label, value: metric === 'talk' ? h.talk : h.calls }));
  const total = hours.reduce((a, h) => a + h.value, 0);
  const busiest = hours.reduce((b, h) => (h.value > b.value ? h : b), hours[0]);
  const fmt = metric === 'talk' ? (v) => `${Math.round(v)}m` : (v) => String(Math.round(v));

  const stats = [
    { label: 'Calls / connected', value: `${s.calls} / ${s.connected}`, sub: `${Math.round((s.connected / s.calls) * 100)}% connected` },
    { label: 'Total talktime', value: hm(s.talk), sub: `Avg ${ms(s.talk / Math.max(s.connected, 1))} per call` },
    { label: 'Follow ups', value: s.followUps, sub: `Appointments: ${s.appointments}` },
    { label: 'Disbursed', value: inr(s.disbursedAmount), sub: `${s.disbursedCases} ${s.disbursedCases === 1 ? 'case' : 'cases'} · ${inr(s.approvedAmount)} approved` },
  ];

  return (
    <>
      <PageHeader title="Agent performance" lede={`Calls, talktime and conversions for agents reporting to ${TEAM_LEAD}`}>
        <select className="sel" value={agent} onChange={(e) => set({ agent: e.target.value })} aria-label="Agent">
          {AGENTS.map((a) => <option key={a}>{a}</option>)}
        </select>
      </PageHeader>

      {IS_SAMPLE && (
        <div className="banner info" style={{ marginBottom: 16 }}>
          <Icon name="info" /><span>Sample figures. The performance API isn't built yet</span>
        </div>
      )}

      <div className="card agent-head">
        <div className="who">
          <Avatar name={agent} size={44} />
          <div><b>{agent} <span className="pill p-cnt">Agent</span></b><small>Reports to {TEAM_LEAD} (Team Leader) · {periodLabel}</small></div>
        </div>
        <div className="seg" role="group" aria-label="Period">
          {AGENT_PERIODS.map(([v, t]) => <button key={v} aria-pressed={period === v} onClick={() => set({ period: v })}>{t}</button>)}
        </div>
      </div>

      <div className="stats">
        {stats.map((x) => (
          <div className="stat" key={x.label}><span>{x.label}</span><b>{x.value}</b><small>{x.sub}</small></div>
        ))}
      </div>

      <div className="grid2">
        <div className="card panel">
          <div className="ch">
            <div>
              <h3>{metric === 'talk' ? 'Talktime' : 'Calls'} by hour</h3>
              <p>Total {metric === 'talk' ? hm(total) : `${total} calls`} · busiest at {busiest.label}</p>
            </div>
            <div className="seg" role="group" aria-label="Metric">
              <button aria-pressed={metric === 'talk'} onClick={() => set({ metric: 'talk' })}>Talktime</button>
              <button aria-pressed={metric === 'calls'} onClick={() => set({ metric: 'calls' })}>Calls</button>
            </div>
          </div>
          <Bars items={hours} format={fmt} />
        </div>
        <div className="card panel">
          <div className="ch"><div><h3>Team talktime</h3><p>Same period, all agents under {TEAM_LEAD}</p></div></div>
          <RankList items={p.team} format={hm} highlight={agent} />
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="toolbar"><h2>Day-wise breakdown <span className="count">{p.days.length} {p.days.length === 1 ? 'day' : 'days'}</span></h2></div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th><th className="r">Talktime</th><th className="r">Calls</th><th className="r">Connected</th><th className="r">Follow ups</th>
                <th className="r">Appointments</th><th className="r">Approved cases</th><th className="r">Approved amount</th><th className="r">Disbursed cases</th><th className="r">Disbursed amount</th>
              </tr>
            </thead>
            <tbody>
              {p.days.map((d) => (
                <tr key={d.date}>
                  <td>{d.date}</td><td className="r num">{hm(d.talk)}</td><td className="r num">{d.calls}</td><td className="r num">{d.connected}</td>
                  <td className="r num">{d.followUps}</td><td className="r num">{d.appointments}</td><td className="r num">{d.approvedCases}</td>
                  <td className="r num">{inr(d.approvedAmount)}</td><td className="r num">{d.disbursedCases}</td><td className="r num">{inr(d.disbursedAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
