import { Link } from 'react-router';
import { IS_SAMPLE, TEAM_LEAD, getTeamSummary, hm } from '../api/performance';
import Icon from '../components/Icon';
import { Avatar, PageHeader } from '../components/ui';
import { inr } from '../lib/format';

/**
 * My Team Performance > Team Summary: every agent under the team lead, today, in one table.
 * "View" opens that agent on Agent Performance. Sample data (see api/performance.js).
 */
export default function TeamSummaryPage() {
  const rows = getTeamSummary();
  const totals = rows.reduce((t, r) => ({
    calls: t.calls + r.calls, connected: t.connected + r.connected, talk: t.talk + r.talk,
    followUps: t.followUps + r.followUps, approved: t.approved + r.approved, disbursed: t.disbursed + r.disbursed,
  }), { calls: 0, connected: 0, talk: 0, followUps: 0, approved: 0, disbursed: 0 });

  return (
    <>
      <PageHeader title="Team summary" lede={`${TEAM_LEAD}'s team, today`} />

      {IS_SAMPLE && (
        <div className="banner info" style={{ marginBottom: 16 }}>
          <Icon name="info" /><span>Sample figures. The performance API isn't built yet</span>
        </div>
      )}

      <div className="card">
        <div className="toolbar"><h2>Agents <span className="count">{rows.length}</span></h2></div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Agent</th><th className="r">Calls</th><th className="r">Connected</th><th className="r">Talktime</th>
                <th className="r">Follow ups</th><th className="r">Approved</th><th className="r">Disbursed</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td><div className="who"><Avatar name={r.name} /><b>{r.name}</b></div></td>
                  <td className="r num">{r.calls}</td>
                  <td className="r num">{r.connected} <span className="meta">({Math.round((r.connected / r.calls) * 100)}%)</span></td>
                  <td className="r num">{hm(r.talk)}</td>
                  <td className="r num">{r.followUps}</td>
                  <td className="r num">{inr(r.approved)}</td>
                  <td className="r num">{inr(r.disbursed)}</td>
                  <td className="r"><Link className="btn" to={`/performance/agents?agent=${encodeURIComponent(r.name)}`}>View</Link></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td><b>Team total</b></td>
                <td className="r num">{totals.calls}</td>
                <td className="r num">{totals.connected} <span className="meta">({Math.round((totals.connected / totals.calls) * 100)}%)</span></td>
                <td className="r num">{hm(totals.talk)}</td>
                <td className="r num">{totals.followUps}</td>
                <td className="r num">{inr(totals.approved)}</td>
                <td className="r num">{inr(totals.disbursed)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  );
}
