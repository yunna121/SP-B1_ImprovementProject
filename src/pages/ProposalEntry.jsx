import { useState } from 'react';
import { Field, Icon, Seg } from '../ui';
import { ACCTS, COMPANIES, PLANTS, TYPES, fmt, lineTotal, nextProjectNo, num, parseLines, plantCodeOf, projectNoParts } from '../b1';
import { LISTS, createItem, updateItem, uploadFile } from '../graph';
import { LIMIT, submit as submitToRoute } from '../workflow';
import { ANSWERS, MOC_QUESTIONS, MOC_TEAMS, mocFlags, mocMissing, parseMoc } from '../moc';
import { B1Sheet, B2Sheet, DATES, EMPTY, MocSheet, NEW_LINE, NUMERIC, costTotals, fromItem } from './ProposalForm';

// Two separate forms, as in the procedure: B-1 (Attachment 1) and B-2 (Attachment 2)
const FORMS = [['b1', 'B-1', 'Improvement Proposal and Capital Report'], ['b2', 'B-2', 'Capital Project Cost Estimation Form'], ['submit', 'Submit', 'Review & submit']];
const SECTIONS = [
  { k: 'project', f: 'b1', t: 'Project', d: 'Plant, number and name' },
  { k: 'problem', f: 'b1', t: 'Problem & objectives', d: 'Current status and objectives' },
  { k: 'benefits', f: 'b1', t: 'Expected benefits', d: 'Benefits and payback' },
  { k: 'expense', f: 'b1', t: 'Estimated capital expense', d: 'Estimated cost from B-2' },
  { k: 'class', f: 'b1', t: 'Classification & schedule', d: 'Asset type and dates' },
  { k: 'moc', f: 'b1', t: 'MOC screening', d: 'Safety & Environmental' },
  { k: 'files', f: 'b1', t: 'Attachments', d: 'Supporting documents' },
  { k: 'b2head', f: 'b2', t: 'Header', d: 'Subject · details from B-1' },
  { k: 'cost', f: 'b2', t: 'Cost items', d: 'Material, labor, total price' },
  { k: 'review', f: 'submit', t: 'Review & submit', d: 'Check and send' },
];
const idxOf = (k) => SECTIONS.findIndex((x) => x.k === k);
// Procedure §9 — General considerations and tips
const DOCS = [
  ['9.1 Major repair or replacement', ['Past maintenance records (frequency, types and annual cost of repairs)', 'Sketch of the process area; specifications of the equipment', 'Road / structural / piping / painting / insulation / foundation repair: pictures and site plans of deteriorated areas']],
  ['9.2 New equipment purchases', ['Rental or service cost history if replacing a rental or contract service', 'Vendor brochures, pictures, drawings and specifications']],
  ['9.3 Product quality improvement', ['Current process conditions and sources of the problems', 'Customer complaints and quality history', 'Sketches of major control points and areas of improvement']],
  ['9.4 Safety improvement', ['Sketch, picture or drawing of the deficient area', 'Applicable regulations and policies', 'Process hazard analysis, OSHA inspection or audit findings, incident investigation reports', 'Estimated OSHA recordables, fines or violations prevented']],
];

