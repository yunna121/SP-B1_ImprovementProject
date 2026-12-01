import { Icon } from '../ui';
import { ACCTS, COMPANIES, PLANTS, TYPES, depLife, fmt, fmtDate, lineTotal, nextProjectNo, num, parseLines, payback, plantCodeOf, plantNameOf, projectNoParts } from '../b1';
import { MOC_QUESTIONS, mocSummary } from '../moc';

// ---------- form model (mirrors the paper B-1 / B-2) ----------
const today = () => new Date().toISOString().slice(0, 10);
export const EMPTY = {
  Title: '', Company: import.meta.env.VITE_COMPANY_CODE || 'D1', Plant: 'BOPP', PlantOther: '', PlantCode: '', ManualProjectNo: '', ProjectType: 'Mechanical', CostCenter: '', FormDate: today(), Urgent: false, ApprovalRequiredBy: '',
  CurrentStatus: '', Objectives: '', OperationsPIC: '', OperationsPICDate: '',
  EquipResidualValue: '', EquipYearsInService: '', EquipNewLife: '',
  BenefitCostCenter: '', BenefitPlant: '', OperatingCostYearly: '',
  QtyIncrease: '', QtyRemark: '', OffGradeFrom: '', OffGradeTo: '', QualityRemark: '', CostSavingsMonthly: '', SavingsRemark: '', OtherBenefits: '', OtherRemark: '',
  OverheadCost: '', OtherCostMaterial: '', OtherCostLabor: '', OtherCostOverhead: '',
  Classification: '', AccountCode: '134000', TargetDate: '', ExecutingDept: '', ExecCostCenter: '', Remark: '', B2Subject: '',
};
export const NUMERIC = ['EquipResidualValue', 'EquipYearsInService', 'EquipNewLife', 'OperatingCostYearly', 'QtyIncrease', 'OffGradeFrom', 'OffGradeTo', 'CostSavingsMonthly', 'OverheadCost', 'OtherCostMaterial', 'OtherCostLabor', 'OtherCostOverhead'];
export const DATES = ['FormDate', 'ApprovalRequiredBy', 'OperationsPICDate', 'TargetDate'];
export const NEW_LINE = { subNo: '', desc: '', unit: '', mat: '', lab: '', remark: '' };
const ROWS_PER_PAGE = 12;

export function fromItem(p) {
  return Object.fromEntries(Object.keys(EMPTY).map((k) => {
    const v = p[k];
    if (v === undefined || v === null) return [k, k === 'FormDate' ? '' : EMPTY[k]];
    if (DATES.includes(k)) return [k, String(v).slice(0, 10)];
    if (NUMERIC.includes(k)) return [k, String(v)];
    return [k, v];
  }));
}

export function costTotals(f, lines) {
  const est = { mat: lines.reduce((s, l) => s + num(l.mat), 0), lab: lines.reduce((s, l) => s + num(l.lab), 0), oh: num(f.OverheadCost) };
  est.total = est.mat + est.lab + est.oh;
  const other = { mat: num(f.OtherCostMaterial), lab: num(f.OtherCostLabor), oh: num(f.OtherCostOverhead) };
  other.total = other.mat + other.lab + other.oh;
  const life = depLife(f.Classification || 'Capitalization', f.EquipNewLife);
  const grand = est.total + other.total;
  return { est, other, grand, b2: est.mat + est.lab, life, payback: payback(grand, f.CostSavingsMonthly, f.OperatingCostYearly, life) };
}

// Signature boxes on the paper form ← electronic approvals
export function sigsFor(p, approvals = []) {
  if (!(p.Step > 0)) return {};
  const h = approvals.filter((a) => String(a.ProjectItemId) === String(p.itemId) && a.Action !== 'Returned').sort((a, b) => String(a.Created).localeCompare(String(b.Created)));
  const pick = (f) => { const a = [...h].reverse().find(f); return a ? { by: a.ByName, at: a.Created } : null; };
  return {
    by: pick((a) => a.Action === 'Submitted' || a.Action === 'Resubmitted'),
    pm: pick((a) => a.Role === 'PlantManager'),
    gm: pick((a) => a.Role === 'GMVP'),
    div: pick((a) => a.Role === 'Division'),
    gp: pick((a) => a.Role === 'President'),
  };
}

