import { Icon } from '../ui';
import { fmtDate } from '../b1';
import { LIMIT, STEP, overLimit } from '../workflow';

const released = (s) => s === 'Released' || s === 'Conditions';

function Node({ role, action, state = '', detail, tag }) {
  return (
    <div className={`fnode ${state}`}>
      <div className="fnode-top">
        <span className="fnode-role">{role}</span>
        {tag && <span className="fnode-tag">{tag}</span>}
        {state === 'done' && <span className="fnode-check"><Icon name="check" size={11} /></span>}
        {state === 'cur' && <span className="fnode-now">Now</span>}
      </div>
      <div className="fnode-act">{action}</div>
      {detail && <div className="fnode-detail">{detail}</div>}
    </div>
  );
}
const Arrow = ({ label }) => <div className="farrow">{label && <span>{label}</span>}</div>;

/**
 * The approval route. Without `p` it is the generic process chart;
 * with a project it shows where that project is and who signed when.
 */
export default function Flow({ p, approvals = [] }) {
  const s = p ? p.Step ?? 0 : null;
  const hist = p ? approvals.filter((a) => String(a.ProjectItemId) === String(p.itemId)).sort((a, b) => String(a.Created).localeCompare(String(b.Created))) : [];
  const signed = (f) => { const a = [...hist].reverse().find(f); return a ? `${a.ByName} · ${fmtDate(a.Created)}` : null; };
  const big = p ? overLimit(p) : null;
  const waiting = p?.WaitingSince ? `Waiting since ${fmtDate(p.WaitingSince)}` : 'Waiting';

  const lin = (n) => (!p ? '' : s === STEP.APPROVED || n < s ? 'done' : n === s ? 'cur' : '');
  const moc = (status) => (!p ? '' : s > STEP.MOC ? 'done' : s === STEP.MOC ? (released(status) ? 'done' : 'cur') : '');
  const det = (state, f) => (state === 'done' ? signed(f) : state === 'cur' ? waiting : null);

  const st0 = !p ? '' : s === 0 ? 'cur' : 'done';
  const st1 = lin(1), st3 = lin(3), st4 = lin(4), st5 = lin(5);
  const stS = moc(p?.SafetyStatus), stE = moc(p?.EnvStatus);
  const st6 = !p ? '' : big === false ? 'skip' : lin(6);
  const st7 = !p ? '' : s === STEP.APPROVED ? 'done' : '';

  return (
    <div className="flow">
      <Node role="Initiator" action="Creates the B-1 & B-2 and attaches the recommendation report" state={st0}
        detail={p ? (s === 0 ? (p.ReturnReason ? 'Returned — revise and resubmit' : 'Draft') : signed((a) => a.Action === 'Submitted' || a.Action === 'Resubmitted')) : null} />
      <Arrow label="Notifies Plant Manager · heads-up to Safety & Environmental" />
      <Node role="Plant Manager" action="Reviews the proposal" state={st1} detail={det(st1, (a) => a.Role === 'PlantManager' && a.Step === 1)} />
      <Arrow label="MOC review requested" />
      <div className="fsplit">
        <Node role="Safety Team" action="MOC safety review — release, release with conditions, or return" state={stS}
          detail={stS === 'done' ? `${p.SafetyStatus === 'Conditions' ? 'With conditions · ' : ''}${p.SafetyBy || ''} · ${fmtDate(p.SafetyAt)}` : stS === 'cur' ? waiting : null} tag="MOC" />
        <Node role="Environmental Team" action="MOC environmental review — release, release with conditions, or return" state={stE}
          detail={stE === 'done' ? `${p.EnvStatus === 'Conditions' ? 'With conditions · ' : ''}${p.EnvBy || ''} · ${fmtDate(p.EnvAt)}` : stE === 'cur' ? waiting : null} tag="MOC" />
      </div>
      <Arrow label="Both released → back to Plant Manager" />
      <Node role="Plant Manager" action="Releases to GM / VP" state={st3} detail={det(st3, (a) => a.Role === 'PlantManager' && a.Step === 3)} />
      <Arrow />
      <Node role="GM / VP" action="Approves" state={st4} detail={det(st4, (a) => a.Role === 'GMVP')} />
      <Arrow />
      <Node role="Division Office" action={`Approves — final approval up to ${'$' + (LIMIT / 1e6).toFixed(0)} Million`} state={st5} detail={det(st5, (a) => a.Role === 'Division')} />
      <Arrow label="Over $1,000,000?" />
      <Node role="Dr. Young" action="Approves projects over $1 Million" state={st6} tag="> $1M"
        detail={st6 === 'skip' ? 'Not required — $1M or less' : det(st6, (a) => a.Role === 'President')} />
      <Arrow />
      <Node role="Approved" action="Ready for equipment purchase or contract award" state={st7} detail={st7 === 'done' ? fmtDate(p.ApprovedOn) : null} />
      <div className="freturn"><Icon name="back" size={13} /><span>Any reviewer can <b>return</b> the B-1 to the Initiator with comments. On resubmission the route starts again at the Plant Manager.</span></div>
    </div>
  );
}
