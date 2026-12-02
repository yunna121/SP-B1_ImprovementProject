import { useEffect, useState, useCallback } from 'react';
import { useMsal } from '@azure/msal-react';
import { scopes } from './authConfig';
import { DEV, LOCAL_DATA, LISTS, isDevDbEmpty, listItems, resetDevData } from './graph';
import { DEMO_PERSONAS, ROLES, personaFromAccount, visibleProjects, withMeta } from './personas';
import { markRead, needsMe, notificationsFor } from './workflow';
import { seedDemo } from './seed';
import { fmtDate } from './b1';
import { Icon } from './ui';
import Login from './pages/Login';
import Projects from './pages/Projects';
import ProjectView from './pages/ProjectView';
import ProposalEntry from './pages/ProposalEntry';
import FlowPage from './pages/FlowPage';

function useHashRoute() {
  const [hash, setHash] = useState(window.location.hash || '#/');
  useEffect(() => {
    const on = () => setHash(window.location.hash || '#/');
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const parts = hash.replace(/^#\/?/, '').split('/');
  return { page: parts[0] || 'list', id: parts[1] };
}

export default function App() {
  const { instance, accounts, inProgress } = useMsal();
  const [loginError, setLoginError] = useState(() => { const e = sessionStorage.getItem('b1-login-error'); sessionStorage.removeItem('b1-login-error'); return e; });
  const account = DEV ? null : instance.getActiveAccount() || accounts[0];
  const signIn = async () => {
    setLoginError(null);
    try {
      if (!import.meta.env.VITE_CLIENT_ID || /^0{8}-/.test(import.meta.env.VITE_CLIENT_ID)) throw new Error('VITE_CLIENT_ID is not set. Fill in .env.local and restart npm run dev.');
      sessionStorage.setItem('b1-after-login', '#/new');
      await instance.loginRedirect({ scopes });
    } catch (e) {
      console.error(e);
      setLoginError(`${e.errorCode || e.name || 'Error'}: ${e.errorMessage || e.message}`);
    }
  };
  // Single sign-on: someone arriving from SharePoint is already signed in to Microsoft 365,
  // so sign them in automatically — first silently, otherwise a quick redirect that comes straight back.
  // Auto sign-in is off by default so the sign-in page shows first. Set VITE_AUTO_SIGNIN=true to skip it (e.g. links from SharePoint).
  const [auto, setAuto] = useState(() => !DEV && import.meta.env.VITE_AUTO_SIGNIN === 'true' && !loginError && sessionStorage.getItem('b1-auto') !== 'tried');
  useEffect(() => {
    if (DEV || account || !auto || inProgress !== 'none') return;
    sessionStorage.setItem('b1-auto', 'tried');
    sessionStorage.setItem('b1-after-login', '#/new');
    const hint = new URLSearchParams(window.location.search).get('login_hint') || undefined;
    instance.ssoSilent({ scopes, loginHint: hint })
      .then((r) => { instance.setActiveAccount(r.account); sessionStorage.removeItem('b1-auto'); })
      .catch(() => instance.loginRedirect({ scopes, loginHint: hint }).catch((e) => { setLoginError(`${e.errorCode || 'Error'}: ${e.errorMessage || e.message}`); setAuto(false); }));
  }, [account, auto, inProgress, instance]);
  useEffect(() => { if (account) sessionStorage.removeItem('b1-auto'); }, [account]);

  if (DEV) return <Portal />;
  if (!account && auto && !loginError) return <div className="center muted" style={{ fontSize: 14 }}>Signing you in with Microsoft…</div>;
  if (!account) return <Login busy={inProgress !== 'none'} error={loginError} onSignIn={signIn} />;
  return <Portal account={account} />;
}

function Portal({ account }) {
  const { instance } = useMsal();
  const [personaKey, setPersonaKey] = useState(() => localStorage.getItem('b1-persona') || DEMO_PERSONAS[0].key);
  const me = DEV ? withMeta(DEMO_PERSONAS.find((p) => p.key === personaKey) || DEMO_PERSONAS[0]) : personaFromAccount(account);
  const [data, setData] = useState({ projects: [], approvals: [], notifications: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [menu, setMenu] = useState(null); // 'account' | 'bell'
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light');
  const toggleTheme = () => { const t = theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('b1-theme', t); setTheme(t); };
  const route = useHashRoute();
  // Right after signing in, open the B-1 form
  useEffect(() => {
    const go = sessionStorage.getItem('b1-after-login');
    if (go) { sessionStorage.removeItem('b1-after-login'); window.location.hash = go; }
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      if (LOCAL_DATA && isDevDbEmpty()) await seedDemo();
      const [projects, approvals, notifications] = await Promise.all([listItems(LISTS.projects), listItems(LISTS.approvals), listItems(LISTS.notifications)]);
      setData({ projects, approvals, notifications });
      setError(null);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const flash = (m) => { setToast(m); clearTimeout(window.__t); window.__t = setTimeout(() => setToast(null), 3500); };
  const signOut = () => (DEV ? flash('Test mode — use “View as” to switch users') : instance.logoutRedirect({ account }));
  const switchPersona = (k) => { localStorage.setItem('b1-persona', k); setPersonaKey(k); setMenu(null); window.location.hash = '#/list'; };

  const projects = visibleProjects(data.projects, me);
  const tasks = projects.filter((p) => needsMe(p, me));
  const notes = notificationsFor(data.notifications, me);
  const unread = notes.filter((n) => !n.IsRead).length;

  const ctx = { me, projects, approvals: data.approvals, reload, flash, loading };
  const page = {
    list: <Projects {...ctx} />,
    tasks: <Projects {...ctx} onlyTasks />,
    new: me.role === 'Initiator' ? <ProposalEntry key={route.id || 'new'} {...ctx} editId={route.id} /> : <Projects {...ctx} />,
    p: <ProjectView {...ctx} id={route.id} />,
    flow: <FlowPage />,
  }[route.page] || <Projects {...ctx} />;
  const nav = [['list', 'Projects', 'dashboard'], ['tasks', 'Awaiting me', 'inbox', tasks.length], ...(me.role === 'Initiator' ? [['new', 'New B-1', 'filePlus']] : []), ['flow', 'Approval flow', 'chart']];
  const active = route.page === 'p' ? 'list' : route.page;

  const openNote = async (n) => { setMenu(null); if (!n.IsRead) { await markRead(n); reload(); } if (n.ProjectItemId) window.location.hash = `#/p/${n.ProjectItemId}`; };

  return (
    <div className="app">
      <aside className="side">
        <div className="side-brand">
          <div className="side-title">B-1 Projects</div>
          <div className="side-sub">Improvement Project · MOC</div>
        </div>
        <nav className="side-nav">
          {nav.map(([k, l, ic, badge]) => (
            <a key={k} href={`#/${k}`} className={active === k ? 'active' : ''}>
              <Icon name={ic} size={17} /><span style={{ flex: 1 }}>{l}</span>{badge != null && <span className="badge">{badge}</span>}
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <div className="row gap-8"><span className="dot" />{DEV ? 'Demo mode' : LOCAL_DATA ? 'Signed in · test data' : 'SharePoint connected'}</div>
          <div style={{ fontSize: 11 }}>{me.roleLabel} · {me.scopeLabel}</div>
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <div className="top-brand">B-1 Projects</div>
          {DEV && (
            <label className="persona noprint">
              <span>View as</span>
              <select value={personaKey} onChange={(e) => switchPersona(e.target.value)}>
                {DEMO_PERSONAS.map((p) => <option key={p.key} value={p.key}>{ROLES[p.role]}{p.plant ? ` · ${p.plant}` : ''} — {p.name}</option>)}
              </select>
            </label>
          )}
          <div style={{ flex: 1 }} />
          <button className="bell theme-toggle" onClick={toggleTheme} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'} aria-label="Toggle light / night mode">
            {theme === 'dark'
              ? <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
              : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>}
          </button>
          <button className="bell" onClick={() => setMenu(menu === 'bell' ? null : 'bell')} title="Notifications">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M10.27 21a2 2 0 0 0 3.46 0" /><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33" /></svg>
            {!!unread && <span className="bell-n">{unread}</span>}
          </button>
          <button className="account" onClick={() => setMenu(menu === 'account' ? null : 'account')}>
            <span className="avatar">{me.initials}</span>
            <span className="account-text"><span>{me.name}</span><span className="muted" style={{ fontSize: 11 }}>{me.roleLabel} · {me.scopeLabel}</span></span>
          </button>
        </header>
        <main className="content">
          {error && <div className="page"><div className="notice"><Icon name="alert" /><span>Could not load data. {error}</span></div></div>}
          {page}
        </main>
        <nav className="bottom-nav" style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }}>
          {nav.map(([k, l, ic, badge]) => <a key={k} href={`#/${k}`} className={active === k ? 'active' : ''}><Icon name={ic} size={20} />{badge ? `${l} · ${badge}` : l}</a>)}
        </nav>
      </div>

      {menu && <div className="scrim" onClick={() => setMenu(null)} />}
      {menu === 'bell' && (
        <div className="menu notes">
          <div className="row" style={{ justifyContent: 'space-between' }}><span className="h-name">Notifications</span><span className="muted" style={{ fontSize: 12 }}>{me.roleLabel}</span></div>
          <div className="col">
            {!notes.length && <span className="muted" style={{ fontSize: 13 }}>No notifications.</span>}
            {notes.slice(0, 12).map((n) => (
              <button key={n.itemId} className={`note ${n.IsRead ? '' : 'unread'}`} onClick={() => openNote(n)}>
                <span className={`note-kind ${n.Kind === 'info' ? 'info' : ''}`}>{n.Kind === 'info' ? 'FYI' : 'Action'}</span>
                <span className="col gap-4" style={{ minWidth: 0 }}><span style={{ fontSize: 13 }}>{n.Title}</span><span className="row-meta">{fmtDate(n.Created)}</span></span>
              </button>
            ))}
          </div>
        </div>
      )}
      {menu === 'account' && (
        <div className="menu">
          <div className="row gap-12"><span className="avatar lg">{me.initials}</span><span className="col"><span className="h-name">{me.name}</span><span className="muted" style={{ fontSize: 12 }}>{me.email}</span></span></div>
          <div className="col gap-4 rule-top"><div className="label-caps">Role</div><div style={{ fontSize: 13 }}>{me.roleLabel} · sees {me.plant ? `${me.plant} projects only` : 'all plants'}</div></div>
          {!DEV && <div className="col gap-4"><div className="label-caps">Signed in with Microsoft</div><div style={{ fontSize: 13 }}>{LOCAL_DATA ? 'Data: test data in this browser (SharePoint not connected yet)' : 'Data: SharePoint'}</div></div>}
          {LOCAL_DATA && <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => { if (confirm('Reset to the original demo projects?')) { resetDevData(); setMenu(null); reload(); } }}>Reset demo data</button>}
          <button className="btn btn-secondary" style={{ width: '100%' }} onClick={signOut}><Icon name="logout" size={15} />Sign out</button>
        </div>
      )}
      {toast && <div className="toast"><Icon name="check" size={15} />{toast}</div>}
    </div>
  );
}