export function sheetView(p, approvals = []) {
  const f = fromItem(p), lines = parseLines(p);
  return { f, lines, projectNo: p.ProjectNo, totals: costTotals(f, lines), sigs: sigsFor(p, approvals), preparer: p.OriginatorName };
}

// ---------- the sheets ----------
function useCells({ f, set, err = {}, readOnly }) {
  const shown = (k, type) => { const v = f[k]; if (v === '' || v == null) return ''; return type === 'date' ? fmtDate(v) : NUMERIC.includes(k) && !['OffGradeFrom', 'OffGradeTo', 'EquipYearsInService', 'EquipNewLife', 'QtyIncrease'].includes(k) ? fmt(v) : v; };
  const inp = (k, { type = 'text', w, right, ph } = {}) => readOnly
    ? <span className={`sv ${right ? 'r' : ''}`} style={w ? { flex: `0 0 ${w}px`, minWidth: w } : undefined}>{shown(k, type)}</span>
    : <input className={`si ${right ? 'r' : ''} ${err[k] ? 'bad' : ''}`} style={w ? { flex: `0 0 ${w}px`, width: w, minWidth: w } : undefined} type={type} inputMode={NUMERIC.includes(k) ? 'decimal' : undefined} value={f[k] ?? ''} placeholder={ph} onChange={set(k)} />;
  const area = (k, rows = 4) => readOnly
    ? <div className="sa ro">{f[k] || ''}</div>
    : <textarea className={`sa ${err[k] ? 'bad' : ''}`} rows={rows} value={f[k] ?? ''} onChange={set(k)} />;
  const box = (k, on, onChange) => readOnly
    ? <span className="cb" aria-checked={on}>{on ? '✕' : ''}</span>
    : <input type="checkbox" className="chk" checked={!!on} onChange={onChange || set(k)} />;
  return { inp, area, box };
}

const Sig = ({ s, fallback }) => (
  <div className="sig-v">{s ? <><span>{s.by}</span><span className="muted">{fmtDate(s.at)}</span></> : fallback ? <span className="muted">{fallback}</span> : null}</div>
);

