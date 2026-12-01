// Demo data for test mode — a handful of Lolita projects at every stage of the route.
import { LISTS, createItem } from './graph';
import { DEMO_PERSONAS } from './personas';

const P = Object.fromEntries(DEMO_PERSONAS.map((p) => [p.key, p]));
const day = (d) => new Date(Date.now() - d * 864e5).toISOString();
import { MOC_QUESTIONS } from './moc';
const M = (yes = {}) => JSON.stringify(Object.fromEntries(MOC_QUESTIONS.map((q) => [q.id, yes[q.id] ? { a: yes[q.id][0], d: yes[q.id][1] } : { a: 'No' }])));
const L = (desc, unit, mat, lab, subNo = '') => ({ subNo, desc, unit, mat: String(mat), lab: String(lab), remark: '' });

const PROJECTS = [
  { key: 'a', MocScreen: M({ s3: ['Yes', 'New LOTO points on the replacement barrel heaters.'], s5: ['Yes', 'Crane lift of the barrel (4,200 lb) through the roof hatch.'], s7: ['Yes', 'Xaloy field technicians for installation.'] }), by: 'init-bopp', no: 'D1B26M01', Title: 'Extruder #3 screw & barrel replacement', Plant: 'BOPP', CostCenter: '4120', Step: 1, ago: 1, ProjectType: 'Mechanical', Classification: 'Capitalization',
    CurrentStatus: 'Line 3 output has fallen 11% since March. Melt temperature swings of ±6 °C cause gauge bands and 4.8% off-grade film. Root cause: screw flights worn 3.2 mm after nine years in service.',
    Objectives: 'Replace screw and barrel with a bimetallic set, restore rated 2,100 lbs/hr and bring off-grade below 2%.', QtyIncrease: 54000, OffGradeFrom: 4.8, OffGradeTo: 1.9, CostSavingsMonthly: 9800, OperatingCostYearly: 6000,
    TargetDate: '2027-04-30', ExecutingDept: 'Maintenance', ExecCostCenter: '4120',
    lines: [L('Bimetallic screw & barrel, 4.5 in, 30:1 L/D', '1 set', 128000, 0), L('Heater bands & thermocouples', '1 lot', 9600, 0), L('Removal, installation & alignment', '1 lot', 0, 31800), L('Crane rental & rigging', '3 days', 4200, 12800)],
    log: [['init-bopp', 'Submitted', 0, 1]] },
  { key: 'b', MocScreen: M({ s5: ['Yes', 'Work at height on the mezzanine edge; hot work to weld guardrail posts.'], s7: ['Yes', 'Steel contractor.'], e3: ['Not sure', 'Old grating disposal — may be coated with lead paint.'] }), by: 'init-pvc', no: 'D1V26M01', Title: 'Compounding mezzanine guardrail & walkway', Plant: 'PVC', CostCenter: '5310', Step: 2, ago: 6, ProjectType: 'Mechanical', Classification: 'Capitalization', Urgent: true, ApprovalRequiredBy: '2026-12-20',
    CurrentStatus: 'Internal audit found 46 ft of mezzanine edge without compliant guardrail and corroded grating above the compounding line.', Objectives: 'Install compliant guardrail and toe-board, replace grating, close audit finding A-114 before the January re-inspection.',
    OtherBenefits: 'Closes OSHA 1910.29 audit finding', TargetDate: '2027-01-31', ExecutingDept: 'Safety / Utility',
    SafetyStatus: 'Released', SafetyComment: 'Install temporary barricade and hot-work permit during grating replacement; contractor safety orientation required.', SafetyBy: 'Safety Team', SafetyAt: day(2), EnvStatus: 'Pending',
    lines: [L('Guardrail & toe-board, galvanized', '46 ft', 18400, 9200), L('FRP grating replacement', '320 sq ft', 12600, 8400)],
    log: [['init-pvc', 'Submitted', 0, 6], ['pm-pvc', 'Approved', 1, 4], ['safety', 'Released', 2, 2, 'Install temporary barricade and hot-work permit during grating replacement; contractor safety orientation required.']] },
  { key: 'c', MocScreen: M({ s1: ['Yes', 'New 480 V drives; arc-flash labels change.'], s4: ['Yes', 'Operator training on new HMI.'] }), by: 'init-bopp', no: 'D1B26E01', Title: 'Line 2 VFD drive upgrade', Plant: 'BOPP', CostCenter: '4110', Step: 4, ago: 12, ProjectType: 'Electrical', Classification: 'Capitalization',
    CurrentStatus: 'Obsolete DC drives on Line 2 failed three times this year; spare boards are no longer supported.', Objectives: 'Replace with AC VFDs, cut unplanned downtime by 30 hrs/yr and energy use by 8%.', CostSavingsMonthly: 3100, TargetDate: '2027-02-15', ExecutingDept: 'Electrical',
    SafetyStatus: 'Released', SafetyComment: 'Arc-flash study update required before energizing.', SafetyBy: 'Safety Team', SafetyAt: day(7), EnvStatus: 'Released', EnvComment: 'No environmental impact.', EnvBy: 'Environmental Team', EnvAt: day(6),
    lines: [L('AC VFD, 250 hp, with bypass', '2', 38000, 0), L('MCC modification & cabling', '1 lot', 6000, 9000), L('Commissioning', '1 lot', 0, 5000)],
    log: [['init-bopp', 'Submitted', 0, 12], ['pm-bopp', 'Approved', 1, 10], ['safety', 'Released', 2, 7, 'Arc-flash study update required before energizing.'], ['env', 'Released', 2, 6, 'No environmental impact.'], ['pm-bopp', 'Released to GM / VP', 3, 5]] },
  { key: 'd', MocScreen: M({ s1: ['Yes', 'Natural-gas burner and 1,500 °F ceramic beds.'], s5: ['Yes', 'Heavy crane lifts; confined-space entry for bed loading.'], s7: ['Yes', 'OEM installation crew.'], e1: ['Yes', 'Replaces existing VOC control; destruction efficiency ≥ 99%.'], e4: ['Yes', 'Title V permit modification required.'], e3: ['Yes', 'Old ceramic media disposal.'] }), by: 'init-bopp', no: 'D1X26M01', Title: 'XF thermal oxidizer replacement', Plant: 'XF', CostCenter: '4710', Step: 6, ago: 25, ProjectType: 'Mechanical', Classification: 'Capitalization',
    CurrentStatus: 'Regenerative thermal oxidizer is at end of life; destruction efficiency tested at 96.8% against a 98% permit requirement.', Objectives: 'Replace RTO to restore ≥ 99% VOC destruction and maintain Title V permit compliance.', OtherBenefits: 'Permit compliance; avoids potential NOV', TargetDate: '2027-09-30', ExecutingDept: 'Utility',
    SafetyStatus: 'Released', SafetyBy: 'Safety Team', SafetyAt: day(18), SafetyComment: 'PSSR required before start-up.', EnvStatus: 'Released', EnvBy: 'Environmental Team', EnvAt: day(17), EnvComment: 'Permit modification must be filed with TCEQ 60 days before construction; stack test after start-up.',
    lines: [L('Regenerative thermal oxidizer, 40,000 SCFM', '1', 1080000, 0), L('Foundation, ductwork & installation', '1 lot', 95000, 210000), L('Stack testing & permitting', '1 lot', 0, 65000)],
    log: [['init-bopp', 'Submitted', 0, 25], ['pm-bopp', 'Approved', 1, 22], ['safety', 'Released', 2, 18, 'PSSR required before start-up.'], ['env', 'Released', 2, 17, 'Permit modification must be filed with TCEQ 60 days before construction; stack test after start-up.'], ['pm-bopp', 'Released to GM / VP', 3, 15], ['gmvp', 'Approved', 4, 10], ['division', 'Approved', 5, 4]] },
  { key: 'e', MocScreen: M({ e1: ['Yes', 'Improves particulate capture; new exhaust point.'], s5: ['Yes', 'Roof work for ductwork.'] }), by: 'init-bopp', no: 'D1C26M01', Title: 'Concentrates dust collector upgrade', Plant: 'Concentrates', CostCenter: '4810', Step: 7, ago: 40, ProjectType: 'Mechanical', Classification: 'Capitalization', ApprovedOn: day(3),
    CurrentStatus: 'Pigment dust carry-over contaminates adjacent lines; 14 complaints in 2026.', Objectives: 'Install high-efficiency cartridge collector; eliminate cross-contamination complaints.', OffGradeFrom: 2.4, OffGradeTo: 0.8, CostSavingsMonthly: 5200, TargetDate: '2027-03-31', ExecutingDept: 'Maintenance',
    SafetyStatus: 'Released', SafetyBy: 'Safety Team', SafetyAt: day(30), EnvStatus: 'Released', EnvBy: 'Environmental Team', EnvAt: day(29),
    lines: [L('Cartridge dust collector, 12,000 CFM', '1', 148000, 0), L('Ductwork & installation', '1 lot', 18000, 46000)],
    log: [['init-bopp', 'Submitted', 0, 40], ['pm-bopp', 'Approved', 1, 36], ['safety', 'Released', 2, 30], ['env', 'Released', 2, 29], ['pm-bopp', 'Released to GM / VP', 3, 27], ['gmvp', 'Approved', 4, 12], ['division', 'Approved', 5, 3]] },
  { key: 'f', MocScreen: M({ e1: ['Not sure', 'New mixer may change dust load to baghouse.'], s3: ['Yes', 'New SOP and LOTO for mixer.'] }), by: 'init-pvc', no: 'D1V26M02', Title: 'PVC compounding mixer replacement', Plant: 'PVC', CostCenter: '5320', Step: 0, ago: 9, ProjectType: 'Mechanical', Classification: 'Capitalization',
    ReturnReason: 'Environmental Team: Provide dust and VOC emission data for the new mixer and confirm the existing baghouse capacity.',
    CurrentStatus: 'Mixer #2 gearbox failures twice in 2026; 3 days downtime each.', Objectives: 'Replace with high-intensity mixer of equal capacity.', TargetDate: '2027-05-31', ExecutingDept: 'Maintenance',
    lines: [L('High-intensity mixer, 500 L', '1', 78000, 0), L('Installation', '1 lot', 0, 18000)],
    log: [['init-pvc', 'Submitted', 0, 9], ['pm-pvc', 'Approved', 1, 7], ['env', 'Returned', 2, 5, 'Provide dust and VOC emission data for the new mixer and confirm the existing baghouse capacity.']] },
  { key: 'g', by: 'init-bopp', no: 'D1B26M02', Title: 'Inline thickness gauge, Line 1', Plant: 'BOPP', CostCenter: '4100', Step: 0, ago: 2, ProjectType: 'Mechanical', Classification: '',
    CurrentStatus: 'Thickness is checked offline every 2 hours; deviations are found late.', Objectives: '', lines: [L('Beta scanning gauge', '1', 61200, 0)], log: [] },
];

