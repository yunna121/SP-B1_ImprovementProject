// Microsoft Graph helpers: SharePoint lists + document library.
import { InteractionRequiredAuthError } from '@azure/msal-browser';
import { msal, scopes } from './authConfig';

const G = 'https://graph.microsoft.com/v1.0';
const env = import.meta.env;

// ---------- Test mode: VITE_AUTH_MODE=dev → no Microsoft sign-in, data kept in this browser ----------
export const DEV = env.VITE_AUTH_MODE === 'dev';
// Data in this browser instead of SharePoint: always in demo mode, or with VITE_DATA_MODE=local (real sign-in, no SharePoint yet)
export const LOCAL_DATA = DEV || env.VITE_DATA_MODE === 'local';
export const DEV_USER = { name: env.VITE_DEV_USER_NAME || 'Test User', username: env.VITE_DEV_USER_EMAIL || 'test.user@local' };
const DB_KEY = 'b1-dev-db';
const db = () => JSON.parse(localStorage.getItem(DB_KEY) || '{"seq":1,"lists":{},"files":{}}');
const saveDb = (d) => localStorage.setItem(DB_KEY, JSON.stringify(d));
export const resetDevData = () => localStorage.removeItem(DB_KEY);
export const isDevDbEmpty = () => !localStorage.getItem(DB_KEY);
const local = {
  listItems: (list) => db().lists[list] || [],
  createItem(list, fields) {
    const d = db(), now = new Date().toISOString();
    const it = { ...fields, itemId: String(d.seq++), Created: fields.Created || now, Modified: fields.Modified || fields.Created || now };
    (d.lists[list] ||= []).push(it); saveDb(d); return it;
  },
  updateItem(list, id, fields) {
    const d = db(), arr = d.lists[list] || [], i = arr.findIndex((x) => x.itemId === String(id));
    if (i < 0) throw new Error('Item not found');
    arr[i] = { ...arr[i], ...fields, Modified: new Date().toISOString() }; saveDb(d); return arr[i];
  },
  uploadFile(folder, file) {
    const d = db();
    (d.files[folder] ||= []).push({ name: file.name, size: file.size, webUrl: '#', lastModifiedDateTime: new Date().toISOString(), lastModifiedBy: { user: { displayName: DEV_USER.name } } });
    saveDb(d);
  },
  listFiles: (folder) => db().files[folder] || [],
};

export const LISTS = {
  projects: 'B1 Projects',
  approvals: 'B1 Approvals',          // audit trail: one row per signature / release / return
  notifications: 'B1 Notifications',  // in-app notices (Power Automate can mirror these to email / Teams)
  docs: 'B1 Documents',
};

async function token() {
  const account = msal.getActiveAccount();
  try {
    return (await msal.acquireTokenSilent({ scopes, account })).accessToken;
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) await msal.acquireTokenRedirect({ scopes, account });
    throw e;
  }
}

export async function gfetch(path, { method = 'GET', body, headers = {}, raw = false } = {}) {
  const t = await token();
  const res = await fetch(path.startsWith('http') ? path : G + path, {
    method,
    headers: {
      Authorization: `Bearer ${t}`,
      ...(body && !raw ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Graph ${res.status}: ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

let siteId;
export async function site() {
  if (siteId) return siteId;
  const s = await gfetch(`/sites/${env.VITE_SP_HOST}:${env.VITE_SP_SITE_PATH}`);
  return (siteId = s.id);
}

const L = (name) => encodeURIComponent(name);

export async function listItems(list) {
  if (LOCAL_DATA) return local.listItems(list);
  const id = await site();
  let url = `/sites/${id}/lists/${L(list)}/items?expand=fields&$top=999`;
  const out = [];
  while (url) {
    const r = await gfetch(url);
    out.push(...r.value.map((i) => ({ ...i.fields, itemId: i.id })));
    url = r['@odata.nextLink'];
  }
  return out;
}

export async function createItem(list, fields) {
  if (LOCAL_DATA) return local.createItem(list, fields);
  const id = await site();
  const r = await gfetch(`/sites/${id}/lists/${L(list)}/items`, { method: 'POST', body: { fields } });
  return { ...r.fields, itemId: r.id };
}

export async function updateItem(list, itemId, fields) {
  if (LOCAL_DATA) return local.updateItem(list, itemId, fields);
  const id = await site();
  return gfetch(`/sites/${id}/lists/${L(list)}/items/${itemId}/fields`, { method: 'PATCH', body: fields });
}

let driveId;
async function drive() {
  if (driveId) return driveId;
  const id = await site();
  const d = await gfetch(`/sites/${id}/lists/${L(LISTS.docs)}/drive`);
  return (driveId = d.id);
}

const pathOf = (folder, name) => `${encodeURIComponent(folder)}/${encodeURIComponent(name)}`;

export async function uploadFile(folder, file) {
  if (LOCAL_DATA) return local.uploadFile(folder, file);
  const d = await drive();
  if (file.size <= 4 * 1024 * 1024) {
    return gfetch(`/drives/${d}/root:/${pathOf(folder, file.name)}:/content`, {
      method: 'PUT', body: file, raw: true, headers: { 'Content-Type': file.type || 'application/octet-stream' },
    });
  }
  // Large file: upload session in 10 MiB chunks
  const { uploadUrl } = await gfetch(`/drives/${d}/root:/${pathOf(folder, file.name)}:/createUploadSession`, {
    method: 'POST', body: { item: { '@microsoft.graph.conflictBehavior': 'rename' } },
  });
  const CHUNK = 32 * 320 * 1024; // 10 MiB, must be a multiple of 320 KiB
  let last;
  for (let start = 0; start < file.size; start += CHUNK) {
    const end = Math.min(start + CHUNK, file.size);
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Range': `bytes ${start}-${end - 1}/${file.size}` },
      body: file.slice(start, end),
    });
    if (!res.ok && res.status !== 202) throw new Error(`Upload failed: ${res.status}`);
    last = res.status === 202 ? null : await res.json();
  }
  return last;
}

export async function listFiles(folder) {
  if (LOCAL_DATA) return local.listFiles(folder);
  const d = await drive();
  try {
    const r = await gfetch(`/drives/${d}/root:/${encodeURIComponent(folder)}:/children?$select=name,webUrl,lastModifiedDateTime,lastModifiedBy,size`);
    return r.value;
  } catch {
    return [];
  }
}

export async function folderUrl(folder) {
  if (LOCAL_DATA) return null;
  const d = await drive();
  try {
    const r = await gfetch(`/drives/${d}/root:/${encodeURIComponent(folder)}?$select=webUrl`);
    return r.webUrl;
  } catch {
    return null;
  }
}
