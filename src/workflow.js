// MOC approval route for the Improvement Project (B-1):
//   Initiator → Plant Manager → Safety + Environmental (parallel MOC review) → Plant Manager release
//   → GM / VP → Division Office (≤ $1M) → Dr. Young (> $1M) → Approved: ready for purchase / contract
import { LISTS, createItem, updateItem } from './graph';
import { fmt, num } from './b1';

export const LIMIT = 1000000;
export const STEP = { DRAFT: 0, PM_REVIEW: 1, MOC: 2, PM_RELEASE: 3, GMVP: 4, DIVISION: 5, PRESIDENT: 6, APPROVED: 7 };
export const STEP_LABEL = ['Draft', 'Plant Manager review', 'Safety & Environmental review', 'Plant Manager release', 'GM / VP approval', 'Division Office approval', 'Dr. Young approval', 'Approved'];
const released = (s) => s === 'Released' || s === 'Conditions';
export const overLimit = (p) => num(p.Budget) > LIMIT;
const now = () => new Date().toISOString();

export function statusOf(p) {
  const s = p.Step ?? 0;
  if (s === 0) return { label: p.ReturnReason ? 'Returned to initiator' : 'Draft', waiting: p.ReturnReason ? p.OriginatorName : null, tone: p.ReturnReason ? 'accent' : 'neutral' };
  if (s === STEP.APPROVED) return { label: 'Approved · ready for purchase', waiting: null, tone: 'done' };
  if (s === STEP.MOC) {
    const w = [!released(p.SafetyStatus) && 'Safety', !released(p.EnvStatus) && 'Environmental'].filter(Boolean);
    return { label: STEP_LABEL[s], waiting: w.join(' & '), tone: 'accent' };
  }
  const who = { 1: `Plant Manager · ${p.Plant}`, 3: `Plant Manager · ${p.Plant}`, 4: 'GM / VP', 5: 'Division Office', 6: 'Dr. Young' }[s];
  return { label: STEP_LABEL[s], waiting: who, tone: 'accent' };
}

// What the current persona can do on this project
export function actionsFor(p, me) {
  const s = p.Step ?? 0;
  const mine = (p.OriginatorEmail || '').toLowerCase() === me.email.toLowerCase();
  const plantOk = !me.plant || me.plant === p.Plant;
  if (me.role === 'Initiator' && mine && s === 0) return [{ kind: 'edit', label: p.ReturnReason ? 'Revise & resubmit' : 'Continue draft' }];
  if (me.role === 'PlantManager' && plantOk && s === STEP.PM_REVIEW) return [{ kind: 'approve', label: 'Approve → send to Safety & Environmental' }, { kind: 'return', label: 'Return to initiator' }];
  if (me.role === 'PlantManager' && plantOk && s === STEP.PM_RELEASE) return [{ kind: 'approve', label: 'Release → GM / VP' }, { kind: 'return', label: 'Return to initiator' }];
  if ((me.role === 'Safety' && s === STEP.MOC && !released(p.SafetyStatus)) || (me.role === 'Environmental' && s === STEP.MOC && !released(p.EnvStatus)))
    return [{ kind: 'release', label: 'Release' }, { kind: 'conditions', label: 'Release with conditions' }, { kind: 'return', label: 'Return to initiator' }];
  const map = { GMVP: STEP.GMVP, Division: STEP.DIVISION, President: STEP.PRESIDENT };
  if (map[me.role] === s) return [{ kind: 'approve', label: s === STEP.DIVISION && !overLimit(p) ? 'Approve (final)' : 'Approve' }, { kind: 'return', label: 'Return to initiator' }];
  return [];
}
export const needsMe = (p, me) => actionsFor(p, me).length > 0;

async function log(p, me, Action, Comment = '') {
  await createItem(LISTS.approvals, { Title: p.ProjectNo, ProjectItemId: Number(p.itemId), Step: p.Step ?? 0, Action, Role: me.role, ByName: me.name, ByEmail: me.email, Comment });
}
async function notify(p, { role = '', plant = '', email = '' }, Title, kind = 'action') {
  await createItem(LISTS.notifications, { Title, ToRole: role, Plant: plant, ToEmail: email, ProjectItemId: Number(p.itemId), ProjectNo: p.ProjectNo, Kind: kind, IsRead: false });
}
const label = (p) => `${p.ProjectNo} · ${p.Title} (${p.Plant}, ${fmt(p.Budget)})`;