export default function ProposalEntry({ me, projects, editId, reload, flash }) {
  const editing = editId ? projects.find((p) => String(p.itemId) === String(editId)) : null;
  const [f, setF] = useState(() => (editing ? { ...fromItem(editing), ReplacesEquipment: !!editing.ReplacesEquipment }
    : { ...EMPTY, ReplacesEquipment: false, Plant: me.plant && PLANTS[me.plant] ? me.plant : EMPTY.Plant }));
  const [lines, setLines] = useState(() => (editing && parseLines(editing).length ? parseLines(editing).map((l) => ({ ...NEW_LINE, ...l })) : [NEW_LINE]));
  const [moc, setMoc] = useState(() => (editing ? parseMoc(editing) : {}));
  const [files, setFiles] = useState([]);
  const [sec, setSec] = useState(0);
  const [shown, setShown] = useState(new Set());
  const [preview, setPreview] = useState('b1');
  const [busy, setBusy] = useState(false);
  const [saveErr, setSaveErr] = useState('');

  const set = (k) => (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setF((s) => ({ ...s, [k]: v })); };
  const setLine = (i, k) => (e) => { const v = e.target.value; setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l))); };
  const setAns = (id, k, v) => setMoc((m) => ({ ...m, [id]: { ...(m[id] || {}), [k]: v } }));

  const keepNo = !!editing?.SubmittedOn;
  const projectNo = keepNo ? editing.ProjectNo : f.Plant === 'Other' ? (f.ManualProjectNo || '').trim()
    : nextProjectNo(projects.filter((x) => x.itemId !== editing?.itemId), f.Company, plantCodeOf(f), f.ProjectType);
  const totals = costTotals(f, lines);
  const big = totals.grand > LIMIT;

  // ---- validation, per section ----
  const err = {};
  if (!f.Title.trim()) err.Title = 'Enter a project name.';
  if (!f.CostCenter.trim()) err.CostCenter = 'Enter the cost center.';
  if (f.Plant === 'Other' && !f.PlantOther.trim()) err.PlantOther = 'Enter the plant name.';
  if (f.Plant === 'Other' && !projectNo) err.ManualProjectNo = 'Enter the project number assigned to your plant.';
  if (projectNo && projects.some((x) => x.ProjectNo === projectNo && x.itemId !== editing?.itemId)) err.ManualProjectNo = `Project No. ${projectNo} is already used.`;
  if (f.Urgent && !f.ApprovalRequiredBy) err.ApprovalRequiredBy = 'Urgent projects need a date.';
  if (!f.CurrentStatus.trim()) err.CurrentStatus = 'Describe the current problem and its root cause.';
  if (!f.Objectives.trim()) err.Objectives = 'Describe the improvement and what it must achieve.';
  if (!lines.some((l) => lineTotal(l) > 0)) err.lines = 'Add at least one line with a price.';
  if (!f.Classification) err.Classification = 'Choose Capitalization or Major Maintenance.';
  if (!f.TargetDate) err.TargetDate = 'Enter the proposed target date.';
  const missing = mocMissing(moc);
  missing.forEach((q) => { err[`moc_${q.id}`] = moc[q.id]?.a ? 'Add details for this item.' : 'Answer this question.'; });
  const KEYS = {
    project: ['Title', 'CostCenter', 'PlantOther', 'ManualProjectNo', 'ApprovalRequiredBy'], problem: ['CurrentStatus', 'Objectives'], cost: ['lines'],
    benefits: [], expense: [], b2head: [], class: ['Classification', 'TargetDate'], moc: MOC_QUESTIONS.map((q) => `moc_${q.id}`), files: [], review: [],
  };
  const secErr = (k) => KEYS[k].filter((x) => err[x]).length;
  const e = (k) => { const s = SECTIONS.findIndex((x) => KEYS[x.k].includes(k)); return shown.has(s) ? err[k] : undefined; };
  const go = (i) => { setShown((s) => new Set([...s, sec])); setSec(i); document.querySelector('.content')?.scrollTo?.(0, 0); };

  // ---- small field helpers (plain functions so inputs keep focus) ----
  const text = (k, label, { hint, ph, type = 'text', span, money, suffix, w } = {}) => (
    <Field label={label} error={e(k)} span={span}>
      {hint && <div className="hint">{hint}</div>}
      <div className={`affix ${money ? 'money' : ''}`} style={w ? { maxWidth: w } : undefined}>
        {money && <span>$</span>}
        <input className={`input ${e(k) ? 'bad' : ''}`} type={type} inputMode={NUMERIC.includes(k) ? 'decimal' : undefined} placeholder={ph} value={f[k] ?? ''} onChange={set(k)} />
        {suffix && <span>{suffix}</span>}
      </div>
    </Field>
  );
  const area = (k, label, { hint, ph, rows = 5 } = {}) => (
    <Field label={label} error={e(k)} span>
      {hint && <div className="hint">{hint}</div>}
      <textarea className={`input ${e(k) ? 'bad' : ''}`} rows={rows} placeholder={ph} value={f[k] ?? ''} onChange={set(k)} />
    </Field>
  );

  const save = async (submit) => {
    if (submit && Object.keys(err).length) {
      setShown(new Set(SECTIONS.map((_, i) => i)));
      const first = SECTIONS.findIndex((s) => secErr(s.k));
      setSec(first >= 0 ? first : SECTIONS.length - 1);
      return;
    }
    setBusy(true); setSaveErr('');
    try {
      const fields = {
        ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, NUMERIC.includes(k) ? (v === '' ? null : num(v)) : DATES.includes(k) ? (v ? `${v}T00:00:00Z` : null) : v])),
        ApprovalRequiredBy: f.Urgent && f.ApprovalRequiredBy ? `${f.ApprovalRequiredBy}T00:00:00Z` : null,
        ProjectNo: projectNo || `DRAFT-${Date.now().toString(36).toUpperCase()}`, Budget: totals.grand, DepreciationYears: totals.life,
        B2Lines: JSON.stringify(lines.filter((l) => l.desc || lineTotal(l) > 0)), MocScreen: JSON.stringify(moc), Step: 0,
        OriginatorEmail: editing?.OriginatorEmail || me.email, OriginatorName: editing?.OriginatorName || me.name,
      };
      const item = editing ? (await updateItem(LISTS.projects, editing.itemId, fields), { itemId: editing.itemId }) : await createItem(LISTS.projects, fields);
      for (const file of files) await uploadFile(fields.ProjectNo, file);
      if (submit) await submitToRoute({ ...editing, ...fields, itemId: item.itemId }, me);
      flash(submit ? `${fields.ProjectNo} submitted · Plant Manager notified, Safety & Environmental informed` : 'Draft saved');
      await reload();
      window.location.hash = `#/p/${item.itemId}`;
    } catch (x) { setSaveErr(x.message); setBusy(false); }
  };

  const nb = projectNoParts(f.Company, plantCodeOf(f), f.ProjectType);
  const S = SECTIONS[sec].k;
  const sheetProps = { f, lines, projectNo, totals, sigs: {}, preparer: editing?.OriginatorName || me.name, readOnly: true, attachments: files.map((x) => ({ name: x.name })) };

  return (
    <div className="page xwide">
      <div className="page-head">
        <div>
          <div className="kicker">{editing ? (editing.ReturnReason ? 'Returned · revise and resubmit' : 'Draft') : 'New B-1 proposal'}{projectNo ? ` · ${projectNo}` : ''}</div>
          <h1 className="h-display">{f.Title || 'Improvement proposal'}</h1>
        </div>
        <button className="btn btn-secondary" onClick={() => save(false)} disabled={busy}>Save draft</button>
      </div>
      {editing?.ReturnReason && <div className="notice"><Icon name="alert" color="var(--color-accent-700)" /><span>Returned — {editing.ReturnReason}</span></div>}

      <div className="form-tabs">
        {FORMS.map(([k, code, name]) => {
          const n = SECTIONS.reduce((a, x, i) => a + (x.f === k && shown.has(i) ? secErr(x.k) : 0), 0);
          return <button key={k} className={SECTIONS[sec].f === k ? 'on' : ''} onClick={() => go(SECTIONS.findIndex((x) => x.f === k))}><b>{code}</b><span>{name}</span>{n ? <span className="ft-n">{n}</span> : null}</button>;
        })}
      </div>
      <div className="entry">
        <aside className="entry-nav">
          <ol>
            {SECTIONS.map((s, i) => {
              if (s.f !== SECTIONS[sec].f) return null;
              const n = secErr(s.k), done = shown.has(i) && !n && s.k !== 'review';
              return (
                <li key={s.k}><button className={`${i === sec ? 'on' : ''} ${done ? 'ok' : ''} ${shown.has(i) && n ? 'bad' : ''}`} onClick={() => go(i)}>
                  <span className="sec-n">{done ? <Icon name="check" size={12} /> : i + 1}</span>
                  <span className="col"><span className="sec-t">{s.t}</span><span className="sec-d">{shown.has(i) && n ? `${n} to complete` : s.d}</span></span>
                </button></li>
              );
            })}
          </ol>
          <div className="entry-sum">
            <div><span>Project No.</span><b className="tnum">{projectNo || '—'}</b></div>
            <div><span>Total investment</span><b className="tnum">{fmt(totals.grand)}</b></div>
            <div><span>Payback</span><b className="tnum">{totals.payback}{totals.payback !== '—' ? ' yrs' : ''}</b></div>
            {big && <div className="entry-big">Over $1M — needs Dr. Young’s approval</div>}
          </div>
        </aside>

        <section className="entry-card">
          {(() => { const cur = SECTIONS[sec], inForm = SECTIONS.filter((x) => x.f === cur.f), form = FORMS.find((x) => x[0] === cur.f);
            return <div className="entry-head"><span className="kicker">{form[1]}{cur.f !== 'submit' ? ` · ${form[2]} · ${inForm.indexOf(cur) + 1} of ${inForm.length}` : ''}</span><h2>{cur.t}</h2></div>; })()}

          {S === 'project' && (
            <div className="form-grid">
              <Field label="Company"><select className="input" value={f.Company} onChange={set('Company')}>{Object.entries(COMPANIES).map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</select></Field>
              <Field label="Plant"><select className="input" value={f.Plant} onChange={set('Plant')}>
                {Object.entries(PLANTS).map(([k, c]) => <option key={k} value={k}>{k} ({c})</option>)}<option value="Other">Other plant…</option></select></Field>
              {f.Plant === 'Other' && <>
                {text('PlantOther', 'Plant name')}
                {text('ManualProjectNo', 'Project No.', { hint: 'Attachment 5 numbering applies to Lolita plants only — enter the number assigned to your plant.' })}
              </>}
              {f.Plant !== 'Other' && <>
                <Field label="Seq. no. letter (Attachment 5 example)"><Seg options={Object.entries(TYPES).map(([k, c]) => [k, `${c} · ${k}`])} value={f.ProjectType} onChange={(v) => setF((s) => ({ ...s, ProjectType: v }))} /></Field>
                <div className="numbox">
                  <span className="label-caps">Project No. (Attachment 5)</span>
                  <span className="numbox-v tnum">{projectNo}</span>
                  <span className="numbox-parts"><span><b>{nb.co}</b>company</span><span><b>{nb.plant}</b>plant</span><span><b>{nb.yy}</b>year</span><span><b>{nb.t}{projectNo.slice(-2)}</b>seq. no.</span></span>
                </div>
              </>}
              {text('Title', 'Project name', { span: true })}
              {text('CostCenter', 'Cost center')}
              {text('FormDate', 'Date', { type: 'date' })}
              <div className={`box col gap-8 ${f.Urgent ? 'accent' : ''}`} style={{ gridColumn: '1 / -1' }}>
                <label className="check"><input type="checkbox" checked={!!f.Urgent} onChange={set('Urgent')} /><span><b>Urgent</b> — every reviewer is asked to expedite (§6.1.4)</span></label>
                {f.Urgent && text('ApprovalRequiredBy', 'Approval required by', { type: 'date', w: 220 })}
              </div>
            </div>
          )}

          {S === 'problem' && (
            <div className="form-grid">
              {area('CurrentStatus', 'Current status', { hint: 'Current problems with corresponding root causes (§6.1)', rows: 6 })}
              {area('Objectives', 'Project objectives', { hint: 'Proposed improvement and its objectives (§6.1)', rows: 6 })}
              {text('OperationsPIC', 'Operations PIC')}
              {text('OperationsPICDate', 'Date', { type: 'date' })}
              <div className="col gap-12" style={{ gridColumn: '1 / -1' }}>
                <label className="check"><input type="checkbox" checked={!!f.ReplacesEquipment} onChange={set('ReplacesEquipment')} />Equipment replacement involved</label>
                {f.ReplacesEquipment && <div className="form-grid three">
                  {text('EquipResidualValue', 'Residual value', { money: true })}
                  {text('EquipYearsInService', 'Years in service', { suffix: 'yrs' })}
                  {text('EquipNewLife', 'New equipment operating life', { suffix: 'yrs' })}
                </div>}
              </div>
            </div>
          )}

          {S === 'b2head' && (
            <div className="form-grid">
              <div className="b2-from" style={{ gridColumn: '1 / -1' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><span className="label-caps">From the B-1</span><button className="btn btn-ghost" onClick={() => go(0)}>Edit in B-1</button></div>
                <div className="dl">
                  <span>Plant / Company</span><span>{f.Plant === 'Other' ? f.PlantOther || '—' : f.Plant} / {f.Company} · {COMPANIES[f.Company] || ''}</span>
                  <span>Project No.</span><span className="tnum">{projectNo || '—'}</span>
                  <span>Project Name</span><span>{f.Title || '—'}</span>
                  <span>Cost Center</span><span>{f.CostCenter || '—'}</span>
                  <span>Date</span><span>{f.FormDate || '—'}</span>
                </div>
              </div>
              {text('B2Subject', 'Subject', { span: true })}
            </div>
          )}

          {S === 'cost' && (
            <div className="col gap-12">
              <div className="lines">
                <div className="line-row head"><span>#</span><span>Sub-project</span><span>Description &amp; specification</span><span>Unit</span><span>Material &amp; equipment</span><span>Labor</span><span>Total</span><span /></div>
                {lines.map((l, i) => (
                  <div key={i} className="line-row">
                    <span className="line-n tnum">{i + 1}</span>
                    <input className="input" aria-label="Sub-project no." placeholder="Sub-project" value={l.subNo} onChange={setLine(i, 'subNo')} />
                    <input className="input" aria-label="Description" placeholder="Description & specification" value={l.desc} onChange={setLine(i, 'desc')} />
                    <input className="input" aria-label="Unit" placeholder="Unit" value={l.unit} onChange={setLine(i, 'unit')} />
                    <div className="affix money"><span>$</span><input className="input r" aria-label="Material & equipment" placeholder="Material" inputMode="decimal" value={l.mat} onChange={setLine(i, 'mat')} /></div>
                    <div className="affix money"><span>$</span><input className="input r" aria-label="Labor" placeholder="Labor" inputMode="decimal" value={l.lab} onChange={setLine(i, 'lab')} /></div>
                    <span className="line-total tnum">{fmt(lineTotal(l))}</span>
                    <button className="btn btn-icon" title="Remove line" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : [NEW_LINE]))}><Icon name="x" size={15} /></button>
                  </div>
                ))}
                <button className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setLines((ls) => [...ls, NEW_LINE])}><Icon name="plus" size={15} />Add line</button>
                {e('lines') && <div className="err">{e('lines')}</div>}
              </div>
              <div className="b2-total"><span>Total amount</span><span className="tnum">Material {fmt(totals.est.mat)}</span><span className="tnum">Labor {fmt(totals.est.lab)}</span><b className="tnum">{fmt(totals.b2)}</b></div>
            </div>
          )}

          {S === 'expense' && (
            <div className="col gap-12">
              <div className="hint row gap-8 wrap">Estimated cost — material and labor come from the B-2 Total Amount.<button className="btn btn-ghost" onClick={() => go(idxOf('cost'))}>Edit B-2</button></div>
              <div className="cost-sum">
                <h3>Estimated capital expense</h3>
                <div className="cost-grid">
                  <span /><span className="label-caps">Material</span><span className="label-caps">Labor</span><span className="label-caps">Overhead</span><span className="label-caps">Total</span>
                  <span>Estimated cost</span><b className="tnum">{fmt(totals.est.mat)}</b><b className="tnum">{fmt(totals.est.lab)}</b>
                  <div className="affix money"><span>$</span><input className="input r" inputMode="decimal" value={f.OverheadCost} onChange={set('OverheadCost')} /></div><b className="tnum">{fmt(totals.est.total)}</b>
                  <span>Other cost</span>
                  {['OtherCostMaterial', 'OtherCostLabor', 'OtherCostOverhead'].map((k) => <div key={k} className="affix money"><span>$</span><input className="input r" inputMode="decimal" value={f[k]} onChange={set(k)} /></div>)}
                  <b className="tnum">{fmt(totals.other.total)}</b>
                  <span className="cost-total">Total investment</span><span /><span /><span /><b className="tnum cost-total">{fmt(totals.grand)}</b>
                </div>
              </div>
            </div>
          )}

          {S === 'benefits' && (
            <div className="benefits">
              <div className="form-grid">
                {text('BenefitCostCenter', 'Benefit to cost center')}
                {text('BenefitPlant', 'Benefit to plant')}
                {text('QtyIncrease', 'Quantity increased', { suffix: 'lbs / month' })}
                {text('QtyRemark', 'Remark')}
                <Field label="Quality — off-grade reduced">
                  <div className="row gap-8"><div className="affix"><input className="input r" inputMode="decimal" placeholder="From" value={f.OffGradeFrom} onChange={set('OffGradeFrom')} /><span>%</span></div><span>→</span><div className="affix"><input className="input r" inputMode="decimal" placeholder="To" value={f.OffGradeTo} onChange={set('OffGradeTo')} /><span>%</span></div></div>
                </Field>
                {text('QualityRemark', 'Remark')}
                {text('CostSavingsMonthly', 'Cost savings', { money: true, suffix: '/ month' })}
                {text('SavingsRemark', 'Remark')}
                {text('OtherBenefits', 'Others')}
                {text('OtherRemark', 'Remark')}
                {text('OperatingCostYearly', 'Annualized operating cost', { money: true, suffix: '/ year', hint: 'Used in the payback formula (§4.3)' })}
              </div>
              <div className="payback">
                <span className="label-caps">Payback years · §4.3</span>
                <span className="big-num">{totals.payback}</span>
                <div className="dl tnum" style={{ fontSize: 13, gridTemplateColumns: '1fr auto' }}>
                  <span>Investment</span><span>{fmt(totals.grand)}</span>
                  <span>Yearly net savings</span><span>{fmt(num(f.CostSavingsMonthly) * 12 - num(f.OperatingCostYearly))}</span>
                  <span>Yearly depreciation</span><span>{fmt(totals.grand / totals.life)}</span>
                </div>
                <span className="muted" style={{ fontSize: 12 }}>Investment cost ÷ (yearly net savings + yearly depreciation cost). Yearly net savings = annualized total savings − annualized operating cost.</span>
              </div>
            </div>
          )}

          {S === 'class' && (
            <div className="form-grid">
              <Field label="Project classification" error={e('Classification')} span>
                <div className="choice">
                  {[['Capitalization', 'Long-term asset, life of 36 months or more (§4.6). Depreciated.'], ['Major Maintenance', 'Replacement of equipment or a part, typically expensed (§4.5).']].map(([v, d]) => (
                    <button key={v} type="button" className={f.Classification === v ? 'on' : ''} onClick={() => setF((s) => ({ ...s, Classification: v, AccountCode: v === 'Major Maintenance' ? '656000' : s.AccountCode === '656000' ? '134000' : s.AccountCode }))}>
                      <b>{v}</b><span>{d}</span>
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Asset type · account code"><select className="input" value={f.AccountCode} onChange={set('AccountCode')}>{ACCTS.map((a) => <option key={a.code} value={a.code}>{a.label}</option>)}</select></Field>
              {text('TargetDate', 'Proposed target date', { type: 'date' })}
              {text('ExecutingDept', 'Assign to project executing section / dept.')}
              {text('ExecCostCenter', 'C/C')}
              {area('Remark', 'Remark', { rows: 3 })}
            </div>
          )}

          {S === 'moc' && (
            <div className="col" style={{ gap: 'var(--space-4)' }}>
              <p className="intro" style={{ margin: 0 }}>Answer for the change this project makes. Every <b>Yes</b> or <b>Not sure</b> is flagged to the Safety or Environmental team as soon as you submit, so they can review it before equipment is bought.</p>
              {MOC_TEAMS.map((team) => (
                <div key={team} className="moc-group">
                  <div className="row" style={{ justifyContent: 'space-between' }}><h3>{team}</h3><span className="tag tag-neutral">{mocFlags(moc, team).length} flagged</span></div>
                  {MOC_QUESTIONS.filter((q) => q.team === team).map((q) => {
                    const a = moc[q.id] || {}, flag = a.a === 'Yes' || a.a === 'Not sure', er = e(`moc_${q.id}`);
                    return (
                      <div key={q.id} className={`moc-q ${flag ? 'flag' : ''} ${er ? 'bad' : ''}`}>
                        <div className="moc-row"><span className="moc-text">{q.q}</span>
                          <div className="seg seg-buttons yn">{ANSWERS.map((x) => <button key={x} type="button" className={`seg-opt ${a.a === x ? 'on' : ''}`} onClick={() => setAns(q.id, 'a', x)}>{x}</button>)}</div>
                        </div>
                        {flag && <textarea className="input" rows={2} placeholder="Describe the change and how it will be controlled" value={a.d || ''} onChange={(x) => setAns(q.id, 'd', x.target.value)} />}
                        {er && <div className="err">{er}</div>}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {S === 'files' && (
            <div className="form-grid">
              <div className="col gap-12">
                <label className="drop">
                  <Icon name="upload" size={22} color="var(--color-accent)" />
                  <span style={{ fontSize: 14 }}>Choose files to upload</span>
                  <span className="muted" style={{ fontSize: 12 }}>Saved to SharePoint › B1 Documents › {projectNo || 'project'}</span>
                  <input type="file" multiple onChange={(x) => { setFiles((s) => [...s, ...Array.from(x.target.files || [])]); x.target.value = ''; }} />
                </label>
                {files.map((x, i) => (
                  <div key={i} className="row gap-8" style={{ padding: '8px 0', borderBottom: '1px solid var(--color-divider)', fontSize: 13 }}>
                    <Icon name="file" size={15} /><span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.name}</span>
                    <span className="muted">{Math.max(1, Math.round(x.size / 1024))} KB</span>
                    <button className="btn btn-icon" style={{ width: 28, height: 28 }} onClick={() => setFiles((s) => s.filter((_, j) => j !== i))}><Icon name="x" size={13} /></button>
                  </div>
                ))}
              </div>
              <div className="col gap-8">
                <span className="label-caps">Procedure §9 · supporting documents</span>
                {DOCS.map(([h, items]) => <div key={h} className="col gap-4"><b style={{ fontSize: 13 }}>{h}</b>{items.map((t) => <div key={t} className="row gap-8" style={{ fontSize: 13, alignItems: 'flex-start' }}><span className="muted">–</span><span>{t}</span></div>)}</div>)}
              </div>
            </div>
          )}

          {S === 'review' && (
            <div className="col" style={{ gap: 'var(--space-4)' }}>
              <div className="review-list">
                {SECTIONS.filter((x) => x.f !== 'submit').map((s) => { const i = SECTIONS.indexOf(s);
                  const n = KEYS[s.k].filter((x) => err[x]).length;
                  return <button key={s.k} className={n ? 'bad' : 'ok'} onClick={() => go(i)}>{n ? <Icon name="alert" size={15} /> : <Icon name="check" size={15} />}<span>{s.f === 'b2' ? 'B-2' : 'B-1'} · {s.t}</span><span className="muted">{n ? `${n} to complete` : s.k === 'files' ? `${files.length} file${files.length === 1 ? '' : 's'}` : 'Complete'}</span></button>;
                })}
              </div>
                            <div className="route">
                <span className="label-caps">This B-1 and B-2 will go to</span>
                <ol>
                  <li>Plant Manager · {f.Plant === 'Other' ? f.PlantOther || 'your plant' : f.Plant}</li>
                  <li>Safety Team <span className="muted">({mocFlags(moc, 'Safety').length} flagged)</span> + Environmental Team <span className="muted">({mocFlags(moc, 'Environmental').length} flagged)</span></li>
                  <li>Plant Manager release</li><li>GM / VP</li><li>Division Office</li>
                  {big && <li>Dr. Young <span className="muted">(over $1,000,000)</span></li>}
                </ol>
              </div>
              <div className="tabs">
                {[['b1', 'B-1 preview'], ['b2', 'B-2 preview'], ['moc', 'MOC screening']].map(([k, l]) => <button key={k} className={preview === k ? 'on' : ''} onClick={() => setPreview(k)}>{l}</button>)}
              </div>
              <div className="sheet-wrap">{preview === 'b1' ? <B1Sheet {...sheetProps} /> : preview === 'b2' ? <B2Sheet {...sheetProps} /> : <MocSheet f={f} projectNo={projectNo} moc={moc} />}</div>
              {saveErr && <div className="notice"><Icon name="alert" /><span>{saveErr}</span></div>}
            </div>
          )}

          <div className="entry-foot">
            <button className="btn btn-secondary" onClick={() => go(Math.max(0, sec - 1))} disabled={sec === 0}>Back</button>
            {sec < SECTIONS.length - 1
              ? <button className="btn btn-primary" onClick={() => go(sec + 1)}>Next: {SECTIONS[sec + 1].f !== SECTIONS[sec].f ? (SECTIONS[sec + 1].f === 'b2' ? 'B-2 Cost Estimation' : 'Review & submit') : SECTIONS[sec + 1].t}</button>
              : <button className="btn btn-primary" onClick={() => save(true)} disabled={busy}>{busy ? 'Submitting…' : 'Submit to Plant Manager'}</button>}
          </div>
        </section>
      </div>
    </div>
  );
}
