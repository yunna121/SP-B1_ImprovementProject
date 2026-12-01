// Who is using the portal: role + plant scope.
// Test mode: pick a persona from the "View as" switcher. Live: map Entra ID group Object IDs → persona via VITE_ROLE_GROUPS.

export const ROLES = {
  Initiator: 'Initiator',
  PlantManager: 'Plant Manager',
  Safety: 'Safety Team',
  Environmental: 'Environmental Team',
  GMVP: 'GM / VP',
  Division: 'Division Office',
  President: 'Dr. Young',
};

// plant: null = sees every plant
export const DEMO_PERSONAS = [
  { key: 'init-bopp', name: 'Alex Chen', email: 'alex.chen@demo.local', role: 'Initiator', plant: 'BOPP' },
  { key: 'pm-bopp', name: 'Robert Lin', email: 'robert.lin@demo.local', role: 'PlantManager', plant: 'BOPP' },
  { key: 'init-pvc', name: 'Maria Garza', email: 'maria.garza@demo.local', role: 'Initiator', plant: 'PVC' },
  { key: 'pm-pvc', name: 'James Wu', email: 'james.wu@demo.local', role: 'PlantManager', plant: 'PVC' },
  { key: 'safety', name: 'Safety Team', email: 'safety@demo.local', role: 'Safety', plant: null },
  { key: 'env', name: 'Environmental Team', email: 'environmental@demo.local', role: 'Environmental', plant: null },
  { key: 'gmvp', name: 'GM / VP', email: 'gm.vp@demo.local', role: 'GMVP', plant: null },
  { key: 'division', name: 'Division Office', email: 'division@demo.local', role: 'Division', plant: null },
  { key: 'young', name: 'Dr. Young', email: 'dr.young@demo.local', role: 'President', plant: null },
];

export const withMeta = (p) => ({
  ...p,
  roleLabel: ROLES[p.role] || p.role,
  initials: (p.name || '?').split(/\s+/).map((s) => s[0]).slice(0, 2).join('').toUpperCase(),
  scopeLabel: p.plant ? `${p.plant} only` : 'All plants',
});

// Live mode. VITE_ROLE_GROUPS example:
// {"<groupId>":{"role":"PlantManager","plant":"BOPP"},"<groupId>":{"role":"Safety"}}
export function personaFromAccount(account) {
  let map = {};
  try { map = JSON.parse(import.meta.env.VITE_ROLE_GROUPS || '{}'); } catch { /* ignore */ }
  const groups = account?.idTokenClaims?.groups || [];
  const hit = groups.map((g) => map[g]).find(Boolean) || { role: 'Initiator', plant: null };
  return withMeta({ key: 'live', name: account.name, email: account.username, role: hit.role, plant: hit.plant || null });
}

export const canSeeAll = (me) => !me.plant;
export const visibleProjects = (projects, me) =>
  canSeeAll(me) ? projects : projects.filter((p) => p.Plant === me.plant || (p.OriginatorEmail || '').toLowerCase() === me.email.toLowerCase());
