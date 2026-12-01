import { PageHead } from '../ui';
import Flow from '../components/Flow';

const WHO = [
  ['Initiator', 'Enters info and creates the B-1 and associated forms', 'Own plant'],
  ['Plant Manager', 'Reviews first; after Safety & Environmental release, sends to GM / VP', 'Own plant'],
  ['Safety Team', 'Reviews and releases back to Plant Manager', 'All plants'],
  ['Environmental Team', 'Reviews and releases back to Plant Manager', 'All plants'],
  ['GM / VP', 'Approves', '—'],
  ['Division Office', 'Approves up to $1 Million', '—'],
  ['Dr. Young', 'Approves anything over $1 Million', '—'],
];
const NOTICES = [
  ['Plant Manager approves', 'Safety & Environmental receive notice to review'],
  ['Safety & Environmental release', 'Plant Manager'],
  ['Each approval', 'Next approver'],
];

export default function FlowPage() {
  return (
    <div className="page">
      <PageHead kicker="Improvement Project (B-1) · Management of Change" title="Approval flow"
        intro="Before going on to Division Office, Safety and Environmental receive notice to review — and if OK, release back to the Plant Manager." />
      <div className="flow-page">
        <Flow />
        <div className="col" style={{ gap: 'var(--space-6)' }}>
          <section className="col gap-8">
            <h3 style={{ fontSize: 20, margin: 0 }}>Who does what</h3>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Role</th><th>Responsibility</th><th>Can see</th></tr></thead>
              <tbody>{WHO.map(([r, d, s]) => <tr key={r}><td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{r}</td><td style={{ fontSize: 13 }}>{d}</td><td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>{s === '—' ? <span className="muted">—</span> : <span className={`tag ${s === 'All plants' ? 'tag-accent' : 'tag-neutral'}`}>{s}</span>}</td></tr>)}</tbody>
            </table></div>
          </section>
          <section className="col gap-8">
            <h3 style={{ fontSize: 20, margin: 0 }}>Notifications</h3>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>When</th><th>Who is notified</th></tr></thead>
              <tbody>{NOTICES.map(([w, t]) => <tr key={w}><td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>{w}</td><td style={{ fontSize: 13 }}>{t}</td></tr>)}</tbody>
            </table></div>
            
          </section>
        </div>
      </div>
    </div>
  );
}