export function B1Sheet(props) {
  const { f, setF, projectNo, totals: t, sigs = {}, readOnly, files = [], onAddFiles, onRemoveFile, err = {}, preparer } = props;
  const { inp, area, box } = useCells(props);
  const SIG = [['Inteplast Group President', 'gp', 'Over $1M only'], ["President's Office", 'po', ''], ['Division President', 'div'], ['Affiliated Co. GM / VP / President', 'gm'], ['Plant / Operations Manager', 'pm'], ['Section / Dept. Head', 'sh', ''], ['Proposed By', 'by']];
  // Lolita plants: company code follows the plant (IBS → D3, the AmTopp plants → D1); still editable
  const onPlant = props.set ? props.set('Plant') : undefined;
  const setCls = (v) => setF((s) => ({ ...s, Classification: s.Classification === v ? '' : v, AccountCode: v === 'Major Maintenance' ? '656000' : s.AccountCode === '656000' ? '134000' : s.AccountCode }));

  return (
    <div className="sheet">
      <div className="sheet-att">Attachment 1</div>
      <h2 className="sheet-title">Improvement Proposal and Capital Report</h2>
      <table className="sheet-t">
        <colgroup><col style={{ width: '19%' }} /><col /></colgroup>
        <tbody>
          <tr><td colSpan={2} className="pad">
            <div className="hdr">
              <div className="hdr-f">
                {!readOnly && <div className="lf span2 noprint"><span>Company:</span><select className="si" value={f.Company} onChange={props.set('Company')}>{Object.entries(COMPANIES).map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</select></div>}
                <div className="lf"><span>Plant:</span>{readOnly ? <span className="sv">{plantNameOf(f)}</span> : <>
                  <select className="si" value={f.Plant} onChange={onPlant}>{Object.entries(PLANTS).map(([k, c]) => <option key={k} value={k}>{k} ({c})</option>)}<option value="Other">Other plant…</option></select>
                  {f.Plant === 'Other' && <>
                    <input className={`si ${err.PlantOther ? 'bad' : ''}`} placeholder="Plant name" value={f.PlantOther} onChange={props.set('PlantOther')} />
                  </>}
                </>}</div>
                <label className="lf"><span>Cost Center:</span>{inp('CostCenter')}</label>
                <div className="lf"><span>Project No.:</span>{!readOnly && f.Plant === 'Other'
                  ? <input className={`si tnum ${err.ManualProjectNo ? 'bad' : ''}`} placeholder="Assigned number" value={f.ManualProjectNo} onChange={(e) => setF((s) => ({ ...s, ManualProjectNo: e.target.value.toUpperCase() }))} />
                  : <span className="sv tnum calc">{projectNo}</span>}
                  {!readOnly && f.Plant !== 'Other' && <select className="si type-pick noprint" title="Sequence letter (e.g. M: Mechanical, E: Electrical)" value={f.ProjectType} onChange={props.set('ProjectType')}>{Object.entries(TYPES).map(([k, c]) => <option key={k} value={k}>{c} · {k}</option>)}</select>}
                </div>
                <label className="lf"><span>Date:</span>{inp('FormDate', { type: 'date' })}</label>
                {!readOnly && (f.Plant === 'Other'
                  ? <div className="span2 noprint no-hint">Attachment 5 applies to Lolita plants only — for other plants the project number is assigned separately. Enter the number you were given.</div>
                  : (() => { const x = projectNoParts(f.Company, plantCodeOf(f), f.ProjectType); return (
                  <div className="span2 noprint no-hint">Project no. = <b>{x.co}</b> company · <b>{x.plant}</b> plant · <b>{x.yy}</b> year · <b>{x.t}{projectNo.slice(-2)}</b> seq. no. (Attachment 5)</div>); })())}
                <label className="lf span2"><span>Project Name:</span>{inp('Title')}</label>
              </div>
              <div className={`urgent ${err.ApprovalRequiredBy ? 'bad' : ''}`}>
                <label className="lf"><b>URGENT</b>{box('Urgent', f.Urgent)}</label>
                <span>Approval Required by:</span>
                {inp('ApprovalRequiredBy', { type: 'date' })}
              </div>
            </div>
          </td></tr>

          <tr><th>Current Status</th><td>{area('CurrentStatus', 4)}</td></tr>

          <tr><th>Project Objectives</th><td className="nopad">
            {area('Objectives', 5)}
            <div className="pad row-end">
              <label className="lf"><span>Operations PIC:</span>{inp('OperationsPIC', { w: 150 })}</label>
              <label className="lf"><span>Date:</span>{inp('OperationsPICDate', { type: 'date', w: 140 })}</label>
            </div>
            <div className="sub">
              <div className="small">Complete this section if equipment replacement involved</div>
              <div className="row3">
                <label className="lf"><span>Residual Value:</span>{inp('EquipResidualValue', { right: true })}</label>
                <label className="lf"><span>Years in Service:</span>{inp('EquipYearsInService', { right: true })}</label>
                <label className="lf"><span>New Equip. Op. Life:</span>{inp('EquipNewLife', { right: true })}</label>
              </div>
            </div>
          </td></tr>

          <tr><th>Expected Benefits</th><td className="nopad">
            <div className="pad row3">
              <label className="lf"><span>Benefit to Cost Center:</span>{inp('BenefitCostCenter')}</label>
              <label className="lf"><span>Plant:</span>{inp('BenefitPlant')}</label>
              <label className="lf" title="Investment ÷ (yearly net savings + yearly depreciation) — §4.3"><span>Payback (Year):</span><span className="sv r tnum calc">{t.payback}</span></label>
            </div>
            <table className="inner">
              <colgroup><col style={{ width: '24%' }} /><col style={{ width: '42%' }} /><col /></colgroup>
              <thead><tr><th>Item</th><th>Benefit</th><th>Remark</th></tr></thead>
              <tbody>
                <tr><td>Quantity Increased</td><td><div className="lf">{inp('QtyIncrease', { right: true })}<span>(Lbs./Month)</span></div></td><td>{inp('QtyRemark')}</td></tr>
                <tr><td>Quality Off-Grade Reduced</td><td><div className="lf"><span>From</span>{inp('OffGradeFrom', { right: true, w: 60 })}<span>(%) To</span>{inp('OffGradeTo', { right: true, w: 60 })}<span>(%)</span></div></td><td>{inp('QualityRemark')}</td></tr>
                <tr><td>Cost Savings</td><td><div className="lf">{inp('CostSavingsMonthly', { right: true })}<span>($/Month)</span></div></td><td>{inp('SavingsRemark')}</td></tr>
                <tr><td>Others</td><td>{inp('OtherBenefits')}</td><td>{inp('OtherRemark')}</td></tr>
              </tbody>
            </table>
            <div className="pad lf" style={{ flexWrap: 'wrap', alignItems: 'center', whiteSpace: 'normal' }}>
              <span>Attachment:</span>
              {readOnly ? (props.attachments?.length ? props.attachments.map((x) => <a key={x.name} className="file-chip" href={x.webUrl} target="_blank" rel="noreferrer">{x.name}</a>) : <span className="muted small">None</span>) : <>
                {files.map((x, i) => <span key={i} className="file-chip">{x.name}<button className="noprint" onClick={() => onRemoveFile(i)} title="Remove"><Icon name="x" size={11} /></button></span>)}
                <label className="btn btn-ghost noprint" style={{ padding: '2px 6px', fontSize: 12 }}><Icon name="upload" size={13} />Add files<input type="file" multiple hidden onChange={(e) => { onAddFiles(Array.from(e.target.files || [])); e.target.value = ''; }} /></label>
              </>}
            </div>
          </td></tr>

          <tr><th>Estimated Capital Expense</th><td className="nopad">
            <table className="inner">
              <colgroup><col style={{ width: '20%' }} /><col /><col /><col /><col /></colgroup>
              <thead><tr><th>Item</th><th>Material</th><th>Labor</th><th>Overhead</th><th>Total</th></tr></thead>
              <tbody>
                <tr><td>Estimated Cost</td><td className="r tnum calc" title="From B-2 Material & Equipment">{fmt(t.est.mat)}</td><td className="r tnum calc" title="From B-2 Labor">{fmt(t.est.lab)}</td><td>{inp('OverheadCost', { right: true })}</td><td className="r tnum calc">{fmt(t.est.total)}</td></tr>
                <tr><td>Other Cost</td><td>{inp('OtherCostMaterial', { right: true })}</td><td>{inp('OtherCostLabor', { right: true })}</td><td>{inp('OtherCostOverhead', { right: true })}</td><td className="r tnum calc">{fmt(t.other.total)}</td></tr>
                <tr><td colSpan={4} className="r small">Total investment</td><td className={`r tnum calc strong ${err.lines ? 'bad' : ''}`}>{fmt(t.grand)}</td></tr>
              </tbody>
            </table>
          </td></tr>

          <tr><th>Project Classification</th><td className={`pad ${err.Classification ? 'bad-cell' : ''}`}>
            <div className="lf" style={{ gap: 18 }}>
              <label className="lf"><span>Capitalization:</span>{box('', f.Classification === 'Capitalization', () => setCls('Capitalization'))}</label>
              <label className="lf"><span>Major Maintenance:</span>{box('', f.Classification === 'Major Maintenance', () => setCls('Major Maintenance'))}</label>
            </div>
            <div className="row-split" style={{ marginTop: 8 }}>
              <label className="lf"><span>Asset Type:</span>{readOnly ? <span className="sv">{ACCTS.find((a) => a.code === f.AccountCode)?.label}</span> : <select className="si" value={f.AccountCode} onChange={props.set('AccountCode')}>{ACCTS.map((a) => <option key={a.code} value={a.code}>{a.label}</option>)}</select>}</label>
              <label className="lf"><span>Plant Controller:</span><span className="sv">{sigs.pc?.by || ''}</span></label>
            </div>
          </td></tr>

          <tr><th>Project Schedule</th><td className="pad col gap-8">
            <label className="lf" style={{ maxWidth: 320 }}><span>Proposed Target Date:</span>{inp('TargetDate', { type: 'date' })}</label>
            <label className="lf" style={{ maxWidth: 520 }}><span>Assign To Project Executing Section/Dept:</span>{inp('ExecutingDept')}</label>
            <label className="lf" style={{ maxWidth: 240 }}><span>C/C:</span>{inp('ExecCostCenter')}</label>
          </td></tr>

          <tr><th>Remark</th><td>{area('Remark', 3)}</td></tr>

          <tr><td colSpan={2} className="nopad">
            <div className="sig">
              {SIG.map(([label, key, fb]) => (
                <div key={label}><div className="sig-h">{label}</div>
                  <Sig s={sigs[key]} fallback={key === 'by' ? (preparer ? `${preparer} · draft` : '') : fb} /></div>
              ))}
            </div>
          </td></tr>
        </tbody>
      </table>
      <div className="sheet-foot"><span>B-1 Form</span><span>Rev. 09/12</span></div>
    </div>
  );
}

export function B2Sheet(props) {
  const { f, lines, setLine, onAddLine, onRemoveLine, projectNo, totals: t, sigs = {}, readOnly, err = {}, preparer } = props;
  const { inp } = useCells(props);
  const pages = Math.max(1, Math.ceil(lines.length / ROWS_PER_PAGE));
  const blank = readOnly ? 0 : Math.max(0, Math.min(ROWS_PER_PAGE, 6) - lines.length);
  const co = COMPANIES[f.Company] ? `${f.Company} · ${COMPANIES[f.Company]}` : f.Company;
  const cell = (i, k, right) => readOnly
    ? <span className={`sv bare ${right ? 'r' : ''}`}>{right ? (lines[i][k] === '' ? '' : fmt(lines[i][k])) : lines[i][k]}</span>
    : <input className={`si bare ${right ? 'r' : ''}`} inputMode={right ? 'decimal' : undefined} value={lines[i][k] ?? ''} onChange={setLine(i, k)} />;

  return (
    <div className="sheet">
      <div className="sheet-att">Attachment 2</div>
      <h2 className="sheet-title">Capital Project Cost Estimation Form</h2>
      <div className="b2-hdr">
        <div className="col gap-4" style={{ flex: '1 1 340px' }}>
          <div className="lf"><span className="lbl">Plant/Company:</span><span className="sv">{plantNameOf(f)} / {co}</span></div>
          <div className="lf"><span className="lbl">Project No.:</span><span className="sv tnum">{projectNo}</span></div>
          <div className="lf"><span className="lbl">Project Name:</span><span className="sv">{f.Title}</span></div>
          <label className="lf"><span className="lbl">Subject:</span>{inp('B2Subject')}</label>
        </div>
        <div className="col gap-4" style={{ flex: '0 0 220px' }}>
          <div className="lf"><span className="lbl">Cost Center:</span><span className="sv">{f.CostCenter}</span></div>
          <div className="lf"><span className="lbl">Date:</span><span className="sv">{fmtDate(f.FormDate)}</span></div>
          <div className="lf"><span className="lbl">Page</span><span className="sv r">1</span><span>of</span><span className="sv r">{pages}</span></div>
        </div>
      </div>
      <table className="sheet-t grid">
        <colgroup><col style={{ width: 44 }} /><col style={{ width: 80 }} /><col /><col style={{ width: 60 }} /><col style={{ width: 110 }} /><col style={{ width: 96 }} /><col style={{ width: 104 }} /><col style={{ width: 120 }} /></colgroup>
        <thead><tr><th>Item</th><th>Sub-Project No., if any</th><th>Description &amp; Specification</th><th>Unit</th><th>Material &amp; Equipment (1)</th><th>Labor (2)</th><th>Total Price (1) + (2)</th><th>Remark</th></tr></thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td className="c tnum">{i + 1}</td>
              <td>{cell(i, 'subNo')}</td><td>{cell(i, 'desc')}</td><td>{cell(i, 'unit')}</td>
              <td>{cell(i, 'mat', true)}</td><td>{cell(i, 'lab', true)}</td>
              <td className="r tnum calc" style={{ padding: '4px 6px' }}>{lineTotal(l) ? fmt(lineTotal(l)) : ''}</td>
              <td className="rel">{cell(i, 'remark')}{!readOnly && <button className="row-del noprint" title="Remove line" onClick={() => onRemoveLine(i)}><Icon name="x" size={12} /></button>}</td>
            </tr>
          ))}
          {Array.from({ length: blank }).map((_, i) => <tr key={`b${i}`} className="blank" onClick={onAddLine}><td className="c muted tnum">{lines.length + i + 1}</td><td colSpan={7} /></tr>)}
          <tr className="total">
            <td colSpan={4} className="r" style={{ padding: '6px 8px', fontWeight: 600 }}>
              {!readOnly && <button className="btn btn-ghost noprint" style={{ float: 'left', padding: '0 6px', fontSize: 12 }} onClick={onAddLine}><Icon name="plus" size={13} />Add line</button>}
              Total Amount
            </td>
            <td className="r tnum calc">{fmt(t.est.mat)}</td><td className="r tnum calc">{fmt(t.est.lab)}</td>
            <td className={`r tnum calc strong ${err.lines ? 'bad' : ''}`}>{fmt(t.b2)}</td><td />
          </tr>
        </tbody>
      </table>
      <div className="sheet-sign">
        <div className="lf"><span>Approved by:</span><Sig s={sigs.div} /></div>
        <div className="lf"><span>Reviewed by:</span><Sig s={sigs.pm} /></div>
        <div className="lf"><span>Prepared by:</span><Sig s={sigs.by} fallback={preparer} /></div>
      </div>
      <div className="sheet-foot"><span>B-2 Form</span><span>Rev. 08/12</span></div>
    </div>
  );
}

