import { useEffect, useState } from 'react';
import { Field, PageHead, Seg } from '../ui';
import { fmt, num, parseLines } from '../b1';
import { submitB4 } from '../workflow';
import { spentOf } from './Dashboard';

// Budget by subject from the B-2 lines; actuals default to the spend reported monthly.
function baseRows(p, reports) {
  const lines = parseLines(p);
  const mat = lines.reduce((s, l) => s + num(l.mat), 0), lab = lines.reduce((s, l) => s + num(l.lab), 0);
  const spent = spentOf(p, reports), tot = mat + lab || 1;
  return [['Material & equipment', mat, Math.round((spent * mat) / tot)], ['Labor', lab, Math.round((spent * lab) / tot)], ['Overhead', 0, 0]];
}

export default function Closing({ me, roles, projects, reports, id, reload, flash }) {
  const list = projects.filter((p) => p.Step === 10 && !p.B4Submitted && (!roles.includes('Originator') || roles.length > 1 || (p.OriginatorEmail || '').toLowerCase() === me.email.toLowerCase()));
  const [sel, setSel] = useState(id || list[0]?.itemId);
  const p = list.find((x) => String(x.itemId) === String(sel)) || list[0];
  const [actuals, setActuals] = useState([]);
  const [explain, setExplain] = useState('');
  const [sat, setSat] = useState('Satisfied');
  const [feedback, setFeedback] = useState('');
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);

  const base = p ? baseRows(p, reports) : [];
  useEffect(() => { setActuals(base.map((r) => String(r[2]))); }, [p?.itemId]); // eslint-disable-line

  const rows = base.map(([subject, budget], i) => { const a = num(actuals[i]); return { subject, budget, a, v: a - budget, pct: budget ? ((a - budget) / budget) * 100 : 0 }; });
  const tb = rows.reduce((s, r) => s + r.budget, 0), ta = rows.reduce((s, r) => s + r.a, 0), tp = tb ? ((ta - tb) / tb) * 100 : 0, need = Math.abs(tp) >= 10;
  const pc = (x) => `${x >= 0 ? '+' : ''}${x.toFixed(1)}%`;

  const submit = async () => {
    if (need && !explain.trim()) return setErr({ explain: 'Explain the variance before submitting (§6.6).' });
    setBusy(true);
    try {
      await submitB4(p, me, { rows: rows.map(({ subject, budget, a }) => ({ subject, budget, actual: a })), explanation: explain, satisfaction: sat, feedback }, ta);
      flash('B-4 sent to Plant / Operations Manager for approval');
      await reload();
      window.location.hash = `#/p/${p.itemId}`;
    } catch (e) { setErr({ save: e.message }); setBusy(false); }
  };

  return (
    <div className="page narrow">
      <PageHead kicker="Attachment 4 · B-4 form" title="Capital project closing report" />
      {!p && <p className="rule-top" style={{ margin: 0, fontStyle: 'italic' }}>No completed projects are waiting for a B-4.</p>}
      {p && <>
        <Field label="Project"><select className="input" value={p.itemId} onChange={(e) => setSel(e.target.value)}>{list.map((x) => <option key={x.itemId} value={x.itemId}>{x.ProjectNo} · {x.Title}</option>)}</select></Field>
        <h3 style={{ fontSize: 22, margin: 0 }}>A. Project cost review</h3>
        <div className="table-wrap"><table className="table" style={{ minWidth: 600 }}>
          <thead><tr><th>Subject</th><th className="num">Budget</th><th className="num" style={{ width: 150 }}>Actual</th><th className="num">Variance</th><th className="num">%</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={r.subject}><td>{r.subject}</td><td className="num">{fmt(r.budget)}</td>
              <td><input className="input num" inputMode="decimal" value={actuals[i] ?? ''} onChange={(e) => { const v = e.target.value; setActuals((x) => x.map((y, j) => (j === i ? v : y))); }} /></td>
              <td className="num">{fmt(r.v)}</td><td className="num" style={{ color: Math.abs(r.pct) >= 10 ? 'var(--color-accent-700)' : undefined }}>{pc(r.pct)}</td></tr>
          ))}</tbody>
          <tfoot><tr><td style={{ padding: 'var(--space-2)', fontWeight: 600 }}>Total</td><td className="num" style={{ padding: 'var(--space-2)' }}>{fmt(tb)}</td><td className="num" style={{ padding: 'var(--space-2)' }}>{fmt(ta)}</td><td className="num" style={{ padding: 'var(--space-2)' }}>{fmt(ta - tb)}</td><td className="num h-name" style={{ padding: 'var(--space-2)', color: need ? 'var(--color-accent-700)' : undefined }}>{pc(tp)}</td></tr></tfoot>
        </table></div>
        <Field label={`Explanation ${need ? '— required, variance is 10% or more' : '(optional)'}`} error={err.explain}>
          <textarea className="input" value={explain} onChange={(e) => { setExplain(e.target.value); setErr({}); }} style={{ borderColor: need && !explain.trim() ? 'var(--color-accent)' : undefined }} placeholder="Why actual cost differs from the approved budget." />
        </Field>
        <Field label="Originating dept. feedback — goals met, benefits realized?">
          <div style={{ marginBottom: 'var(--space-2)' }}><Seg options={['Satisfied', 'Partially met', 'Not met']} value={sat} onChange={setSat} /></div>
          <textarea className="input" value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Project completed with satisfaction, benefit achieved, etc." />
        </Field>
        {err.save && <div className="notice">{err.save}</div>}
        <div className="row gap-8 rule-top" style={{ justifyContent: 'flex-end' }}>
          <a className="btn btn-secondary" href={`#/p/${p.itemId}`}>View project</a>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Submitting…' : 'Submit for Plant Manager approval'}</button>
        </div>
      </>}
    </div>
  );
}