export async function seedDemo() {
  for (const d of PROJECTS) {
    const by = P[d.by];
    const lines = d.lines;
    const b2 = lines.reduce((s, l) => s + Number(l.mat) + Number(l.lab), 0);
    const { key, by: _b, no, ago, lines: _l, log, ...rest } = d;
    const item = await createItem(LISTS.projects, {
      ...rest, Company: 'D1', ProjectNo: no, FormDate: day(ago + 1).slice(0, 10), B2Lines: JSON.stringify(lines), Budget: b2, DepreciationYears: 16, AccountCode: '134000',
      OriginatorEmail: by.email, OriginatorName: by.name, SubmittedOn: log.length ? day(ago) : null, WaitingSince: day(log.length ? log[log.length - 1][3] : ago),
      Created: day(ago + 1), Modified: day(log.length ? log[log.length - 1][3] : ago),
    });
    for (const [who, Action, Step, a, Comment = ''] of log) {
      const w = P[who];
      await createItem(LISTS.approvals, { Title: no, ProjectItemId: Number(item.itemId), Step, Action, Role: w.role, ByName: w.name, ByEmail: w.email, Comment, Created: day(a) });
    }
  }
  const n = (Title, ToRole, extra = {}) => createItem(LISTS.notifications, { Title, ToRole, Plant: '', ToEmail: '', Kind: 'action', IsRead: false, ...extra });
  await n('New B-1 to review: D1B26M01 · Extruder #3 screw & barrel replacement (BOPP, $186,400)', 'PlantManager', { Plant: 'BOPP', ProjectNo: 'D1B26M01', ProjectItemId: 1, Created: day(1) });
  await n('MOC review requested: D1V26M01 · Compounding mezzanine guardrail & walkway (PVC, $48,600)', 'Environmental', { ProjectNo: 'D1V26M01', ProjectItemId: 2, Created: day(4) });
}
