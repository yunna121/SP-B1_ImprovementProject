import { useState } from 'react';
import { Icon, PageHead, Seg } from '../ui';
import { fmt, fmtDate, parseLines } from '../b1';
import { needsMe, overLimit, statusOf, STEP } from '../workflow';
import { costTotals, fromItem } from './ProposalForm';
import { mocFlags, parseMoc } from '../moc';

const Mark = ({ s, label, n }) => {
  const c = n ? <span className="mk-n" title={`${n} flagged by initiator`}>{n}</span> : null;
  if (!s) return <span className="mk muted">{label}{c}</span>;
  const ok = s === 'Released' || s === 'Conditions';
  return <span className={`mk ${ok ? 'ok' : 'wait'}`} title={s}>{ok ? <Icon name="check" size={11} /> : <span className="mk-dot" />}{label}{s === 'Conditions' ? '*' : ''}{c}</span>;
};

export default function Projects({ me, projects, onlyTasks }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const tasks = projects.filter((p) => needsMe(p, me));
  const base = onlyTasks ? tasks : projects;
  const rows = base
    .filter((p) => filter === 'all' || (filter === 'review' ? p.Step > 0 && p.Step < STEP.APPROVED : filter === 'approved' ? p.Step === STEP.APPROVED : (p.Step ?? 0) === 0))
    .filter((p) => !q || `${p.ProjectNo} ${p.Title} ${p.Plant}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (needsMe(b, me) - needsMe(a, me)) || String(b.Modified).localeCompare(String(a.Modified)));
  const inReview = projects.filter((p) => p.Step > 0 && p.Step < STEP.APPROVED);
  const atMoc = projects.filter((p) => p.Step === STEP.MOC);

  return (
    <div className="page">
      <PageHead kicker={`${me.roleLabel} · ${me.scopeLabel}`} title={onlyTasks ? 'Awaiting me' : 'Improvement projects'}>
        {me.role === 'Initiator' && <a className="btn btn-primary" href="#/new"><Icon name="plus" />New B-1</a>}
      </PageHead>

      {!onlyTasks && (
        <div className="kpis">
          {[[tasks.length, 'Awaiting your action', true], [inReview.length, 'In approval'], [atMoc.length, 'In Safety & Environmental review'], [projects.filter((p) => p.Step === STEP.APPROVED).length, 'Approved · ready for purchase']].map(([v, l, hl]) => (
            <div className="kpi" key={l}><span className="kpi-v" style={{ color: hl && v ? 'var(--color-accent)' : undefined }}>{v}</span><span className="kpi-l">{l}</span></div>
          ))}
        </div>
      )}

      {!onlyTasks && (
        <div className="row wrap gap-12" style={{ justifyContent: 'space-between' }}>
          <Seg options={[['all', 'All'], ['review', 'In approval'], ['approved', 'Approved'], ['draft', 'Drafts & returned']]} value={filter} onChange={setFilter} />
          <input className="input" style={{ maxWidth: 260 }} placeholder="Search number, name, plant" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      <div className="table-wrap">
        <table className="table" style={{ minWidth: 880 }}>
          <thead><tr><th>Project No.</th><th>Project</th><th>Plant</th><th className="num">Total</th><th>Status</th><th>MOC review</th><th>Updated</th></tr></thead>
          <tbody>
            {rows.map((p) => {
              const st = statusOf(p), t = costTotals(fromItem(p), parseLines(p)), act = needsMe(p, me);
              return (
                <tr key={p.itemId} className={`click ${act ? 'row-act' : ''}`} onClick={() => { window.location.hash = `#/p/${p.itemId}`; }}>
                  <td className="tnum" style={{ whiteSpace: 'nowrap' }}>{p.ProjectNo}</td>
                  <td>
                    <div className="h-name" style={{ fontSize: 15 }}>{p.Title || 'Untitled'}</div>
                    <div className="row gap-6 wrap" style={{ marginTop: 2 }}>
                      {act && <span className="tag tag-accent">Your action</span>}
                      {p.Urgent && <span className="tag tag-outline">Urgent</span>}
                      {overLimit(p) && <span className="tag tag-neutral">&gt; $1M</span>}
                    </div>
                  </td>
                  <td>{p.Plant}</td>
                  <td className="num">{fmt(t.grand)}</td>
                  <td><div style={{ fontSize: 13 }}>{st.label}</div>{st.waiting && <div className="row-meta">Waiting on {st.waiting}</div>}</td>
                  <td><div className="row gap-6"><Mark s={p.SafetyStatus} label="Safety" n={mocFlags(parseMoc(p), 'Safety').length} /><Mark s={p.EnvStatus} label="Env." n={mocFlags(parseMoc(p), 'Environmental').length} /></div></td>
                  <td className="tnum" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{fmtDate(p.Modified)}</td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={7} className="muted" style={{ padding: 'var(--space-6) var(--space-2)', fontStyle: 'italic' }}>{onlyTasks ? 'Nothing is waiting on you.' : 'No projects.'}</td></tr>}
          </tbody>
        </table>
      </div>
      {!onlyTasks && <p className="muted" style={{ fontSize: 12, margin: 0 }}>Number next to Safety / Env. = items flagged in the MOC screening. {me.plant ? `You see ${me.plant} projects only.` : 'You see projects from every plant.'}</p>}
    </div>
  );
}
