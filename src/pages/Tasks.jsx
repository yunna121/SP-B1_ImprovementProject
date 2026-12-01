import { useState } from 'react';
import { PageHead } from '../ui';
import { budgetOf, fmt, fmtDate, payback } from '../b1';
import ActionDialog from '../components/ActionDialog';

const INTRO = {
  Originator: 'Drafts to finish, monthly progress reports and B-4 closings for projects you originated.',
  Approver: 'Proposals routed to you for signature, urgent ones first. Your approval is recorded with your Microsoft identity.',
  Accounting: 'Projects to register in AS/400 and CIP, CIP closings after B-4 approval, and post-closing audits.',
};

export default function Tasks({ me, roles, tasks, reload, flash }) {
  const [dlg, setDlg] = useState(null);
  const sorted = [...tasks].sort((a, b) => (b.p.Urgent ? 1 : 0) - (a.p.Urgent ? 1 : 0));
  return (
    <div className="page narrow">
      <PageHead kicker={roles.join(' · ')} title="Awaiting me" intro={roles.map((r) => INTRO[r]).join(' ')} />
      <div className="list">
        {!sorted.length && <p style={{ margin: 0, padding: 'var(--space-4) 0', fontStyle: 'italic' }}>You’re all caught up.</p>}
        {sorted.map(({ p, task }) => {
          const b = budgetOf(p);
          return (
            <div key={p.itemId} className="list-row" style={{ padding: 'var(--space-4) 0' }}>
              <div className="col gap-4">
                <span className="row-meta">{p.ProjectNo} · {p.Plant} · from {p.OriginatorName}</span>
                <span className="row-title" style={{ fontSize: 20 }}>{p.Title}</span>
                <span className="row gap-8 wrap"><span className="tag tag-accent">{task.action}</span>{p.Urgent && <span className="tag tag-outline">Urgent · expedite</span>}</span>
              </div>
              <div className="col tnum" style={{ fontSize: 13, gap: 2 }}>
                <span>{fmt(b)} · payback {payback(b, p.CostSavingsMonthly, p.OperatingCostYearly, p.DepreciationYears)} yrs</span>
                <span className="muted">Waiting since {fmtDate(p.WaitingSince || p.Modified)}</span>
              </div>
              <div className="row gap-8 wrap" style={{ justifyContent: 'flex-end' }}>
                <a className="btn btn-secondary" href={`#/p/${p.itemId}`}>Review</a>
                {task.kind === 'approve' && <button className="btn btn-primary" onClick={() => setDlg(p)}>Approve</button>}
              </div>
            </div>
          );
        })}
      </div>
      {dlg && <ActionDialog kind="approve" p={dlg} me={me} onClose={() => setDlg(null)} onDone={(m) => { setDlg(null); flash(m); reload(); }} />}
    </div>
  );
}
