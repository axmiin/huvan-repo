// Shell

'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { sb, setReadOnly } from '../lib/supabase';
import { onColor } from '../lib/util';
import { RoleContext, canOpen, STAFF_PATHS } from '../lib/role';
import { LangContext, LANG_KEY, useLang, useT } from '../lib/i18n';

const Svg = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ width:18,height:18,flex:'none' }}>
    <path d={d}/>
  </svg>
);

const NAV = [
  ['/', 'Dashboard', 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z'],
  ['/sales/', 'Sales & Revenue', 'M23 6l-9.5 9.5-5-5L1 18 M17 6h6v6'],
  ['/expenses/', 'Expenses', 'M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z M9 7h6 M9 11h6'],
  ['/cash/', 'Cash & Accounts', 'M3 7h18v12H3z M3 7l2-3h14l2 3 M16 13h2'],
  ['/payroll/', 'Payroll', 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M23 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8'],
  ['/invoices/', 'Invoices', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h8'],
  ['/settings/', 'Settings', 'M12 2a10 10 0 1 0 0 20A10 10 0 0 0 12 2z M12 8v4 M12 16h.01'],
];
const MENU_IC = 'M3 12h18 M3 6h18 M3 18h18';
const CLOSE_IC = 'M18 6L6 18 M6 6l12 12';
const OUT_IC = 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9';
const SUN_IC = 'M12 1v2 M12 21v2 M4.22 4.22l1.42 1.42 M18.36 18.36l1.42 1.42 M1 12h2 M21 12h2 M4.22 19.78l1.42-1.42 M18.36 5.64l1.42-1.42 M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z';
const MOON_IC = 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z';

// One compact switch: the knob shows the flag of the current language (UK = English, Bangladesh = বাংলা).
const FlagUK = () => (
  <svg viewBox="0 0 60 60" width="100%" height="100%" aria-hidden="true">
    <defs><clipPath id="flag-uk-clip"><circle cx="30" cy="30" r="30"/></clipPath></defs>
    <g clipPath="url(#flag-uk-clip)">
      <rect width="60" height="60" fill="#1f3a93"/>
      <path d="M0 0L60 60M60 0L0 60" stroke="#fff" strokeWidth="11"/>
      <path d="M0 0L60 60M60 0L0 60" stroke="#d32f3f" strokeWidth="4"/>
      <path d="M30 0V60M0 30H60" stroke="#fff" strokeWidth="18"/>
      <path d="M30 0V60M0 30H60" stroke="#d32f3f" strokeWidth="10"/>
    </g>
  </svg>
);
const FlagBD = () => (
  <svg viewBox="0 0 60 60" width="100%" height="100%" aria-hidden="true">
    <circle cx="30" cy="30" r="30" fill="#006a4e"/>
    <circle cx="27" cy="30" r="13" fill="#f42a41"/>
  </svg>
);

function LangToggle() {
  const { lang, setLang } = useLang();
  const t = useT();
  const bn = lang === 'bn';
  const name = bn ? 'বাংলা' : 'English';
  return (
    <button type="button" role="switch" aria-checked={bn}
      aria-label={t('Language') + ': ' + name}
      title={bn ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
      onClick={() => setLang(bn ? 'en' : 'bn')}
      style={{ position:'relative',display:'block',width:56,height:28,margin:0,padding:0,borderRadius:14,cursor:'pointer',
        border:'1px solid var(--line)',background:'var(--bg)',boxShadow:'inset 0 2px 4px rgba(0,0,0,.12)' }}>
      <span style={{ position:'absolute',top:1,left:bn ? 29 : 1,width:24,height:24,borderRadius:'50%',overflow:'hidden',
        boxShadow:'0 1px 4px rgba(0,0,0,.35)',transition:'left .18s ease' }}>
        {bn ? <FlagBD/> : <FlagUK/>}
      </span>
    </button>
  );
}

const Brand = ({ onClick }) => (
  <Link href="/" className="brand" onClick={onClick} style={{ textDecoration:'none',color:'inherit' }}>
    <img src="/Logo.png" alt="Huvan" style={{ height:32,width:32,maxWidth:32,objectFit:'cover',borderRadius:8 }} />
    <span>Huvan Pro</span>
  </Link>
);

function Sidebar({ path, onNav, onSignOut, email, role }) {
  const t = useT();
  const nav = role === 'staff' ? NAV.filter(([h]) => STAFF_PATHS.includes(h)) : NAV;
  return (
    <div className="sidebar-inner">
      <Brand/>
      <nav className="sidenav">
        {nav.map(([h,label,d]) => (
          <Link key={h} href={h} className={'nl'+(path===h?' on':'')} onClick={onNav}>
            <Svg d={d}/>{t(label)}
          </Link>
        ))}
      </nav>
      <span className="sp"/>
      {email && (
        <div style={{ marginBottom:8 }}>
          <div style={{ fontSize:11,color:'var(--muted)',marginBottom:4,paddingLeft:2 }}>{t('Signed in as')}</div>
          <div style={{ padding:'9px 12px',borderRadius:10,border:'1px solid var(--line)',background:'var(--bg)',fontSize:12,fontWeight:600,color:'var(--ink)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }} title={email}>
            {email}
          </div>
        </div>
      )}
      <div style={{ marginBottom:8 }}><LangToggle/></div>
      <button type="button" className="nl signout" onClick={onSignOut}>
        <Svg d={OUT_IC}/>{t('Sign out')}
      </button>
    </div>
  );
}

export default function Shell({ children }) {
  const [lang, setLangState] = useState('en');
  const setLang = (v) => {
    setLangState(v);
    try { localStorage.setItem(LANG_KEY, v); } catch {}
    document.documentElement.lang = v === 'bn' ? 'bn' : 'en';
  };
  useEffect(() => {
    let v = 'en';
    try { v = localStorage.getItem(LANG_KEY) === 'bn' ? 'bn' : 'en'; } catch {}
    setLangState(v);
    document.documentElement.lang = v;
  }, []);
  return <LangContext.Provider value={{ lang, setLang }}><ShellInner>{children}</ShellInner></LangContext.Provider>;
}

function ShellInner({ children }) {
  const t = useT();
  const [session, setSession] = useState(undefined);
  const [role, setRole] = useState(undefined);
  const [theme, setTheme] = useState('light');
  const [isSignUp, setIsSignUp] = useState(false);
  const [em, setEm] = useState('');
  const [pw, setPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const path = usePathname();

  const applyTheme = (mode) => {
    if (mode === 'system') {
      document.documentElement.removeAttribute('data-theme');
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      setTheme(prefersDark ? 'dark' : 'light');
    } else {
      document.documentElement.setAttribute('data-theme', mode);
      setTheme(mode);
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

  const hydratedUid = useRef(null);
  const hydrateUser = async (activeSession) => {
    // Supabase re-emits SIGNED_IN whenever the tab regains focus. For the same user that must not blank the app and reload every page.
    if (activeSession?.user && hydratedUid.current === activeSession.user.id) { setSession(activeSession); return; }
    hydratedUid.current = activeSession?.user?.id || null;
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
        const accent = pref.accent || '#C19A6B';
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

  useEffect(() => { setDrawerOpen(false); }, [path]);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawerOpen]);

  if (session === undefined || (session && role === undefined)) return null;

  if (!session) {
    return (
      <div className="login">
        <div className="card">
          {/* Separate keyed forms for sign-in and sign-up, so iOS/Chrome never mistake the sign-in form for a registration form. */}
          <form key={isSignUp ? 'signup' : 'signin'} id={isSignUp ? 'signup-form' : 'login-form'} name={isSignUp ? 'signup' : 'login'} method="post" autoComplete="on" onSubmit={async (e) => {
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
              else setMsg(t('Account created. Ask the owner to approve your role (or confirm your email if required).'));
            } else {
              const r = await sb.auth.signInWithPassword({ email, password:pw });
              setSubmitting(false);
              if (r.error) setErr(t('Sign-in failed. Check your email and password.'));
              else if (r.data?.session) await hydrateUser(r.data.session);
            }
          }}>
            <Brand/>
            <p style={{ fontSize:12,color:'var(--muted)',marginTop:4,marginBottom:8 }}>
              {t(isSignUp ? 'Create a staff account to request access.' : 'Sign in to your account.')}
            </p>
            <label htmlFor={isSignUp ? 'signup-email' : 'login-email'}>{t('Email')}</label>
            <input id={isSignUp ? 'signup-email' : 'login-email'} name="username" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={em} onChange={e => setEm(e.target.value)} required/>
            <label htmlFor={isSignUp ? 'signup-password' : 'login-password'}>{t('Password')}</label>
            <div style={{ position:'relative' }}>
              <input id={isSignUp ? 'signup-password' : 'login-password'} name="password" type={showPw ? 'text' : 'password'} autoComplete={isSignUp ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={pw} onChange={e => setPw(e.target.value)} required style={{ paddingRight:64 }}/>
              <button type="button" tabIndex={-1} aria-label={t(showPw ? 'Hide password' : 'Show password')} onClick={() => setShowPw(v => !v)}
                style={{ position:'absolute',right:6,top:'50%',transform:'translateY(-50%)',margin:0,padding:'4px 8px',background:'transparent',color:'var(--muted)',border:'none',fontSize:12,fontWeight:600,cursor:'pointer' }}>
                {t(showPw ? 'Hide' : 'Show')}
              </button>
            </div>
            <button type="submit" disabled={submitting} style={{ width:'100%' }}>
              {t(submitting ? (isSignUp ? 'Creating account…' : 'Signing in…') : (isSignUp ? 'Create account' : 'Sign in'))}
            </button>
            {msg && <p style={{ fontSize:12,color:'#27ae60',marginTop:8 }}>{msg}</p>}
            <p className="err">{err}</p>
          </form>
          <button type="button" onClick={() => { setIsSignUp(v => !v); setErr(''); setMsg(''); setShowPw(false); }} style={{ width:'100%',marginTop:6,background:'transparent',color:'var(--muted)',border:'none',fontSize:12,cursor:'pointer' }}>
            {t(isSignUp ? 'Already have an account? Sign in' : 'New staff? Request access')}
          </button>
          <div style={{ display:'flex',justifyContent:'center',marginTop:10 }}><LangToggle/></div>
        </div>
      </div>
    );
  }

  if (role === 'pending') {
    return (
      <div className="login">
        <div className="card" style={{ textAlign:'center' }}>
          <Brand/>
          <h2 style={{ fontSize:16,marginTop:12,marginBottom:6 }}>{t('Account pending approval')}</h2>
          <p style={{ fontSize:13,color:'var(--muted)',marginBottom:16 }}>
            {t('Signed in as')} <strong>{session.user.email}</strong>. {t('An owner needs to assign your role before you can view records.')}
          </p>
          <button type="button" disabled={signingOut} onClick={handleSignOut} style={{ width:'100%' }}>
            {t(signingOut ? 'Signing out…' : 'Sign out')}
          </button>
          <div style={{ display:'flex',justifyContent:'center',marginTop:12 }}><LangToggle/></div>
        </div>
      </div>
    );
  }

  const userEmail = session.user.email || '';

  return (
    <div className="shell">
      <aside className="side">
        <Sidebar path={path} onNav={() => {}} onSignOut={handleSignOut} email={userEmail} role={role}/>
      </aside>
      {drawerOpen && <div className="drawer-overlay" onClick={() => setDrawerOpen(false)}/>}
      <aside className={'drawer'+(drawerOpen?' drawer-open':'')}>
        <div style={{ display:'flex',justifyContent:'flex-end',padding:'12px 12px 0' }}>
          <button onClick={() => setDrawerOpen(false)} style={{ margin:0,padding:6,background:'none',border:'none',color:'var(--muted)',cursor:'pointer' }}>
            <Svg d={CLOSE_IC}/>
          </button>
        </div>
        <Sidebar path={path} onNav={() => setDrawerOpen(false)} onSignOut={handleSignOut} email={userEmail} role={role}/>
      </aside>
      <div className="main-wrap">
        {role === 'viewer' && (
          <div style={{ background:'var(--soft)',borderBottom:'1px solid var(--line)',padding:'6px 16px',fontSize:12,color:'var(--ink)',textAlign:'center' }}>
            <strong>{t('View-only access.')}</strong> {t('You can see everything but cannot make changes.')}
          </div>
        )}
        <header className="top">
          <button aria-label={t('Open menu')} onClick={() => setDrawerOpen(true)} style={{ margin:0,padding:6,background:'none',border:'none',color:'var(--ink)',cursor:'pointer' }}>
            <Svg d={MENU_IC}/>
          </button>
          <Brand/>
          <LangToggle/>
          <button
            aria-label={t(theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')}
            title={t(theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')}
            onClick={toggleTheme}
            style={{ margin:0,padding:6,background:'none',border:'none',color:'var(--ink)',cursor:'pointer' }}>
            <Svg d={theme === 'dark' ? SUN_IC : MOON_IC}/>
          </button>
        </header>
        <main>
          <RoleContext.Provider value={role}>
            {canOpen(role, path) ? children : (
              <>
                <h1>{t('No access')}</h1>
                <p className="muted" style={{ marginBottom:12 }}>{t('Your account does not have access to this page.')}</p>
                <Link href="/" style={{ color:'var(--accent)',fontWeight:600 }}>{t('Go to dashboard')}</Link>
              </>
            )}
          </RoleContext.Provider>
        </main>
      </div>
    </div>
  );
}
