import { Icon, MsLogo } from '../ui';

export default function Login({ onSignIn, busy, error }) {
  return (
    <div className="center" style={{ padding: 'var(--space-6)' }}>
      <div className="signin" style={{ position: 'static', width: 'min(440px, 100%)', background: '#fff' }}>
        <div className="kicker">Inteplast Group · Management Improvement</div>
        <h2 style={{ fontSize: 26, margin: 0 }}>B-1 Improvement Proposal</h2>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>Fill in and submit the Improvement Proposal &amp; Capital Report (B-1) and Cost Estimation (B-2). Sign in with your company Microsoft account.</p>
        <button className="btn btn-primary" onClick={onSignIn} disabled={busy} style={{ width: '100%', padding: '12px 16px', fontSize: 15, gap: 12, marginTop: 'var(--space-2)' }}>
          <MsLogo />{busy ? 'Signing in…' : 'Sign in with Microsoft'}
        </button>
        {error && <div className="notice" style={{ fontSize: 13, wordBreak: 'break-word' }}><Icon name="alert" color="var(--color-accent-700)" /><span>{error}</span></div>}
        <div className="muted tnum" style={{ fontSize: 11 }}>Procedure IPSYP012 · Version 3.0</div>
      </div>
    </div>
  );
}
