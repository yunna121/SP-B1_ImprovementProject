import { useState } from 'react';
import { Dialog, Field } from '../ui';
import { fmt } from '../b1';
import * as wf from '../workflow';

const COPY = {
  approve: (p, me) => [me.role === 'PlantManager' && p.Step === wf.STEP.PM_REVIEW ? 'Approve and request MOC review' : me.role === 'PlantManager' ? 'Release to GM / VP' : 'Approve',
    me.role === 'PlantManager' && p.Step === wf.STEP.PM_REVIEW ? 'Safety and Environmental are notified immediately and must both release before the B-1 can go to GM / VP.' : `Your approval of ${p.ProjectNo} (${fmt(p.Budget)}) is recorded with your name and the date.`,
    'Comment (optional)', false],
  release: () => ['Release', 'No concerns — the project can proceed.', 'Comment (optional)', false],
  conditions: () => ['Release with conditions', 'The project can proceed, provided the conditions below are met. The initiator is notified.', 'Conditions / required actions', true],
  return: (p) => ['Return to initiator', `${p.Title} goes back to ${p.OriginatorName} as a draft with your comments.`, 'Reason', true],
};

export default function ActionDialog({ kind, p, me, onClose, onDone }) {
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [title, body, label, required] = COPY[kind](p, me);

  const go = async () => {
    if (required && !comment.trim()) return setErr('This field is required.');
    setBusy(true);
    try {
      if (kind === 'approve') await wf.approve(p, me, comment);
      if (kind === 'release') await wf.release(p, me, comment, false);
      if (kind === 'conditions') await wf.release(p, me, comment, true);
      if (kind === 'return') await wf.returnToInitiator(p, me, comment);
      onDone({ approve: 'Approved · next reviewer notified', release: 'Released', conditions: 'Released with conditions · initiator notified', return: `Returned to ${p.OriginatorName}` }[kind]);
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Dialog title={title} body={body} confirm={title} onConfirm={go} onCancel={onClose} busy={busy}>
      <Field label={label} error={err}><textarea className="input" style={{ minHeight: 80 }} value={comment} onChange={(e) => { setComment(e.target.value); setErr(''); }} /></Field>
    </Dialog>
  );
}