// ---------- MOC screening sheet (printable attachment) ----------
export function MocSheet({ f, projectNo, moc = {} }) {
  return (
    <div className="sheet">
      <div className="sheet-att">MOC</div>
      <h2 className="sheet-title">Management of Change Screening</h2>
      <div className="b2-hdr">
        <div className="col gap-4" style={{ flex: '1 1 340px' }}>
          <div className="lf"><span className="lbl">Project No.:</span><span className="sv tnum">{projectNo}</span></div>
          <div className="lf"><span className="lbl">Project Name:</span><span className="sv">{f.Title}</span></div>
        </div>
        <div className="col gap-4" style={{ flex: '0 0 240px' }}>
          <div className="lf"><span className="lbl">Plant:</span><span className="sv">{plantNameOf(f)}</span></div>
          <div className="lf"><span className="lbl">Flagged:</span><span className="sv">{mocSummary(moc)}</span></div>
        </div>
      </div>
      <table className="sheet-t grid">
        <colgroup><col style={{ width: 110 }} /><col /><col style={{ width: 80 }} /><col style={{ width: '38%' }} /></colgroup>
        <thead><tr><th>Team</th><th>Question</th><th>Answer</th><th>Details</th></tr></thead>
        <tbody>
          {MOC_QUESTIONS.map((q) => {
            const a = moc[q.id] || {};
            const flag = a.a === 'Yes' || a.a === 'Not sure';
            return (
              <tr key={q.id} className={flag ? 'moc-flag' : ''}>
                <td className="c" style={{ fontSize: 12 }}>{q.team}</td>
                <td style={{ padding: '5px 8px', fontSize: 12 }}>{q.q}</td>
                <td className="c" style={{ fontSize: 12, fontWeight: flag ? 600 : 400 }}>{a.a || '—'}</td>
                <td style={{ padding: '5px 8px', fontSize: 12, whiteSpace: 'pre-wrap' }}>{a.d || ''}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="sheet-foot"><span>Answered by the initiator · reviewed by Safety and Environmental</span><span>MOC</span></div>
    </div>
  );
}
