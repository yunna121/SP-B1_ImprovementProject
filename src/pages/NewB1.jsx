import { useMemo, useState } from 'react';
import { Field, Icon, PageHead, Seg } from '../ui';
import { ACCTS, PLANTS, TIPS, TYPES, depLife, fmt, lineTotal, nextProjectNo, num, parseLines, payback } from '../b1';
import { LISTS, createItem, updateItem, uploadFile } from '../graph';

const EMPTY = {
  Title: '', Plant: 'BOPP', ProjectType: 'Mechanical', CostCenter: '', ExecutingDept: 'Maintenance', TargetDate: '',
  Urgent: false, ApprovalRequiredBy: '', CurrentStatus: '', RootCause: '', Objectives: '',
  ReplacesEquipment: false, EquipResidualValue: '', EquipYearsInService: '', EquipNewLife: '',
  QtyIncrease: '', OffGradeFrom: '', OffGradeTo: '', CostSavingsMonthly: '', OperatingCostYearly: '', OtherBenefits: '',
  Classification: 'Capitalization', AccountCode: '134000',
};
const NEW_LINE = { desc: '', unit: '1 lot', mat: '', lab: '' };
const STEPS = ['Project', 'Problem & objectives', 'Benefits & payback', 'Cost · B\u20112', 'Documents & submit'];
const NUMERIC = ['EquipResidualValue', 'EquipYearsInService', 'EquipNewLife', 'QtyIncrease', 'OffGradeFrom', 'OffGradeTo', 'CostSavingsMonthly', 'OperatingCostYearly'];
const dateIn = (d) => (d ? String(d).slice(0, 10) : '');

