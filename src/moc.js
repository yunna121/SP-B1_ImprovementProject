// MOC (Management of Change) screening questions answered by the initiator.
// Any "Yes" / "Not sure" is flagged to the responsible team the moment the B-1 is submitted.
// ⚠ Draft wording — confirm the list with the Safety and Environmental teams.

export const MOC_QUESTIONS = [
  { id: 's1', team: 'Safety', q: 'New or changed hazards — pressure, temperature, rotating equipment or stored energy?' },
  { id: 's2', team: 'Safety', q: 'New or changed chemicals or raw materials (new SDS needed)?' },
  { id: 's3', team: 'Safety', q: 'Changes to operating procedures, lockout/tagout (LOTO) or safe work practices?' },
  { id: 's4', team: 'Safety', q: 'New training needed for operators or maintenance?' },
  { id: 's5', team: 'Safety', q: 'Hot work, work at height, confined space or crane lifts during installation?' },
  { id: 's6', team: 'Safety', q: 'Changes to guarding, interlocks, alarms, fire protection or emergency systems?' },
  { id: 's7', team: 'Safety', q: 'Contractors working on site?' },
  { id: 'e1', team: 'Environmental', q: 'New or changed air emissions — dust, VOC or combustion?' },
  { id: 'e2', team: 'Environmental', q: 'New or changed wastewater or storm-water discharge?' },
  { id: 'e3', team: 'Environmental', q: 'New or changed waste streams (hazardous or non-hazardous)?' },
  { id: 'e4', team: 'Environmental', q: 'New permit or permit modification needed (air, water, building)?' },
  { id: 'e5', team: 'Environmental', q: 'Chemical or oil storage, spill potential or secondary containment?' },
  { id: 'e6', team: 'Environmental', q: 'Noise or odor that could reach the fence line?' },
];
export const MOC_TEAMS = ['Safety', 'Environmental'];
export const ANSWERS = ['Yes', 'No', 'Not sure'];

export const parseMoc = (p) => { try { return JSON.parse(p?.MocScreen || '{}'); } catch { return {}; } };
const flagged = (a) => a === 'Yes' || a === 'Not sure';
export const mocFlags = (moc, team) => MOC_QUESTIONS.filter((q) => (!team || q.team === team) && flagged(moc[q.id]?.a));
export const mocMissing = (moc) => MOC_QUESTIONS.filter((q) => !moc[q.id]?.a || (flagged(moc[q.id].a) && !String(moc[q.id].d || '').trim()));
export const mocSummary = (moc) => {
  const s = mocFlags(moc, 'Safety').length, e = mocFlags(moc, 'Environmental').length;
  return `${s} safety / ${e} environmental item${s + e === 1 ? '' : 's'} flagged`;
};
