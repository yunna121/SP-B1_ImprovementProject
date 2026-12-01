// Business rules from procedure IPSYP012 used by the B-1 / B-2 forms

// Attachment 5 · characters 1–2: company code
export const COMPANIES = {
  D1: 'AmTopp', D2: 'World-Pak', D3: 'IBS', BF: 'Inteplast Bags and Films', CC: 'Coroplast Canada', CP: 'Coroplast USA',
  DA: 'Danafilms', EF: 'EFS Plastics', HA: 'Haremar', HB: 'Hartman', LS: 'LoneStar', MG: 'Minigrip', MM: 'Medegen',
  MP: 'Matra Plast', MT: 'MTI Polyexe', NF: 'Niaflex', PF: 'Pinnacle', PO: 'P & O Packaging', PT: 'Pitt Plastics',
  RC: 'Ralston', SP: 'Salerno', TP: 'Trinity Plastics', VA: 'ViAm USA', VC: 'ViAm Canada',
};
// Attachment 5 · character 3: plant code (Lolita plant site). Other plants: number assigned separately → "Other".
export const PLANTS = { BOPP: 'B', CFP: 'F', Concentrates: 'C', IBS: 'G', 'AmTopp South Carolina': 'S', PVC: 'V', XF: 'X', Profile: 'W', 'AmTopp Arizona': 'Z' };
export const plantCodeOf = (f) => (f.Plant === 'Other' ? String(f.PlantCode || '').toUpperCase().slice(0, 1) || '?' : PLANTS[f.Plant] || '?');
export const plantNameOf = (f) => (f.Plant === 'Other' ? f.PlantOther || 'Other' : f.Plant);
// Attachment 5 · characters 6–8: each plant decides; the document's example is a type letter + two digits
export const TYPES = { Mechanical: 'M', Electrical: 'E' };
export const ACCTS = [
  { code: '134000', label: '134000 · Machinery & Equipment' },
  { code: '133000', label: '133000 · Building' },
  { code: '132000', label: '132000 · Land Improvement' },
  { code: '135000', label: '135000 · Transportation' },
  { code: '656000', label: '656000 · Maintenance expense' },
];

export const num = (v) => { const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return isNaN(n) ? 0 : n; };
export const fmt = (n) => (n < 0 ? '−$' : '$') + Math.abs(Math.round(num(n))).toLocaleString('en-US');
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '—');

export const parseLines = (p) => { try { return JSON.parse(p.B2Lines || '[]'); } catch { return []; } };
export const lineTotal = (l) => num(l.mat) + num(l.lab);

// Depreciation life: capital M&E 16 yrs (Attachment 3); major maintenance 18 months
export const depLife = (cls, newLife) => (cls === 'Major Maintenance' ? 1.5 : num(newLife) || 16);

// §4.3  Payback = Investment / (Yearly net savings + Yearly depreciation)
export function payback(inv, savingsMonthly, opcostYearly, life) {
  const denom = num(savingsMonthly) * 12 - num(opcostYearly) + (life ? inv / life : 0);
  return inv > 0 && denom > 0 ? (inv / denom).toFixed(2) : '—';
}

// Attachment 5:  XX  X  XX  XXX
//                 |   |   |   └ 6–8 sequence: type letter (M Mechanical, E Electrical…) + 2 digits
//                 |   |   └ 4–5 last two digits of the year
//                 |   └ 3 plant code
//                 └ 1–2 company code
export function projectNoParts(company, plantCode, type, date = new Date()) {
  return { co: company || 'D1', plant: plantCode, yy: String(date.getFullYear()).slice(-2), t: TYPES[type] || 'M' };
}
export function nextProjectNo(projects, company, plantCode, type) {
  const { co, plant, yy, t } = projectNoParts(company, plantCode, type);
  const prefix = `${co}${plant}${yy}${t}`;
  const used = projects.map((p) => p.ProjectNo || '').filter((n) => n.startsWith(prefix)).map((n) => parseInt(n.slice(prefix.length), 10) || 0);
  return prefix + String((used.length ? Math.max(...used) : 0) + 1).padStart(2, '0');
}