export default function NewB1({ me, projects, editId, reload, flash }) {
  const editing = editId ? projects.find((p) => String(p.itemId) === String(editId)) : null;
  const [f, setF] = useState(() => (editing ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, k.endsWith('Date') || k === 'ApprovalRequiredBy' ? dateIn(editing[k]) : editing[k] ?? EMPTY[k]])) : EMPTY));
  const [lines, setLines] = useState(() => (editing && parseLines(editing).length ? parseLines(editing) : [NEW_LINE]));
  const [files, setFiles] = useState([]);
  const [step, setStep] = useState(1);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setF((s) => ({ ...s, [k]: v })); setErr((x) => ({ ...x, [k]: '' })); };
  const setLine = (i, k) => (e) => { const v = e.target.value; setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l))); setErr((x) => ({ ...x, lines: '' })); };

  const projectNo = editing?.ProjectNo || nextProjectNo(projects, f.Plant, f.ProjectType);
  const inv = lines.reduce((s, l) => s + lineTotal(l), 0);
  const life = depLife(f.Classification, f.EquipNewLife);
  const calc = useMemo(() => ({ pb: payback(inv, f.CostSavingsMonthly, f.OperatingCostYearly, life), net: num(f.CostSavingsMonthly) * 12 - num(f.OperatingCostYearly), dep: life ? inv / life : 0 }), [inv, f, life]);

  const validate = (s) => {
    const e = {};
    if (s === 1) { if (!f.Title.trim()) e.Title = 'Give the project a name.'; if (!f.CostCenter.trim()) e.CostCenter = 'Cost center is required.'; if (f.Urgent && !f.ApprovalRequiredBy) e.ApprovalRequiredBy = 'Set the date approval is needed by.'; }
    if (s === 2) { if (!f.CurrentStatus.trim()) e.CurrentStatus = 'Describe the current problem.'; if (!f.Objectives.trim()) e.Objectives = 'State the objectives.'; }
    if (s === 4 && !lines.some((l) => lineTotal(l) > 0)) e.lines = 'Add at least one priced line.';
    setErr(e);
    return !Object.keys(e).length;
  };
  const next = () => validate(step) && setStep(step + 1);

  const save = async (submit) => {
    if (submit) for (const s of [1, 2, 4]) if (!validate(s)) return setStep(s);
    setBusy(true);
    try {
      const fields = {
        ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, NUMERIC.includes(k) ? (v === '' ? null : num(v)) : v])),
        TargetDate: f.TargetDate || null, ApprovalRequiredBy: f.Urgent && f.ApprovalRequiredBy ? f.ApprovalRequiredBy : null,
        ProjectNo: projectNo, Budget: inv, DepreciationYears: life, B2Lines: JSON.stringify(lines.filter((l) => l.desc || lineTotal(l) > 0)),
        Step: submit ? 2 : 0, ReturnReason: submit ? '' : editing?.ReturnReason || '', OriginatorEmail: me.email, OriginatorName: me.name, WaitingSince: new Date().toISOString(),
      };
      const item = editing ? (await updateItem(LISTS.projects, editing.itemId, fields), { itemId: editing.itemId }) : await createItem(LISTS.projects, fields);
      for (const file of files) await uploadFile(projectNo, file);
      if (submit) await createItem(LISTS.approvals, { Title: projectNo, ProjectItemId: Number(item.itemId), Step: 0, Action: 'Submitted B-1 & B-2', ByName: me.name, ByEmail: me.email, Comment: '' });
      flash(submit ? `${projectNo} submitted to Section Head` : 'Draft saved to SharePoint');
      await reload();
      window.location.hash = `#/p/${item.itemId}`;
    } catch (e) {
      setErr({ save: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page narrow">
      <PageHead kicker={`Attachment 1 & 2 · Project no. ${projectNo}`} title="Improvement proposal & capital report">
        <button className="btn btn-ghost" onClick={() => save(false)} disabled={busy}>Save draft</button>
      </PageHead>
      {editing?.ReturnReason && <div className="notice"><Icon name="alert" color="var(--color-accent-700)" /><span>Returned: {editing.ReturnReason}</span></div>}

      <ol className="wiz">
        {STEPS.map((t, i) => (
          <li key={t}><button className={i + 1 === step ? 'cur' : i + 1 < step ? 'done' : ''} onClick={() => (i + 1 < step || validate(step)) && setStep(Math.min(i + 1, step + 1))}>
            <span className="tnum" style={{ fontSize: 11 }}>{String(i + 1).padStart(2, '0')}</span><span className="wiz-t">{t}</span>
          </button></li>
        ))}
      </ol>

      {step === 1 && (
        <section className="grid-auto">
          <Field label="Project name" error={err.Title} span><input className="input" value={f.Title} onChange={set('Title')} placeholder="e.g. Extruder #3 screw & barrel replacement" /></Field>
          <Field label="Plant"><select className="input" value={f.Plant} onChange={set('Plant')}>{Object.entries(PLANTS).map(([k, c]) => <option key={k} value={k}>{k} · plant code {c}</option>)}</select></Field>
          <Field label="Cost center" error={err.CostCenter}><input className="input tnum" value={f.CostCenter} onChange={set('CostCenter')} placeholder="4120" /></Field>
          <Field label="Project type · sets the sequence letter" span><Seg options={Object.keys(TYPES).map((k) => [k, `${k} · ${TYPES[k]}`])} value={f.ProjectType} onChange={(v) => setF((s) => ({ ...s, ProjectType: v }))} /></Field>
          <Field label="Executing section / dept."><input className="input" value={f.ExecutingDept} onChange={set('ExecutingDept')} /></Field>
          <Field label="Proposed target completion"><input className="input" type="date" value={f.TargetDate} onChange={set('TargetDate')} /></Field>
          <div className={`box col gap-8 ${f.Urgent ? 'accent' : ''}`} style={{ gridColumn: '1 / -1' }}>
            <label className="check"><input type="checkbox" checked={f.Urgent} onChange={set('Urgent')} />Mark as <strong style={{ fontWeight: 600 }}>URGENT</strong> — every department on the route is asked to expedite review (§6.1.4)</label>
            {f.Urgent && <div className="row gap-12 wrap" style={{ fontSize: 13 }}>Approval required by <input className="input" type="date" style={{ width: 'auto' }} value={f.ApprovalRequiredBy} onChange={set('ApprovalRequiredBy')} /></div>}
            {err.ApprovalRequiredBy && <div className="err">{err.ApprovalRequiredBy}</div>}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="grid-auto">
          <Field label="Current status — the problem" error={err.CurrentStatus}><textarea className="input" value={f.CurrentStatus} onChange={set('CurrentStatus')} placeholder="What is happening today, how often, and what it costs." /></Field>
          <Field label="Root cause"><textarea className="input" value={f.RootCause} onChange={set('RootCause')} placeholder="Why it is happening." /></Field>
          <Field label="Proposed improvement & objectives" error={err.Objectives} span><textarea className="input" value={f.Objectives} onChange={set('Objectives')} placeholder="What will be done and what it must achieve." /></Field>
          <div className="col gap-12 rule-top" style={{ gridColumn: '1 / -1' }}>
            <label className="check"><input type="checkbox" checked={f.ReplacesEquipment} onChange={set('ReplacesEquipment')} />This project replaces existing equipment</label>
            {f.ReplacesEquipment && (
              <div className="grid-auto">
                <Field label="Residual value ($)"><input className="input tnum" inputMode="decimal" value={f.EquipResidualValue} onChange={set('EquipResidualValue')} /></Field>
                <Field label="Years in service"><input className="input tnum" inputMode="decimal" value={f.EquipYearsInService} onChange={set('EquipYearsInService')} /></Field>
                <Field label="New equip. operating life (yrs)"><input className="input tnum" inputMode="decimal" value={f.EquipNewLife} onChange={set('EquipNewLife')} /></Field>
              </div>
            )}
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="grid-auto" style={{ gap: 'var(--space-6)' }}>
          <div className="col gap-12">
            <h3 style={{ fontSize: 22, margin: 0 }}>Expected benefits</h3>
            <div className="grid-2">
              <Field label="Quantity increased (lbs / month)" span><input className="input tnum" inputMode="decimal" value={f.QtyIncrease} onChange={set('QtyIncrease')} /></Field>
              <Field label="Off-grade from (%)"><input className="input tnum" inputMode="decimal" value={f.OffGradeFrom} onChange={set('OffGradeFrom')} /></Field>
              <Field label="Off-grade to (%)"><input className="input tnum" inputMode="decimal" value={f.OffGradeTo} onChange={set('OffGradeTo')} /></Field>
              <Field label="Cost savings ($ / month)"><input className="input tnum" inputMode="decimal" value={f.CostSavingsMonthly} onChange={set('CostSavingsMonthly')} /></Field>
              <Field label="Added operating cost ($ / year)"><input className="input tnum" inputMode="decimal" value={f.OperatingCostYearly} onChange={set('OperatingCostYearly')} /></Field>
              <Field label="Other benefits" span><input className="input" value={f.OtherBenefits} onChange={set('OtherBenefits')} placeholder="Safety, compliance, asset life…" /></Field>
            </div>
            <h3 style={{ fontSize: 22, margin: 'var(--space-2) 0 0' }}>Classification</h3>
            <div><Seg options={['Capitalization', 'Major Maintenance']} value={f.Classification} onChange={(v) => setF((s) => ({ ...s, Classification: v, AccountCode: v === 'Capitalization' ? '134000' : '656000' }))} /></div>
            <Field label="Asset type · account code (Attachment 5)"><select className="input" value={f.AccountCode} onChange={set('AccountCode')}>{ACCTS.map((a) => <option key={a.code} value={a.code}>{a.label}</option>)}</select></Field>
          </div>
          <div className="col gap-12 side-rule">
            <div className="kicker">Payback years · §4.3</div>
            <div className="big-num">{calc.pb}</div>
            <div className="dl tnum rule-top" style={{ fontSize: 13, gridTemplateColumns: '1fr auto' }}>
              <span>Investment cost (from B-2)</span><span>{fmt(inv)}</span>
              <span>Yearly net savings</span><span>{fmt(calc.net)}</span>
              <span>Yearly depreciation · {f.Classification === 'Capitalization' ? `${life} yrs` : '18 mo'}</span><span>{fmt(calc.dep)}</span>
            </div>
            <p className="muted justify" style={{ margin: 0, fontSize: 12 }}>Investment ÷ (yearly net savings + yearly depreciation). Net savings are annualized savings less annualized operating cost. The Division Office checks this figure is achievable.</p>
          </div>
        </section>
      )}

      {step === 4 && (
        <section className="col gap-12">
          <h3 style={{ fontSize: 22, margin: 0 }}>Capital project cost estimation · B-2</h3>
          <div className="table-wrap">
            <table className="table" style={{ minWidth: 720 }}>
              <thead><tr><th style={{ width: 40 }}>Item</th><th>Description &amp; specification</th><th style={{ width: 96 }}>Unit</th><th className="num" style={{ width: 140 }}>Material &amp; equip.</th><th className="num" style={{ width: 120 }}>Labor</th><th className="num" style={{ width: 120 }}>Total</th><th style={{ width: 40 }} /></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td className="tnum">{i + 1}</td>
                    <td><input className="input" value={l.desc} onChange={setLine(i, 'desc')} /></td>
                    <td><input className="input" value={l.unit} onChange={setLine(i, 'unit')} /></td>
                    <td><input className="input num" inputMode="decimal" value={l.mat} onChange={setLine(i, 'mat')} /></td>
                    <td><input className="input num" inputMode="decimal" value={l.lab} onChange={setLine(i, 'lab')} /></td>
                    <td className="num">{fmt(lineTotal(l))}</td>
                    <td><button className="btn btn-icon" style={{ width: 30, height: 30 }} title="Remove line" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : [NEW_LINE]))}><Icon name="x" size={15} /></button></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr>
                <td /><td colSpan={2}><button className="btn btn-ghost" onClick={() => setLines((ls) => [...ls, NEW_LINE])}><Icon name="plus" size={15} />Add line</button></td>
                <td className="num" style={{ padding: 'var(--space-2)' }}>{fmt(lines.reduce((s, l) => s + num(l.mat), 0))}</td>
                <td className="num" style={{ padding: 'var(--space-2)' }}>{fmt(lines.reduce((s, l) => s + num(l.lab), 0))}</td>
                <td className="num h-name" style={{ padding: 'var(--space-2)' }}>{fmt(inv)}</td><td />
              </tr></tfoot>
            </table>
          </div>
          {err.lines && <div className="err">{err.lines}</div>}
        </section>
      )}

      {step === 5 && (
        <section className="grid-auto" style={{ gap: 'var(--space-6)' }}>
          <div className="col gap-12">
            <h3 style={{ fontSize: 22, margin: 0 }}>Supporting documents</h3>
            <label className="drop">
              <Icon name="upload" size={22} color="var(--color-accent)" />
              <span style={{ fontSize: 14 }}>Choose files to upload</span>
              <span className="muted tnum" style={{ fontSize: 12 }}>Saved to SharePoint › B1 Documents › {projectNo}</span>
              <input type="file" multiple onChange={(e) => setFiles((x) => [...x, ...Array.from(e.target.files || [])])} />
            </label>
            <div className="col">
              {files.map((file, i) => (
                <div key={i} className="row gap-8" style={{ padding: '8px 0', borderBottom: '1px solid var(--color-divider)', fontSize: 13 }}>
                  <Icon name="file" size={15} /><span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{file.name}</span>
                  <span className="muted">{Math.max(1, Math.round(file.size / 1024))} KB</span>
                  <button className="btn btn-icon" style={{ width: 26, height: 26 }} onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}><Icon name="x" size={13} /></button>
                </div>
              ))}
            </div>
            <div className="col gap-6">
              <div className="label-caps">Recommended for {f.ProjectType} projects · §9</div>
              {TIPS[f.ProjectType].map((t) => <div key={t} style={{ display: 'grid', gridTemplateColumns: '14px 1fr', gap: 8, fontSize: 13 }}><span style={{ color: 'var(--color-accent)' }}>—</span><span>{t}</span></div>)}
            </div>
          </div>
          <div className="col gap-12">
            <h3 style={{ fontSize: 22, margin: 0 }}>Review</h3>
            <div className="dl rule-top">
              <span>Project</span><span>{f.Title || '—'}</span>
              <span>Number</span><span className="tnum">{projectNo}</span>
              <span>Estimate</span><span className="tnum">{fmt(inv)}</span>
              <span>Payback</span><span className="tnum">{calc.pb} years</span>
              <span>Class</span><span>{f.Classification} · {f.AccountCode}</span>
              <span>Urgent</span><span>{f.Urgent ? `Yes · needed by ${f.ApprovalRequiredBy}` : 'No'}</span>
            </div>
            <p className="muted justify" style={{ fontSize: 13, margin: 0 }}>On submit the B-1 and B-2 are saved to the “B1 Projects” list and routed to the Section Head, then Plant / Operations Manager, Controller, GM / VP, Division Office and Division Head.</p>
            {err.save && <div className="notice"><Icon name="alert" /><span>{err.save}</span></div>}
          </div>
        </section>
      )}

      <div className="wiz-foot">
        <button className="btn btn-secondary" onClick={() => { setErr({}); setStep(Math.max(1, step - 1)); }} disabled={step === 1}>Back</button>
        {step < 5 ? <button className="btn btn-primary" onClick={next}>Continue</button> : <button className="btn btn-primary" onClick={() => save(true)} disabled={busy}>{busy ? 'Submitting…' : 'Submit to Section Head'}</button>}
      </div>
    </div>
  );
}
