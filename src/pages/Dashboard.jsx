import { useState } from 'react';
import { Icon, PageHead, Seg } from '../ui';
import { budgetOf, fmt, fmtDate, payback, stageName, taskFor } from '../b1';

export const spentOf = (p, reports) => p.FinalCost ?? reports.filter((r) => String(r.ProjectItemId) === String(p.itemId)).reduce((s, r) => s + (r.SpentThisMonth || 0), 0);

export function TaskRow({ p, task }) {
  return (
    <a className="list-row" href={`#/p/${p.itemId}`}>
      <span className="col gap-4"><span className="row-meta">{p.ProjectNo} · {p.Plant}</span><span className="row-title">{p.Title}</span></span>
      <span className="row gap-8 wrap"><span className="tag tag-accent">{task.action}</span>{p.Urgent && <span className="tag tag-outline">Urgent</span>}</span>
      <span className="row-meta">{fmt(budgetOf(p))} · waiting since {fmtDate(p.WaitingSince || p.Modified)}</span>
    </a>
  );
}

export default function Dashboard({ me, roles, projects, reports, tasks }) {
  const [filter, setFilter] = useState('all');
  const open = projects.filter((p) => p.Step > 0 && p.Step < 12);
  const over = open.filter((p) => spentOf(p, reports) > budgetOf(p) * 1.1).length;
  const rows = projects
    .filter((p) => filter === 'all' || (filter === 'mine' ? (p.OriginatorEmail || '').toLowerCase() === me.email.toLowerCase() : taskFor(p, roles, me.email, reports)))
    .sort((a, b) => String(b.Modified).localeCompare(String(a.Modified)));

  return (
    <div className="page">
      <PageHead kicker={`${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · ${roles.join(' · ')}`} title="Improvement projects">
        <a className="btn btn-primary" href="#/new"><Icon name="plus" />New B-1 proposal</a>
      </PageHead>

      <div className="kpis">
        {[[tasks.length, 'Awaiting your action', true], [open.length, 'Open projects'], ['$' + Math.round(open.reduce((s, p) => s + budgetOf(p), 0) / 1000) + 'k', 'Budget in flight'], [over, 'Over budget by >10%']].map(([v, l, hl]) => (
          <div className="kpi" key={l}><span className="kpi-v" style={{ color: hl && tasks.length ? 'var(--color-accent-700)' : undefined }}>{v}</span><span className="kpi-l">{l}</span></div>
        ))}
      </div>

      <section className="col gap-8">
        <div className="row" style={{ justifyContent: 'space-between' }}><h3 style={{ fontSize: 24, margin: 0 }}>Awaiting you</h3><a className="btn btn-ghost" href="#/tasks">See all</a></div>
        <div className="list">
          {!tasks.length && <p className="muted" style={{ margin: 0, padding: 'var(--space-3) 0' }}>Nothing needs your signature right now.</p>}
          {tasks.slice(0, 3).map(({ p, task }) => <TaskRow key={p.itemId} p={p} task={task} />)}
        </div>
      </section>

      <section className="col gap-8">
        <div className="row wrap gap-12" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ fontSize: 24, margin: 0 }}>All projects</h3>
          <Seg options={[['all', 'All'], ['mine', 'Mine'], ['action', 'Action needed']]} value={filter} onChange={setFilter} />
        </div>
        <div className="table-wrap">
          <table className="table" style={{ minWidth: 720 }}>
            <thead><tr><th>No.</th><th>Project</th><th>Stage</th><th className="num">Budget</th><th className="num">Spent</th><th className="num">Payback</th><th>Originator</th></tr></thead>
            <tbody>
              {rows.map((p) => {
                const b = budgetOf(p), s = spentOf(p, reports), t = taskFor(p, roles, me.email, reports);
                return (
                  <tr key={p.itemId} className="click" onClick={() => { window.location.hash = `#/p/${p.itemId}`; }}>
                    <td className="tnum" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{p.ProjectNo || '—'}</td>
                    <td><div className="h-name" style={{ fontSize: 16, lineHeight: 1.2 }}>{p.Title}</div><div className="row-meta">{p.Plant} · {p.Classification}</div></td>
                    <td><span className={`tag ${t ? 'tag-accent' : p.Step >= 12 ? 'tag-neutral' : 'tag-outline'}`}>{stageName(p)}</span></td>
                    <td className="num">{fmt(b)}</td>
                    <td className="num" style={{ color: s > b * 1.1 ? 'var(--color-accent-700)' : undefined }}>{s ? fmt(s) : '—'}</td>
                    <td className="num">{payback(b, p.CostSavingsMonthly, p.OperatingCostYearly, p.DepreciationYears)}</td>
                    <td style={{ fontSize: 13 }}>{p.OriginatorName}</td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={7} className="muted" style={{ fontStyle: 'italic' }}>No projects yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
