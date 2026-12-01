import { DEV, myGroupIds } from './graph';

const env = import.meta.env;
export const GROUPS = {
  Originator: env.VITE_GROUP_ORIGINATOR,
  Approver: env.VITE_GROUP_APPROVER,
  Accounting: env.VITE_GROUP_ACCOUNTING,
};

const toRoles = (ids) => Object.entries(GROUPS).filter(([, id]) => id && ids.includes(id)).map(([r]) => r);

// Roles come from the "groups" claim in the ID token (configure in Entra → Token configuration).
// If the user is in too many groups, Entra sends an overage claim instead — fall back to Graph.
export async function resolveRoles(account) {
  if (DEV) return (import.meta.env.VITE_DEV_ROLES || 'Originator,Approver,Accounting').split(',').map((s) => s.trim()).filter(Boolean);
  const c = account?.idTokenClaims || {};
  if (Array.isArray(c.groups)) return toRoles(c.groups);
  if (c._claim_names?.groups || c.hasgroups) {
    try { return toRoles(await myGroupIds()); } catch (e) { console.warn('Group lookup failed', e); }
  }
  return [];
}