export async function submit(p, me) {
  await updateItem(LISTS.projects, p.itemId, { Step: STEP.PM_REVIEW, SubmittedOn: p.SubmittedOn || now(), WaitingSince: now(), ReturnReason: '', SafetyStatus: '', EnvStatus: '' });
  await log({ ...p, Step: 0 }, me, p.ReturnReason ? 'Resubmitted' : 'Submitted');
  await notify(p, { role: 'PlantManager', plant: p.Plant }, `New B-1 to review: ${label(p)}`);
  // MOC: Safety & Environmental hear about every new project the moment it is submitted
  await notify(p, { role: 'Safety' }, `Heads-up — new project submitted: ${label(p)}. Your review opens after Plant Manager approval.`, 'info');
  await notify(p, { role: 'Environmental' }, `Heads-up — new project submitted: ${label(p)}. Your review opens after Plant Manager approval.`, 'info');
}

export async function approve(p, me, comment) {
  const s = p.Step;
  let next = s + 1;
  const extra = {};
  if (s === STEP.PM_REVIEW) Object.assign(extra, { SafetyStatus: 'Pending', EnvStatus: 'Pending', SafetyComment: '', EnvComment: '' });
  if (s === STEP.DIVISION && !overLimit(p)) next = STEP.APPROVED;
  if (next === STEP.APPROVED) extra.ApprovedOn = now();
  await updateItem(LISTS.projects, p.itemId, { Step: next, WaitingSince: now(), ...extra });
  await log(p, me, s === STEP.PM_RELEASE ? 'Released to GM / VP' : 'Approved', comment);
  if (next === STEP.MOC) {
    await notify(p, { role: 'Safety' }, `MOC safety review requested: ${label(p)}`);
    await notify(p, { role: 'Environmental' }, `MOC environmental review requested: ${label(p)}`);
  }
  if (next === STEP.GMVP) await notify(p, { role: 'GMVP' }, `B-1 awaiting your approval: ${label(p)}`);
  if (next === STEP.DIVISION) await notify(p, { role: 'Division' }, `B-1 awaiting Division Office approval: ${label(p)}`);
  if (next === STEP.PRESIDENT) await notify(p, { role: 'President' }, `B-1 over $1,000,000 awaiting your approval: ${label(p)}`);
  if (next === STEP.APPROVED) {
    await notify(p, { email: p.OriginatorEmail }, `Approved — ready for purchase / contract: ${label(p)}`, 'info');
    await notify(p, { role: 'PlantManager', plant: p.Plant }, `Approved — ready for purchase / contract: ${label(p)}`, 'info');
    await notify(p, { role: 'Safety' }, `Approved, moving to purchase / construction: ${label(p)}`, 'info');
    await notify(p, { role: 'Environmental' }, `Approved, moving to purchase / construction: ${label(p)}`, 'info');
  }
}

// Safety / Environmental release (parallel). When both have released, it goes back to the Plant Manager.
export async function release(p, me, comment, withConditions) {
  const status = withConditions ? 'Conditions' : 'Released';
  const isSafety = me.role === 'Safety';
  const fields = isSafety
    ? { SafetyStatus: status, SafetyComment: comment, SafetyBy: me.name, SafetyAt: now() }
    : { EnvStatus: status, EnvComment: comment, EnvBy: me.name, EnvAt: now() };
  const other = isSafety ? p.EnvStatus : p.SafetyStatus;
  const done = released(other);
  await updateItem(LISTS.projects, p.itemId, { ...fields, ...(done ? { Step: STEP.PM_RELEASE, WaitingSince: now() } : {}) });
  await log(p, me, withConditions ? 'Released with conditions' : 'Released', comment);
  if (done) await notify(p, { role: 'PlantManager', plant: p.Plant }, `Safety & Environmental released — please release to GM / VP: ${label(p)}`);
  if (withConditions) await notify(p, { email: p.OriginatorEmail }, `${me.name} released with conditions: ${comment}`, 'info');
}

export async function returnToInitiator(p, me, reason) {
  await updateItem(LISTS.projects, p.itemId, { Step: STEP.DRAFT, ReturnReason: `${me.name}: ${reason}`, WaitingSince: now(), SafetyStatus: '', EnvStatus: '' });
  await log(p, me, 'Returned', reason);
  await notify(p, { email: p.OriginatorEmail }, `Returned by ${me.name}: ${reason} — ${label(p)}`);
}

export const markRead = (n) => updateItem(LISTS.notifications, n.itemId, { IsRead: true });
export const notificationsFor = (list, me) => list
  .filter((n) => (n.ToEmail && n.ToEmail.toLowerCase() === me.email.toLowerCase()) || (n.ToRole === me.role && (!n.Plant || !me.plant || n.Plant === me.plant)))
  .sort((a, b) => String(b.Created).localeCompare(String(a.Created)));
