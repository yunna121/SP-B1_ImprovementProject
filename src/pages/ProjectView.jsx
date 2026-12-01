import { useEffect, useState } from 'react';
import { Icon } from '../ui';
import { fmt, fmtDate } from '../b1';
import { folderUrl, listFiles } from '../graph';
import { actionsFor, overLimit, statusOf, STEP } from '../workflow';
import { ROLES } from '../personas';
import Flow from '../components/Flow';
import ActionDialog from '../components/ActionDialog';
import { B1Sheet, B2Sheet, MocSheet, sheetView } from './ProposalForm';
import { mocFlags, mocSummary, parseMoc } from '../moc';

function Review({ title, status, by, at, comment, flags = [], moc = {} }) {
  const label = { Pending: 'Review in progress', Released: 'Released', Conditions: 'Released' }[status] || 'Not started';
  return (
    <div className={`review ${status === 'Pending' ? 'wait' : status ? 'ok' : ''}`}>
      <div className="row gap-8" style={{ justifyContent: 'space-between' }}><span className="h-name" style={{ fontSize: 15 }}>{title}</span><span className={`tag ${status === 'Pending' ? 'tag-accent' : status ? 'tag-neutral' : 'tag-neutral'}`}>{label}</span></div>
      {by && <div className="row-meta">{by} · {fmtDate(at)}</div>}
      {comment && <div style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{comment}</div>}
      <div className="review-flags">
        <span className="label-caps">Initiator flagged {flags.length} item{flags.length === 1 ? '' : 's'}</span>
        {flags.map((q) => <div key={q.id} className="review-flag"><span className="tag tag-outline">{moc[q.id].a}</span><span><b>{q.q}</b>{moc[q.id].d ? <><br />{moc[q.id].d}</> : null}</span></div>)}
      </div>
    </div>
  );
}

