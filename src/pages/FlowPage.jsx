import { PageHead } from '../ui';
import Flow from '../components/Flow';

const WHO = [
  ['Initiator', 'Creates the B-1 and B-2, attaches the recommendation report; revises and resubmits if returned', 'Own plant'],
  ['Plant Manager', 'Reviews first; after Safety & Environmental release, releases to GM / VP', 'Own plant'],
  ['Safety Team', 'MOC safety review: release, release with conditions, or return', 'All plants'],
  ['Environmental Team', 'MOC environmental review: release, release with conditions, or return', 'All plants'],
  ['GM / VP', 'Approves', 'All plants'],
  ['Division Office', 'Final approval up to $1,000,000', 'All plants'],
  ['Dr. Young', 'Final approval over $1,000,000', 'All plants'],
];
const NOTICES = [
  ['Initiator submits', 'Plant Manager (action) · Safety & Environmental (heads-up)'],
  ['Plant Manager approves', 'Safety & Environmental (review requested)'],
  ['Both released', 'Plant Manager (release to GM / VP)'],
  ['Released with conditions', 'Initiator (conditions to follow)'],
  ['Each approval', 'Next approver'],
  ['Final approval', 'Initiator, Plant Manager, Safety & Environmental — ready for purchase / contract'],
  ['Returned', 'Initiator, with the reviewer’s comments'],
];

export default function FlowPage() {
  return (
    <div className="page">
      <PageHead kicker="Improvement Project (B-1) · Management of Change" title="Approval flow"
        intro="Every B-1 now passes a Safety and Environmental review before it reaches GM / VP, so both teams know about a project — and can act on it — before equipment is bought or a contract is awarded." />
      <div className="flow-page">
        <Flow />
        <div className="col" style={{ gap: 'var(--space-6)' }}>
          <section className="col gap-8">
            <h3 style={{ fontSize: 20, margin: 0 }}>Who does what</h3>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Role</th><th>Responsibility</th><th>Can see</th></tr></thead>
              <tbody>{WHO.map(([r, d, s]) => <tr key={r}><td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{r}</td><td style={{ fontSize: 13 }}>{d}</td><td style={{ whiteSpace: 'nowrap', fontSize: 13 }}><span className={`tag ${s === 'All plants' ? 'tag-accent' : 'tag-neutral'}`}>{s}</span></td></tr>)}</tbody>
            </table></div>
          </section>
          <section className="col gap-8">
            <h3 style={{ fontSize: 20, margin: 0 }}>Notifications</h3>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>When</th><th>Who is notified</th></tr></thead>
              <tbody>{NOTICES.map(([w, t]) => <tr key={w}><td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>{w}</td><td style={{ fontSize: 13 }}>{t}</td></tr>)}</tbody>
            </table></div>
            <p className="muted" style={{ fontSize: 12, margin: 0 }}>Shown in the portal’s notification bell; Power Automate sends the same notice by email / Teams.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
