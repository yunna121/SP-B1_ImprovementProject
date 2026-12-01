import { useState } from 'react';
import { Field, Icon, PageHead } from '../ui';
import { budgetOf, fmt, monthKey, monthLabel, num } from '../b1';
import { submitReport } from '../workflow';
import { spentOf } from './Dashboard';

export default function MonthlyReport({ me, roles, projects, reports, id, reload, flash }) {
  const list = projects.filter((p) => p.Step === 9 && (roles.length > 1 || !roles.includes('Originator') || (p.OriginatorEmail || '').toLowerCase() === me.email.toLowerCase()));
  const [sel, setSel] = useState(id || list[0]?.itemId);
  const p = list.find((x) => String(x.itemId) === String(sel)) || list[0];
  const [pct, setPct] = useState('');
  const [spent, setSpent] = useState('');
  const [notes, setNotes] = useState('');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const month = monthKey();
  const already = p && reports.some((r) => String(r.ProjectItemId) === String(p.itemId) && r.Title === month);
  const b = p ? budgetOf(p) : 0, prev = p ? spentOf(p, reports) : 0, cum = prev + num(spent), over = cum > b * 1.1;

  const submit = async () => {
    if (pct === '' || num(pct) < 0 || num(pct) > 100) return setErr('Enter percent complete (0–100).');
    setBusy(true);
    try {
      await submitReport(p, me, month, num(pct), num(spent), notes, over && notify);
      flash(over && notify ? 'Report filed · Division Head will be notified' : 'Report filed to SharePoint');
      await reload();
      window.location.hash = `#/p/${p.itemId}`;
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <div className="page narrow">
      <PageHead kicker="§6.5 · Project execution & control" title="Monthly progress report" />
      {!p && <p className="rule-top" style={{ margin: 0, fontStyle: 'italic' }}>No projects in execution are assigned to you.</p>}
      {p && <>
        <Field label="Project"><select className="input" value={p.itemId} onChange={(e) => setSel(e.target.value)}>{list.map((x) => <option key={x.itemId} value={x.itemId}>{x.ProjectNo} · {x.Title}</option>)}</select></Field>
        <div className="split-stats">
          <div style={{ borderLeft: 0, paddingLeft: 0 }}><span className="muted" style={{ fontSize: 12 }}>Approved budget</span><span className="v">{fmt(b)}</span></div>
          <div><span className="muted" style={{ fontSize: 12 }}>Spent to date</span><span className="v">{fmt(prev)}</span></div>
          <div><span className="muted" style={{ fontSize: 12 }}>Cumulative after {monthLabel(month)}</span><span className="v" style={{ color: over ? 'var(--color-accent-700)' : undefined }}>{fmt(cum)}</span></div>
          <div><span className="muted" style={{ fontSize: 12 }}>Vs. budget</span><span className="v" style={{ color: over ? 'var(--color-accent-700)' : undefined }}>{b ? `${cum >= b ? '+' : ''}${Math.round(((cum - b) / b) * 100)}%` : '—'}</span></div>
        </div>
        {already && <div className="notice"><Icon name="alert" /><span>A report for {monthLabel(month)} is already filed. Submitting adds another entry.</span></div>}
        <div className="grid-auto">
          <Field label="Reporting month"><input className="input" value={monthLabel(month)} disabled /></Field>
          <Field label="Percent complete" error={err}><input className="input tnum" inputMode="numeric" value={pct} onChange={(e) => { setPct(e.target.value); setErr(''); }} /></Field>
          <Field label="Expenses this month ($)"><input className="input tnum" inputMode="decimal" value={spent} onChange={(e) => setSpent(e.target.value)} /></Field>
          <Field label="Progress & issues" span><textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Work completed, procurement status, risks to schedule or budget." /></Field>
        </div>
        {over && (
          <div className="notice">
            <Icon name="alert" size={18} color="var(--color-accent-700)" />
            <div className="col gap-8"><span>Cumulative spend will exceed the approved budget by more than 10%. A B-1 revision or notice to the Division Head is required.</span>
              <label className="check" style={{ fontSize: 13 }}><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />Notify the Division Head with this report</label></div>
          </div>
        )}
        <div className="row gap-8 rule-top" style={{ justifyContent: 'flex-end' }}>
          <a className="btn btn-secondary" href={`#/p/${p.itemId}`}>View project</a>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Submitting…' : 'Submit report'}</button>
        </div>
      </>}
    </div>
  );
}
