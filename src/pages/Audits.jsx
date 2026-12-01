import { useState } from 'react';
import { PageHead } from '../ui';
import { budgetOf, fmt, fmtDate } from '../b1';
import ActionDialog from '../components/ActionDialog';

export default function Audits({ me, roles, projects, reload, flash }) {
  const [dlg, setDlg] = useState(null);
  const rows = projects.filter((p) => p.Step >= 12 && p.Classification === 'Capitalization' && (p.FinalCost ?? budgetOf(p)) > 75000)
    .sort((a, b) => String(a.AuditDue).localeCompare(String(b.AuditDue)));
  const canRecord = roles.includes('Accounting');

  return (
    <div className="page">
      <PageHead kicker="§6.7 · Capitalization projects over $75,000" title="Post-closing audit"
        intro="Within one year of closure, confirm whether the investment met its objectives, and carry what was learned into future estimates." />
      <div className="table-wrap"><table className="table" style={{ minWidth: 680 }}>
        <thead><tr><th>Project</th><th>Closed</th><th className="num">Final cost</th><th>Audit due</th><th>Status</th><th /></tr></thead>
        <tbody>
          {!rows.length && <tr><td colSpan={6} className="muted" style={{ fontStyle: 'italic' }}>No closed capitalization projects over $75,000 yet.</td></tr>}
          {rows.map((p) => (
            <tr key={p.itemId}>
              <td><div className="row-meta">{p.ProjectNo}</div><div className="h-name" style={{ fontSize: 16 }}>{p.Title}</div></td>
              <td className="tnum" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{fmtDate(p.ClosedOn)}</td>
              <td className="num">{fmt(p.FinalCost ?? budgetOf(p))}</td>
              <td className="tnum" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{fmtDate(p.AuditDue)}</td>
              <td><span className={`tag ${p.AuditStatus === 'Completed' ? 'tag-neutral' : 'tag-accent'}`}>{p.AuditStatus}</span>{p.AuditFinding && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{p.AuditFinding}</div>}</td>
              <td className="num">{canRecord && p.AuditStatus === 'Scheduled' ? <button className="btn btn-primary" onClick={() => setDlg(p)}>Record</button> : <a className="btn btn-ghost" href={`#/p/${p.itemId}`}>Open</a>}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {dlg && <ActionDialog kind="audit" p={dlg} me={me} onClose={() => setDlg(null)} onDone={(m) => { setDlg(null); flash(m); reload(); }} />}
    </div>
  );
}
