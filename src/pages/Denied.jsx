const GROUPS = [['SG-B1-Originators', 'Propose & report'], ['SG-B1-Approvers', 'Review & sign'], ['SG-B1-Accounting', 'Register, close, audit']];

export default function Denied({ me, onSignOut }) {
  return (
    <div className="center" style={{ padding: 'var(--space-6)' }}>
      <div className="col" style={{ maxWidth: 520, gap: 'var(--space-3)' }}>
        <div className="kicker">Access not granted</div>
        <h1 className="h-display" style={{ margin: 0 }}>You’re signed in, but not yet a member of a B-1 group.</h1>
        <p className="justify" style={{ margin: 0 }}>
          Signed in as <strong style={{ fontWeight: 600 }}>{me.email}</strong>. Access is granted through Microsoft Entra ID security groups.
          Ask your Section Head or IT to add you to one of:
        </p>
        <div className="list">
          {GROUPS.map(([g, d]) => (
            <div key={g} className="row" style={{ justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--color-divider)', fontSize: 14 }}>
              <code style={{ fontSize: 13 }}>{g}</code><span className="muted">{d}</span>
            </div>
          ))}
        </div>
        <div className="row gap-8 wrap" style={{ marginTop: 'var(--space-2)' }}>
          <a className="btn btn-primary" href={`mailto:?subject=${encodeURIComponent('B-1 Portal access request')}&body=${encodeURIComponent(`Please add ${me.email} to the appropriate B-1 Entra ID group.`)}`}>Request access</a>
          <button className="btn btn-secondary" onClick={onSignOut}>Sign out</button>
        </div>
      </div>
    </div>
  );
}