export default function ProjectView({ me, projects, approvals, id, loading, reload, flash }) {
  const p = projects.find((x) => String(x.itemId) === String(id));
  const [tab, setTab] = useState('b1');
  const [files, setFiles] = useState([]);
  const [spUrl, setSpUrl] = useState(null);
  const [dlg, setDlg] = useState(null);

  useEffect(() => {
    if (!p?.ProjectNo) return;
    listFiles(p.ProjectNo).then(setFiles);
    folderUrl(p.ProjectNo).then(setSpUrl);
  }, [p?.ProjectNo]);

  if (!p) return <div className="page"><p className="muted">{loading ? 'Loading…' : 'Project not found, or it belongs to another plant.'}</p></div>;
  const v = { ...sheetView(p, approvals), attachments: files };
  const st = statusOf(p);
  const acts = actionsFor(p, me);
  const hist = approvals.filter((a) => String(a.ProjectItemId) === String(p.itemId)).sort((a, b) => String(b.Created).localeCompare(String(a.Created)));
  const moc = parseMoc(p);
  const showMoc = true;

  return (
    <div className="page xwide">
      <a className="btn btn-ghost noprint" href="#/list" style={{ alignSelf: 'flex-start' }}><Icon name="back" size={15} />Projects</a>
      <div className="page-head">
        <div>
          <div className="kicker">{p.ProjectNo} · {p.Plant} · CC {p.CostCenter}</div>
          <h1 className="h-display">{p.Title || 'Untitled'}</h1>
          <div className="row gap-8 wrap" style={{ marginTop: 8 }}>
            <span className={`tag ${st.tone === 'done' ? 'tag-accent' : 'tag-neutral'}`}>{st.label}</span>
            <span className="tag tag-neutral">Total {fmt(v.totals.grand)}</span>
            {overLimit(p) && <span className="tag tag-outline">Over $1M · Dr. Young approval</span>}
            {p.Urgent && <span className="tag tag-outline">Urgent · needed by {fmtDate(p.ApprovalRequiredBy)}</span>}
          </div>
        </div>
        <div className="row gap-8 wrap noprint">
          {spUrl && <a className="btn btn-ghost" href={spUrl} target="_blank" rel="noreferrer">Open in SharePoint</a>}
          <button className="btn btn-secondary" onClick={() => window.print()}>Print B-1 &amp; B-2</button>
        </div>
      </div>

      <div className={`actionbar noprint ${acts.length ? 'mine' : ''}`}>
        <div className="col gap-4">
          <span style={{ fontSize: 14 }}>{p.Step === STEP.APPROVED ? <><b>Approved.</b> Ready for equipment purchase or contract award.</> : st.waiting ? <>Waiting on <b>{st.waiting}</b>{p.WaitingSince ? ` since ${fmtDate(p.WaitingSince)}` : ''}</> : st.label}</span>
          {p.ReturnReason && p.Step === 0 && <span className="row gap-6" style={{ fontSize: 13, color: 'var(--color-accent-700)' }}><Icon name="alert" size={14} />Returned — {p.ReturnReason}</span>}
          {!!acts.length && <span className="row-meta">You are signed in as {me.name} ({ROLES[me.role]})</span>}
        </div>
        <div className="row gap-8 wrap">
          {acts.map((a) => a.kind === 'edit'
            ? <a key={a.kind} className="btn btn-primary" href={`#/new/${p.itemId}`}>{a.label}</a>
            : <button key={a.kind} className={`btn ${a.kind === 'return' ? 'btn-secondary' : 'btn-primary'}`} onClick={() => setDlg(a.kind)}>{a.label}</button>)}
        </div>
      </div>

      <div className="pv-grid">
        <div className="col" style={{ gap: 'var(--space-4)', minWidth: 0 }}>
          {showMoc && (
            <section className="col gap-8 noprint">
              <h3 style={{ fontSize: 18, margin: 0 }}>Management of Change review</h3>
              <div className="review-grid">
                <Review title="Safety Team" status={p.SafetyStatus} by={p.SafetyBy} at={p.SafetyAt} comment={p.SafetyComment} flags={mocFlags(moc, 'Safety')} moc={moc} />
                <Review title="Environmental Team" status={p.EnvStatus} by={p.EnvBy} at={p.EnvAt} comment={p.EnvComment} flags={mocFlags(moc, 'Environmental')} moc={moc} />
              </div>
            </section>
          )}
          <div className="tabs noprint">
            <button className={tab === 'b1' ? 'on' : ''} onClick={() => setTab('b1')}>B-1 · Improvement Proposal</button>
            <button className={tab === 'b2' ? 'on' : ''} onClick={() => setTab('b2')}>B-2 · Cost Estimation <span className="tnum muted">({fmt(v.totals.b2)})</span></button>
            <button className={tab === 'moc' ? 'on' : ''} onClick={() => setTab('moc')}>MOC screening <span className="muted">({mocFlags(moc).length} flagged)</span></button>
            <button className={tab === 'log' ? 'on' : ''} onClick={() => setTab('log')}>History ({hist.length})</button>
          </div>
          <div className={`sheet-wrap ${tab === 'b1' ? '' : 'screen-hide'}`}><B1Sheet {...v} readOnly /></div>
          <div className={`sheet-wrap ${tab === 'b2' ? '' : 'screen-hide'}`}><B2Sheet {...v} readOnly /></div>
          <div className={`sheet-wrap ${tab === 'moc' ? '' : 'screen-hide'}`}><MocSheet f={v.f} projectNo={p.ProjectNo} moc={moc} /></div>
          {tab === 'log' && (
            <div className="table-wrap noprint"><table className="table">
              <thead><tr><th>Date</th><th>Who</th><th>Action</th><th>Comment</th></tr></thead>
              <tbody>
                {hist.map((a) => <tr key={a.itemId}><td className="tnum" style={{ whiteSpace: 'nowrap', fontSize: 13 }}>{fmtDate(a.Created)}</td><td style={{ fontSize: 13 }}>{a.ByName}<div className="row-meta">{ROLES[a.Role] || a.Role}</div></td><td style={{ fontSize: 13 }}>{a.Action}</td><td style={{ fontSize: 13 }}>{a.Comment}</td></tr>)}
                {!hist.length && <tr><td colSpan={4} className="muted">No activity yet.</td></tr>}
              </tbody>
            </table></div>
          )}
        </div>
        <aside className="pv-side noprint">
          <div className="label-caps" style={{ marginBottom: 8 }}>Approval route</div>
          <Flow p={p} approvals={approvals} />
        </aside>
      </div>

      {dlg && <ActionDialog kind={dlg} p={p} me={me} onClose={() => setDlg(null)} onDone={(m) => { setDlg(null); flash(m); reload(); }} />}
    </div>
  );
}
