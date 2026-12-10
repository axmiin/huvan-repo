// Shell

'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { sb, setReadOnly } from '../lib/supabase';
import { onColor } from '../lib/util';
import { RoleContext, canOpen, STAFF_PATHS } from '../lib/role';

const Svg = ({ d, size = 18 }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ width:size,height:size,flex:'none' }}>
    <path d={d}/>
  </svg>
);

// [href, label, icon]
const NAV = {
  '/': ['Dashboard', 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z'],
  '/sales/': ['Sales & Revenue', 'M23 6l-9.5 9.5-5-5L1 18 M17 6h6v6'],
  '/expenses/': ['Expenses', 'M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z M9 7h6 M9 11h6'],
  '/cash/': ['Cash & Accounts', 'M3 7h18v12H3z M3 7l2-3h14l2 3 M16 13h2'],
  '/payroll/': ['Payroll', 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M23 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8'],
  '/invoices/': ['Invoices', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h8'],
  '/settings/': ['Settings', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'],
};
const GROUPS = [
  ['Overview', ['/']],
  ['Finance', ['/sales/', '/expenses/', '/cash/']],
  ['People', ['/payroll/']],
  ['Documents', ['/invoices/']],
  ['System', ['/settings/']],
];
const MENU_IC = 'M3 12h18 M3 6h18 M3 18h18';
const CLOSE_IC = 'M18 6L6 18 M6 6l12 12';
const OUT_IC = 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9';
const CHEV_IC = 'M6 9l6 6 6-6';
const SUN_IC = 'M12 1v2 M12 21v2 M4.22 4.22l1.42 1.42 M18.36 18.36l1.42 1.42 M1 12h2 M21 12h2 M4.22 19.78l1.42-1.42 M18.36 5.64l1.42-1.42 M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z';
const MOON_IC = 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z';

const initials = (email) => (email || '?').split('@')[0].replace(/[^a-z0-9]/gi, ' ').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('') || '?';
const pathTitle = (path) => {
  const p = path.endsWith('/') ? path : path + '/';
  return (NAV[path] || NAV[p] || [''])[0];
};

const Brand = ({ onClick, light }) => (
  <Link href="/" className="brand" onClick={onClick} style={light ? { color:'var(--ink)',padding:0 } : undefined}>
    <img src="/Logo.png" alt="Huvan" style={{ height:32,width:32,maxWidth:32,objectFit:'cover',borderRadius:9 }} />
    <span>Huvan Pro</span>
  </Link>
);

function Sidebar({ path, onNav, onSignOut, email, role }) {
  const allowed = (h) => role !== 'staff' || STAFF_PATHS.includes(h);
  const here = path.endsWith('/') ? path : path + '/';
  return (
    <div className="sidebar-inner">
      <Brand onClick={onNav}/>
      {GROUPS.map(([label, items]) => {
        const shown = items.filter(allowed);
        if (!shown.length) return null;
        return (
          <div className="nav-group" key={label}>
            <div className="nav-label">{label}</div>
            <nav className="sidenav">
              {shown.map((h) => (
                <Link key={h} href={h} className={'nl' + (here === h ? ' on' : '')} onClick={onNav}>
                  <Svg d={NAV[h][1]}/>{NAV[h][0]}
                </Link>
              ))}
            </nav>
          </div>
        );
      })}
      <span className="sp"/>
      {email && (
        <div className="side-user">
          <span className="av">{initials(email)}</span>
          <div className="who"><b title={email}>{email}</b><span>{role}</span></div>
        </div>
      )}
      <button type="button" className="nl signout" onClick={onSignOut}>
        <Svg d={OUT_IC}/>Sign out
      </button>
    </div>
  );
}

export default function Shell({ children }) {
  const [session, setSession] = useState(undefined);
  const [role, setRole] = useState(undefined);
  const [theme, setTheme] = useState('light');
  const [isSignUp, setIsSignUp] = useState(false);
  const [em, setEm] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const path = usePathname();

  const applyTheme = (t) => {
    if (t === 'system') {
      document.documentElement.removeAttribute('data-theme');
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      setTheme(prefersDark ? 'dark' : 'light');
    } else {
      document.documentElement.setAttribute('data-theme', t);
      setTheme(t);
    }
  };

  const toggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    if (session?.user?.id) {
      await sb.from('user_preferences').upsert({ id:session.user.id, theme:next, updated_at:new Date().toISOString() });
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setErr('');
    setMsg('');
    try { await sb.auth.signOut({ scope:'local' }); } catch {}
    applyTheme('light');
    setReadOnly(false);
    document.documentElement.removeAttribute('data-readonly');
    setSession(null);
    setRole(null);
    setEm('');
    setPw('');
    setIsSignUp(false);
    setSigningOut(false);
  };

  const hydrateUser = async (activeSession) => {
    setSession(activeSession);
    if (!activeSession?.user) {
      applyTheme('light');
      setRole(null);
      return;
    }
    setRole(undefined);
    const uid = activeSession.user.id;
    const email = activeSession.user.email;
    try {
      if (email) await sb.from('profiles').update({ email }).eq('id', uid);
      const { data: prof } = await sb.from('profiles').select('role').eq('id', uid).maybeSingle();
      const r = prof?.role || 'pending';
      // Must be set before the role state, so pages never render a writable UI for a viewer.
      setReadOnly(r === 'viewer');
      if (r === 'viewer') document.documentElement.setAttribute('data-readonly', 'true');
      else document.documentElement.removeAttribute('data-readonly');
      setRole(r);
      const { data: pref } = await sb.from('user_preferences').select('theme,accent').eq('id', uid).maybeSingle();
      if (pref) {
        applyTheme(pref.theme || 'light');
        const accent = pref.accent || '#3D5AFE';
        document.documentElement.style.setProperty('--accent', accent);
        document.documentElement.style.setProperty('--on', onColor(accent));
      } else {
        applyTheme('light');
      }
    } catch {
      setReadOnly(false);
      document.documentElement.removeAttribute('data-readonly');
      setRole('pending');
    }
  };

  useEffect(() => {
    let active = true;
    applyTheme('light');
    sb.auth.getSession().then(({ data }) => { if (active) hydrateUser(data.session); });
    const { data } = sb.auth.onAuthStateChange((_e, s) => { if (active) hydrateUser(s); });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => { setDrawerOpen(false); setMenuOpen(false); }, [path]);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawerOpen]);

  if (session === undefined || (session && role === undefined)) return null;

  const authArt = (
    <div className="auth-art">
      <Brand/>
      <div>
        <h2>Run the whole café from one place.</h2>
        <p>Sales, expenses, cash accounts, payroll and invoices - tracked in one system with role-based access for your team.</p>
        <div className="auth-feats">
          <div><i>₨</i>Daily sales, expenses and cash balances</div>
          <div><i>👥</i>Payroll with bonus rules and payslips</div>
          <div><i>🧾</i>Invoices and quotations as PDF</div>
          <div><i>🔒</i>Owner, staff and view-only access</div>
        </div>
      </div>
      <p style={{ fontSize:12,color:'#64748b' }}>© Huvan Café</p>
    </div>
  );

  if (!session) {
    return (
      <div className="auth">
        {authArt}
        <div className="auth-form">
          <div className="auth-card">
            <h1>{isSignUp ? 'Create your account' : 'Welcome back'}</h1>
            <p className="muted" style={{ fontSize:13 }}>
              {isSignUp ? 'Create a staff account to request access.' : 'Sign in to your Huvan Pro account.'}
            </p>
            <div className="card">
              <form method="post" autoComplete="on" onSubmit={async (e) => {
                e.preventDefault();
                setErr('');
                setMsg('');
                setSubmitting(true);
                const email = em.trim();
                if (isSignUp) {
                  const { data, error } = await sb.auth.signUp({ email, password:pw });
                  setSubmitting(false);
                  if (error) return setErr(error.message);
                  if (data.session) await hydrateUser(data.session);
                  else setMsg('Account created. Ask the owner to approve your role (or confirm your email if required).');
                } else {
                  const r = await sb.auth.signInWithPassword({ email, password:pw });
                  setSubmitting(false);
                  if (r.error) setErr('Sign-in failed. Check your email and password.');
                  else if (r.data?.session) await hydrateUser(r.data.session);
                }
              }}>
                <label htmlFor="login-email" style={{ marginTop:0 }}>Email</label>
                <input id="login-email" name="email" type="email" autoComplete="username" value={em} onChange={e => setEm(e.target.value)} required/>
                <label htmlFor="login-password">Password</label>
                <input id="login-password" name="password" type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} required/>
                <button type="submit" disabled={submitting} style={{ width:'100%',marginTop:18 }}>
                  {submitting ? (isSignUp ? 'Creating account…' : 'Signing in…') : (isSignUp ? 'Create account' : 'Sign in')}
                </button>
                {msg && <p style={{ fontSize:12.5,color:'var(--ok)',marginTop:10 }}>{msg}</p>}
                {err && <p className="err">{err}</p>}
              </form>
            </div>
            <button type="button" className="alt" onClick={() => { setIsSignUp(v => !v); setErr(''); setMsg(''); }} style={{ width:'100%',marginTop:14,background:'transparent',border:'none',color:'var(--muted)' }}>
              {isSignUp ? 'Already have an account? Sign in' : 'New staff? Create an account'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (role === 'pending') {
    return (
      <div className="auth">
        {authArt}
        <div className="auth-form">
          <div className="auth-card" style={{ textAlign:'center' }}>
            <div className="card">
              <span className="pill pending">Awaiting approval</span>
              <h1 style={{ fontSize:20,marginTop:14 }}>Account pending approval</h1>
              <p className="muted" style={{ fontSize:13,margin:'6px 0 18px' }}>
                Signed in as <strong style={{ color:'var(--ink)' }}>{session.user.email}</strong>. An owner needs to assign your role before you can view records.
              </p>
              <button type="button" disabled={signingOut} onClick={handleSignOut} style={{ width:'100%',margin:0 }}>
                {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const userEmail = session.user.email || '';
  const title = pathTitle(path);

  return (
    <div className="shell">
      <aside className="side">
        <Sidebar path={path} onNav={() => {}} onSignOut={handleSignOut} email={userEmail} role={role}/>
      </aside>
      {drawerOpen && <div className="drawer-overlay" onClick={() => setDrawerOpen(false)}/>}
      <aside className={'drawer'+(drawerOpen?' drawer-open':'')}>
        <div style={{ display:'flex',justifyContent:'flex-end',padding:'10px 10px 0' }}>
          <button onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="icon-btn" style={{ color:'var(--side-ink)' }}>
            <Svg d={CLOSE_IC}/>
          </button>
        </div>
        <Sidebar path={path} onNav={() => setDrawerOpen(false)} onSignOut={handleSignOut} email={userEmail} role={role}/>
      </aside>
      <div className="main-wrap">
        <header className="topbar">
          <button aria-label="Open menu" className="icon-btn menu-btn" onClick={() => setDrawerOpen(true)}><Svg d={MENU_IC}/></button>
          <div className="crumbs">
            <span className="root">Huvan Pro</span><span className="sep">/</span><b>{title || 'Huvan Pro'}</b>
          </div>
          <span className="sp"/>
          <span className={'pill ' + role}>{role}</span>
          <button
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="icon-btn" onClick={toggleTheme}>
            <Svg d={theme === 'dark' ? SUN_IC : MOON_IC}/>
          </button>
          <div className="usermenu">
            <button type="button" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}>
              <span className="av">{initials(userEmail)}</span><Svg d={CHEV_IC} size={14}/>
            </button>
            {menuOpen && <>
              <div className="pop-back" onClick={() => setMenuOpen(false)}/>
              <div className="pop" role="menu">
                <div className="who"><b title={userEmail}>{userEmail}</b><span style={{ textTransform:'capitalize' }}>{role} account</span></div>
                <button type="button" role="menuitem" onClick={handleSignOut}><Svg d={OUT_IC} size={16}/>Sign out</button>
              </div>
            </>}
          </div>
        </header>
        {role === 'viewer' && (
          <div className="banner"><strong>View-only access.</strong> You can see everything but cannot make changes.</div>
        )}
        <main>
          <RoleContext.Provider value={role}>
            {canOpen(role, path) ? children : (
              <>
                <h1>No access</h1>
                <p className="muted" style={{ marginBottom:12 }}>Your account does not have access to this page.</p>
                <Link href="/" style={{ color:'var(--accent)',fontWeight:600 }}>Go to dashboard</Link>
              </>
            )}
          </RoleContext.Provider>
        </main>
      </div>
    </div>
  );
}
