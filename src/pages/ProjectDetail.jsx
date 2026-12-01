import { useEffect, useState } from 'react';
import { Icon } from '../ui';
import { ACCTS, STAGES, STEPS, budgetOf, fmt, fmtDate, lineTotal, num, parseLines, payback, stageIdx, stageName, taskFor } from '../b1';
import { folderUrl, listFiles } from '../graph';
import ActionDialog from '../components/ActionDialog';
import { spentOf } from './Dashboard';
import { B1Sheet, B2Sheet, sheetView } from './ProposalForm';

const TABS = [['overview', 'Overview · B-1'], ['workflow', 'Workflow'], ['cost', 'Cost · B-2'], ['progress', 'Progress'], ['docs', 'Documents']];

export default function ProjectDetail({ me, roles, projects, approvals, reports, id, reload, flash, loading }) {
  const p = projects.find((x) => String(x.itemId) === String(id));
  const [tab, setTab] = useState('overview');
  const [dlg, setDlg] = useState(null);
  const [files, setFiles] = useState(null);
  const [spUrl, setSpUrl] = useState(null);

  useEffect(() => {
    if (tab === 'docs' && p?.ProjectNo) { setFiles(null); listFiles(p.ProjectNo).then(setFiles); folderUrl(p.ProjectNo).then(setSpUrl); }
  }, [tab, p?.ProjectNo]);

  if (!p) return <div className="page"><p className="muted">{loading ? 'Loading…' : 'Project not found.'}</p></div>;

  const step = p.Step ?? 0;
  const b = budgetOf(p), s = spentOf(p, reports);
  const task = taskFor(p, roles, me.email, reports);
  const mine = (p.OriginatorEmail || '').toLowerCase() === me.email.toLowerCase();
  const hist = approvals.filter((a) => String(a.ProjectItemId) === String(p.itemId)).sort((x, y) => String(x.Created).localeCompare(String(y.Created)));
  const myReports = reports.filter((r) => String(r.ProjectItemId) === String(p.itemId)).sort((x, y) => x.Title.localeCompare(y.Title));
  const cur = step === 0 ? 0 : stageIdx(step);
  const auditDone = step >= 12 && p.AuditStatus !== 'Scheduled';
  const isA = roles.includes('Approver'), isAcc = roles.includes('Accounting'), isO = roles.includes('Originator');
  let cum = 0;

  return (
    <div className="page">
      <a className="btn btn-ghost" href="#/dash" style={{ alignSelf: 'flex-start' }}><Icon name="back" size={15} />Back</a>
      <div className="page-head">
        <div className="col gap-8" style={{ maxWidth: 680, minWidth: 0, flex: '1 1 420px' }}>
          <div className="kicker">{p.ProjectNo} · {p.Plant} · CC {p.CostCenter}</div>
          <h1 className="h-display" style={{ margin: 0, fontSize: 38 }}>{p.Title}</h1>
          <div className="row gap-8 wrap">
            <span className={`tag ${task ? 'tag-accent' : step >= 12 ? 'tag-neutral' : 'tag-outline'}`}>{step === 0 || step >= 12 ? stageName(p) : STEPS[step].t}</span>
            <span className="tag tag-neutral">{p.Classification} · {p.AccountCode}</span>
            {p.Urgent && <span className="tag tag-outline">Urgent</span>}
          </div>
        </div>
        <div className="row gap-8 wrap">
          {isA && ((step >= 2 && step <= 7) || (step === 10 && p.B4Submitted)) && <>
            <button className="btn btn-secondary" onClick={() => setDlg('return')}>Return to originator</button>
            <button className="btn btn-primary" onClick={() => setDlg('approve')}><Icon name="check" size={15} />{step === 10 ? 'Approve B-4' : 'Approve & sign'}</button>
          </>}
          {isAcc && step === 8 && <button className="btn btn-primary" onClick={() => setDlg('register')}>Register in AS/400 &amp; CIP</button>}
          {isAcc && step === 11 && <button className="btn btn-primary" onClick={() => setDlg('closecip')}>Close CIP</button>}
          {isAcc && step === 12 && p.AuditStatus === 'Scheduled' && <button className="btn btn-primary" onClick={() => setDlg('audit')}>Record audit findings</button>}
          {isO && mine && step === 0 && <a className="btn btn-primary" href={`#/new/${p.itemId}`}>Continue draft</a>}
          {isO && mine && step === 9 && <a className="btn btn-primary" href={`#/report/${p.itemId}`}>Submit monthly report</a>}
          {isO && mine && step === 10 && !p.B4Submitted && <a className="btn btn-primary" href={`#/closing/${p.itemId}`}>Prepare B-4 closing</a>}
        </div>
      </div>

      <div className="strip">
        {STAGES.map((g, i) => <div key={g.t} className={i === cur ? 'cur' : i < cur ? 'done' : ''}><span className="tnum" style={{ fontSize: 11 }}>{String(i + 1).padStart(2, '0')}</span><span>{g.t}</span></div>)}
      </div>
      <div className="tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

      {tab === 'overview' && (
        <div className="col gap-12">
          {p.ReturnReason && step === 0 && <div className="notice"><Icon name="alert" color="var(--color-accent-700)" /><span>Returned: {p.ReturnReason}</span></div>}
          <div className="row gap-8 wrap noprint" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: 12 }}>SharePoint list item B1 Projects #{p.itemId} · modified {fmtDate(p.Modified)} · retained until asset disposal (§8)</span>
            <button className="btn btn-ghost" onClick={() => window.print()}>Print B-1 &amp; B-2</button>
          </div>
          <div className="sheet-wrap"><B1Sheet {...sheetView(p, approvals)} readOnly /></div>
          <div className="sheet-wrap screen-hide"><B2Sheet {...sheetView(p, approvals)} readOnly /></div>
        </div>
      )}

      {tab === 'workflow' && (
        <ol className="timeline">
          {STEPS.map((st, i) => {
            const done = i < step || (i === 12 && auditDone), isCur = i === step && !auditDone;
            const h = [...hist].reverse().find((a) => a.Step === i && a.Action !== 'Returned');
            return (
              <li key={i} className={done ? 'done' : isCur ? 'cur' : 'todo'}>
                <div className="tl-rail"><span className="tl-dot" />{i < STEPS.length - 1 && <span className="tl-line" />}</div>
                <div className="tl-body">
                  <span className="row gap-8 wrap" style={{ alignItems: 'baseline' }}><span className="kicker">{String(i + 1).padStart(2, '0')}</span><span className="h-name">{st.t}</span>{isCur && <span className="tag tag-accent">In progress</span>}</span>
                  <span className="muted" style={{ fontSize: 13 }}>{st.who}</span>
                  {h && <span className="tnum" style={{ fontSize: 13 }}>{h.ByName} · {fmtDate(h.Created)}{h.Comment ? ` — ${h.Comment}` : ''}</span>}
                  {isCur && <span className="tnum" style={{ fontSize: 13 }}>{i === 12 ? `Due ${fmtDate(p.AuditDue)}` : `Waiting since ${fmtDate(p.WaitingSince || p.Modified)}`}</span>}
                </div>
              </li>
            );
          })}
          {hist.filter((a) => a.Action === 'Returned').map((a) => <li key={a.itemId} className="cur"><div className="tl-rail"><span className="tl-dot" /></div><div className="tl-body"><span className="h-name">Returned by {a.ByName}</span><span style={{ fontSize: 13 }}>{fmtDate(a.Created)} — {a.Comment}</span></div></li>)}
        </ol>
      )}

      {tab === 'cost' && <div className="sheet-wrap"><B2Sheet {...sheetView(p, approvals)} readOnly /></div>}

      {tab === 'progress' && (
        <div className="col" style={{ gap: 'var(--space-4)' }}>
          <div className="col gap-8" style={{ maxWidth: 640 }}>
            <div className="row tnum" style={{ justifyContent: 'space-between', fontSize: 13 }}><span>Spent {fmt(s)} of {fmt(b)}</span><span style={{ color: s > b * 1.1 ? 'var(--color-accent-700)' : undefined }}>{b ? Math.round((s / b) * 100) : 0}% of budget</span></div>
            <div className="bar"><div style={{ width: `${Math.min(100, b ? (s / b) * 100 : 0)}%` }} /></div>
            <div className="muted" style={{ fontSize: 12 }}>Over 10% above budget requires a B-1 revision or notice to the Division Head (§6.5).</div>
          </div>
          {!myReports.length && <p className="muted" style={{ margin: 0, fontStyle: 'italic' }}>Monthly reporting begins once the project is registered in CIP.</p>}
          {!!myReports.length && <div className="table-wrap"><table className="table" style={{ minWidth: 560 }}>
            <thead><tr><th>Month</th><th className="num">Complete</th><th className="num">This month</th><th className="num">Cumulative</th><th>Status</th></tr></thead>
            <tbody>{myReports.map((r) => { cum += r.SpentThisMonth || 0; return <tr key={r.itemId}><td>{r.Title}</td><td className="num">{r.PctComplete}%</td><td className="num">{fmt(r.SpentThisMonth)}</td><td className="num">{fmt(cum)}</td><td style={{ fontSize: 13 }}>{r.Notes}</td></tr>; })}</tbody>
          </table></div>}
        </div>
      )}

      {tab === 'docs' && (
        <div className="col gap-12">
          <div className="row wrap gap-12" style={{ justifyContent: 'space-between' }}>
            <span className="muted tnum" style={{ fontSize: 13 }}>SharePoint › B1 Documents › <strong style={{ fontWeight: 600, color: 'var(--color-text)' }}>{p.ProjectNo}</strong></span>
            {spUrl && <a href={spUrl} target="_blank" rel="noreferrer" style={{ fontSize: 13 }}>Open in SharePoint</a>}
          </div>
          <div className="table-wrap"><table className="table" style={{ minWidth: 520 }}>
            <thead><tr><th>Name</th><th>Modified</th><th>By</th></tr></thead>
            <tbody>
              {files === null && <tr><td colSpan={3} className="muted">Loading…</td></tr>}
              {files?.length === 0 && <tr><td colSpan={3} className="muted" style={{ fontStyle: 'italic' }}>No documents yet.</td></tr>}
              {files?.map((f) => <tr key={f.name}><td><a className="row gap-8" href={f.webUrl} target="_blank" rel="noreferrer"><Icon name="file" size={15} />{f.name}</a></td><td className="tnum" style={{ fontSize: 13 }}>{fmtDate(f.lastModifiedDateTime)}</td><td style={{ fontSize: 13 }}>{f.lastModifiedBy?.user?.displayName}</td></tr>)}
            </tbody>
          </table></div>
        </div>
      )}

      {dlg && <ActionDialog kind={dlg} p={p} me={me} onClose={() => setDlg(null)} onDone={(m) => { setDlg(null); flash(m); reload(); }} />}
    </div>
  );
}
