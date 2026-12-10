// Settings

'use client';
import { useEffect, useRef, useState } from 'react';
import { sb } from '../../lib/supabase';
import { f, onColor } from '../../lib/util';
import { DEFAULT_PROFILE, loadBusinessProfile } from '../../lib/business';

/* ── shared mini components ── */
const Inp = ({ style: s, ...p }) => (<input style={{ width:'100%',padding:'8px 10px',border:'1px solid var(--line)',borderRadius:9,background:'var(--bg)',color:'var(--ink)',font:'inherit',fontSize:13,...s }} {...p}/>);
const Btn = ({ alt, danger, style: s, ...p }) => (<button style={{ margin:0,padding:'8px 14px',background:danger?'#c0392b':alt?'transparent':'var(--accent)',color:danger?'#fff':alt?'var(--ink)':'var(--on)',border:alt?'1px solid var(--line)':'none',borderRadius:9,font:'inherit',fontWeight:600,fontSize:13,cursor:'pointer',...s }} {...p}/>);

const ACCENTS = [
  { name:'Caramel', value:'#C19A6B' },
  { name:'Slate', value:'#5B7FA6' },
  { name:'Sage', value:'#6A9B7E' },
  { name:'Rose', value:'#B56A7A' },
  { name:'Plum', value:'#7B5EA7' },
  { name:'Terracotta', value:'#C4714A' },
];

/* ── Bonus range validation ── */
const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

// Returns an error string, or '' if the range is valid. `others` are the other saved ranges.
const validateRange = (range, others) => {
  const from = num(range.revenue_from), to = num(range.revenue_to), bonus = num(range.bonus_amount);
  if (from === null || isNaN(from) || bonus === null || isNaN(bonus)) return 'Enter valid numbers for From and Bonus.';
  if (to !== null && isNaN(to)) return 'To must be a number (or blank for "and above").';
  if (from < 0) return 'From cannot be negative.';
  if (bonus < 0) return 'Bonus cannot be negative.';
  if (to !== null && to < from) return '"To" must be greater than or equal to "From".';
  const hi = to === null ? Infinity : to;
  for (const o of others) {
    const oFrom = num(o.revenue_from), oTo = num(o.revenue_to);
    const oHi = oTo === null ? Infinity : oTo;
    if (from <= oHi && oFrom <= hi) {
      return `Overlaps the existing range ${f(oFrom)} – ${oTo === null ? 'and above' : f(oTo)}.`;
    }
  }
  return '';
};

// Revenue stretches (between 0 and infinity) that no range covers - those months get no bonus.
const findGaps = (ranges) => {
  const sorted = ranges.map(r => ({ from: Number(r.revenue_from), to: num(r.revenue_to) === null ? Infinity : Number(r.revenue_to) }))
    .sort((a, b) => a.from - b.from);
  const gaps = [];
  let cursor = 0;
  for (const r of sorted) {
    if (r.from > cursor) gaps.push([cursor, r.from]);
    if (r.to === Infinity) return gaps;
    cursor = Math.max(cursor, r.to);
  }
  gaps.push([cursor, Infinity]);
  return gaps;
};

/* ── Tab 1: Payroll & Bonus ── */
function BonusTab({ readOnly = false }) {
  const [ranges, setRanges] = useState([]);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({ revenue_from:'', revenue_to:'', bonus_amount:'' });

  const [original, setOriginal] = useState([]); // ranges as stored in the database
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const r = await sb.from('bonus_ranges').select('*').order('revenue_from');
    if (r.data) { setRanges(r.data); setOriginal(r.data); }
  };
  useEffect(() => { load(); }, []);

  const updateRange = (id, field, value) => setRanges(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));

  const sameRange = (a, b) => String(a.revenue_from) === String(b.revenue_from)
    && String(a.revenue_to ?? '') === String(b.revenue_to ?? '')
    && String(a.bonus_amount) === String(b.bonus_amount);
  const isDirty = (r) => { const o = original.find(x => x.id === r.id); return !o || !sameRange(o, r); };
  const dirtyCount = ranges.filter(isDirty).length;

  // One button saves every edited row. All rows are validated together first; nothing is written if any row is invalid.
  const saveAll = async () => {
    const dirty = ranges.filter(isDirty);
    if (!dirty.length) return;
    for (const r of ranges) {
      const problem = validateRange(r, ranges.filter(x => x.id !== r.id));
      if (problem) return setErr(`Range starting at ${r.revenue_from === '' ? '(blank)' : r.revenue_from}: ${problem}`);
    }
    setErr(''); setSaving(true);
    const results = await Promise.all(dirty.map(r => sb.from('bonus_ranges').update({
      revenue_from: parseFloat(r.revenue_from),
      revenue_to: r.revenue_to === '' || r.revenue_to === null ? null : parseFloat(r.revenue_to),
      bonus_amount: parseFloat(r.bonus_amount),
    }).eq('id', r.id)));
    setSaving(false);
    const failed = results.find(x => x.error);
    if (failed) { setErr('Some changes could not be saved: ' + failed.error.message); return load(); }
    setSaved(true); setTimeout(() => setSaved(false), 2000); load();
  };

  const discardAll = () => { setRanges(original); setErr(''); };

  const deleteRange = async (id) => {
    if (!confirm('Delete this range?')) return;
    const r = await sb.from('bonus_ranges').delete().eq('id', id);
    if (r.error) return setErr(r.error.message);
    setRanges(prev => prev.filter(x => x.id !== id));
    setOriginal(prev => prev.filter(x => x.id !== id));
  };

  const addRange = async () => {
    const from = parseFloat(form.revenue_from);
    const to = form.revenue_to === '' ? null : parseFloat(form.revenue_to);
    const bonus = parseFloat(form.bonus_amount);
    const problem = validateRange(form, ranges);
    if (problem) return setErr(problem);
    const r = await sb.from('bonus_ranges').insert({ revenue_from:from, revenue_to:to, bonus_amount:bonus }).select().single();
    if (r.error) return setErr(r.error.message);
    const byFrom = (a, b) => Number(a.revenue_from) - Number(b.revenue_from);
    setRanges(prev => [...prev, r.data].sort(byFrom));
    setOriginal(prev => [...prev, r.data].sort(byFrom));
    setErr(''); setForm({ revenue_from:'', revenue_to:'', bonus_amount:'' });
  };

  const label = (r) => {
    if (+r.revenue_from === 0 && r.revenue_to !== null) return `Below MVR ${f(+r.revenue_to + 0.01)}`;
    if (r.revenue_to === null) return `MVR ${f(r.revenue_from)} and above`;
    return `MVR ${f(r.revenue_from)} – ${f(r.revenue_to)}`;
  };

  return (
    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))', gap:14 }}>
      <div className="card">
        <h2>Bonus ranges</h2>
        <p style={{ fontSize:12,color:'var(--muted)',marginBottom:14 }}>Monthly revenue thresholds that determine staff bonus. Leave "To" blank for "and above".</p>
        {ranges.length > 0 && findGaps(ranges).length > 0 && (
          <p style={{ fontSize:12,color:'#b9770e',marginBottom:8 }}>
            No bonus rule covers: {findGaps(ranges).map(([a,b]) => b === Infinity ? `MVR ${f(a)} and above` : `MVR ${f(a)} – ${f(b)}`).join(', ')}. Revenue in those gaps pays no bonus.
          </p>
        )}
        {err && <p className="err" style={{ marginBottom:8 }}>{err}</p>}
        <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr 1fr auto',gap:6,marginBottom:6 }}>
          {['From','To','Bonus',''].map(h => <span key={h} style={{ fontSize:11,fontWeight:600,color:'var(--muted)' }}>{h}</span>)}
        </div>
        {ranges.map(r => (
          <div key={r.id} style={{ display:'grid',gridTemplateColumns:'1fr 1fr 1fr auto',gap:6,marginBottom:6,alignItems:'center',borderLeft:isDirty(r)?'3px solid var(--accent)':'3px solid transparent',paddingLeft:6 }}>
            <Inp type="number" disabled={readOnly} value={r.revenue_from} onChange={e => updateRange(r.id,'revenue_from',e.target.value)}/>
            <Inp type="number" disabled={readOnly} value={r.revenue_to??''} placeholder="∞" onChange={e => updateRange(r.id,'revenue_to',e.target.value)}/>
            <Inp type="number" disabled={readOnly} value={r.bonus_amount} onChange={e => updateRange(r.id,'bonus_amount',e.target.value)}/>
            <div className="wr" style={{ display:'flex',gap:4 }}>
              <Btn alt onClick={()=>deleteRange(r.id)} style={{ padding:'6px 8px',fontSize:12 }}>✕</Btn>
            </div>
          </div>
        ))}
        <div className="wr" style={{ display:'flex',alignItems:'center',justifyContent:'flex-end',gap:8,marginTop:8 }}>
          {dirtyCount > 0 && <span style={{ fontSize:12,color:'var(--muted)',marginRight:'auto' }}>{dirtyCount} unsaved change{dirtyCount>1?'s':''}</span>}
          {dirtyCount > 0 && <Btn alt disabled={saving} onClick={discardAll}>Discard</Btn>}
          <Btn disabled={dirtyCount===0||saving} onClick={saveAll} style={{ opacity:dirtyCount===0?.5:1,background:saved?'#27ae60':undefined,color:saved?'#fff':undefined }}>
            {saving?'Saving…':saved?'Saved!':'Save all changes'}
          </Btn>
        </div>
        <div className="wr" style={{ borderTop:'1px solid var(--line)',marginTop:10,paddingTop:10 }}>
          <p style={{ fontSize:12,fontWeight:600,color:'var(--muted)',marginBottom:8 }}>Add new range</p>
          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr 1fr auto',gap:6,alignItems:'center' }}>
            <Inp type="number" placeholder="From" value={form.revenue_from} onChange={e=>setForm({...form,revenue_from:e.target.value})}/>
            <Inp type="number" placeholder="To (∞)" value={form.revenue_to} onChange={e=>setForm({...form,revenue_to:e.target.value})}/>
            <Inp type="number" placeholder="Bonus" value={form.bonus_amount} onChange={e=>setForm({...form,bonus_amount:e.target.value})}/>
            <Btn onClick={addRange} style={{ padding:'8px 10px',fontSize:12 }}>Add</Btn>
          </div>
        </div>
      </div>
      <div className="card">
        <h2>Current rules</h2>
        <p style={{ fontSize:12,color:'var(--muted)',marginBottom:14 }}>Active bonus rules applied when recording salary payments (saved values only).</p>
        {original.map(r => (
          <div key={r.id} style={{ display:'flex',justifyContent:'space-between',padding:'9px 0',borderBottom:'1px solid var(--line)',fontSize:13 }}>
            <span style={{ color:'var(--muted)' }}>{label(r)}</span>
            <span style={{ fontWeight:600,color:+r.bonus_amount===0?'var(--muted)':'var(--ink)' }}>{+r.bonus_amount===0?'No bonus':`MVR ${f(r.bonus_amount)}`}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Tab 2: Users & Permissions ── */
const ROLES = [
  { key:'owner', label:'Owner', desc:'Full access, including payroll, settings and user management.' },
  { key:'staff', label:'Staff', desc:'Record and edit day-to-day entries. No payroll or settings.' },
  { key:'viewer', label:'Viewer', desc:'Can see everything but cannot change anything.' },
  { key:'pending', label:'Pending', desc:'New signup. No access until approved.' },
];
const roleLabel = (k) => (ROLES.find(r => r.key === k) || ROLES[3]).label;
const initials = (email) => (email || '?').split('@')[0].replace(/[^a-z0-9]/gi, ' ').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('') || '?';

function UsersTab({ currentUserId }) {
  const [users, setUsers] = useState([]);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState('');
  const [savedRoles, setSavedRoles] = useState({}); // roles as stored in the database, ignoring unsaved dropdown edits

  const load = async () => {
    const r = await sb.from('profiles').select('id,email,role').order('email');
    if (r.data) {
      setSavedRoles(Object.fromEntries(r.data.map(u => [u.id, u.role || 'pending'])));
      setUsers([...r.data].sort((a, b) => (a.email || '').localeCompare(b.email || '')));
    }
  };
  useEffect(() => { load(); }, []);

  const changeRole = (id, role) => setUsers(prev => prev.map(u => u.id === id ? { ...u, role } : u));
  const ownersLeft = (excludeId) => users.filter(u => u.id !== excludeId && savedRoles[u.id] === 'owner').length;

  const saveUser = async (user, roleOverride) => {
    const role = roleOverride || user.role || 'pending';
    setErr('');
    if (user.id === currentUserId) return setErr('You cannot change your own role.');
    if (savedRoles[user.id] === 'owner' && role !== 'owner' && ownersLeft(user.id) === 0) {
      return setErr('You cannot demote the last owner - promote someone else to owner first.');
    }
    setBusy(user.id);
    const r = await sb.from('profiles').update({ role }).eq('id', user.id);
    setBusy('');
    if (r.error) return setErr(r.error.message);
    setSaved(user.id);
    setTimeout(() => setSaved(''), 2000);
    load();
  };

  const removeUser = async (user) => {
    if (user.id === currentUserId) return;
    if (savedRoles[user.id] === 'owner' && ownersLeft(user.id) === 0) return setErr('You cannot remove the last owner.');
    if (!confirm(`Remove ${user.email || 'this user'}? They will lose access immediately.`)) return;
    setErr('');
    const r = await sb.rpc('delete_user_account', { target_user_id: user.id });
    if (r.error) return setErr(r.error.message);
    load();
  };

  const row = (u) => {
    const isMe = u.id === currentUserId;
    const dirty = (u.role || 'pending') !== savedRoles[u.id];
    const isPending = savedRoles[u.id] === 'pending';
    return (
      <div key={u.id} className={'urow' + (isPending ? ' pending' : '')}>
        <div className="uwho">
          <div className="uav">{initials(u.email)}</div>
          <div className="uinfo">
            <div className="uemail" title={u.email || ''}>{u.email || '—'}</div>
            <div className="usub">{isMe ? 'You · ' : ''}{roleLabel(savedRoles[u.id])}{dirty ? ' · unsaved change' : ''}</div>
          </div>
        </div>
        <div className="uact">
          {isPending && !isMe && (
            <>
              <button type="button" className="ubtn" disabled={busy === u.id} onClick={() => saveUser(u, 'staff')}>Approve as staff</button>
              <button type="button" className="ubtn alt" disabled={busy === u.id} onClick={() => saveUser(u, 'viewer')}>Viewer</button>
            </>
          )}
          {!isPending && (
            <>
              <select value={u.role || 'pending'} disabled={isMe} title={isMe ? 'You cannot change your own role' : undefined} onChange={e => changeRole(u.id, e.target.value)} aria-label={'Role for ' + (u.email || 'user')}>
                {ROLES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
              </select>
              <button type="button" className="ubtn" disabled={isMe || !dirty || busy === u.id} onClick={() => saveUser(u)}
                style={saved === u.id ? { background:'#27ae60', color:'#fff' } : undefined}>
                {saved === u.id ? 'Saved' : busy === u.id ? 'Saving…' : 'Save'}
              </button>
            </>
          )}
          {!isMe && <button type="button" className="ubtn danger" title="Remove user" aria-label={'Remove ' + (u.email || 'user')} onClick={() => removeUser(u)}>✕</button>}
        </div>
      </div>
    );
  };

  const pending = users.filter(u => savedRoles[u.id] === 'pending');
  const team = users.filter(u => savedRoles[u.id] !== 'pending');

  return (
    <div className="card">
      <h2>Users & permissions</h2>
      <p style={{ fontSize:12,color:'var(--muted)',marginBottom:14 }}>Approve new signups and choose what each person can do. Only owners can open this tab.</p>
      <div className="roles-legend">
        {ROLES.map(r => <div key={r.key}><b>{r.label}</b>{r.desc}</div>)}
      </div>
      {err && <p className="err" style={{ marginBottom:8 }}>{err}</p>}
      {pending.length > 0 && <>
        <div className="sec-title">Awaiting approval ({pending.length})</div>
        {pending.map(row)}
      </>}
      <div className="sec-title">Team ({team.length})</div>
      {team.length === 0 && <p className="muted" style={{ fontSize:13 }}>No approved users yet.</p>}
      {team.map(row)}
    </div>
  );
}

/* ── Tab: Business details ── */
const BIZ_FIELDS = [
  { key:'business_name', label:'Business name', hint:'Shown on invoices and payslips.', required:true },
  { key:'phone', label:'Phone', hint:'Shown in the invoice header. Separate several numbers with " / ".' },
  { key:'email', label:'Email', type:'email' },
  { key:'address', label:'Address', multiline:true, hint:'One line per row on the invoice header.' },
  { key:'signatory', label:'Payslip signatory name', hint:'Printed as "Authorised by" on every payslip.', required:true },
  { key:'signatory_position', label:'Signatory position', hint:'Printed under the name, e.g. Manager.' },
  { key:'account_name', label:'Bank account name', hint:'Printed under "Account Details" on invoices.' },
  { key:'account_number', label:'Bank account number' },
];

function BusinessTab({ readOnly = false }) {
  const [form, setForm] = useState(DEFAULT_PROFILE);
  const [orig, setOrig] = useState(DEFAULT_PROFILE);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [missingTable, setMissingTable] = useState(false);

  useEffect(() => {
    loadBusinessProfile().then(({ profile, error }) => {
      setForm(profile); setOrig(profile);
      if (error) setMissingTable(true);
      setLoading(false);
    });
  }, []);

  const dirty = BIZ_FIELDS.some(x => (form[x.key] || '') !== (orig[x.key] || ''));

  const save = async () => {
    for (const x of BIZ_FIELDS) if (x.required && !String(form[x.key] || '').trim()) return setErr(`${x.label} is required.`);
    setErr(''); setSaving(true);
    const row = { id:1, updated_at:new Date().toISOString() };
    for (const x of BIZ_FIELDS) row[x.key] = String(form[x.key] || '').trim() || null;
    const r = await sb.from('business_profile').upsert(row);
    setSaving(false);
    if (r.error) return setErr(r.error.message);
    setOrig({ ...form }); setMissingTable(false);
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  };

  if (loading) return <p className="muted" style={{ fontSize:13 }}>Loading…</p>;

  const biz = form;
  return (
    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))', gap:14, alignItems:'start' }}>
      <div className="card">
        <h2>Business details</h2>
        <p style={{ fontSize:12,color:'var(--muted)',marginBottom:6 }}>These appear on invoices, quotations and payslips.</p>
        {missingTable && !readOnly && (
          <p style={{ fontSize:12,color:'#b9770e',marginBottom:8 }}>
            The business details table has not been set up yet, so saving will fail. Run <code>docs/business-profile.sql</code> in Supabase first (it also adds the signatory position column).
          </p>
        )}
        {BIZ_FIELDS.map(x => (
          <div key={x.key}>
            <label htmlFor={'biz-' + x.key}>{x.label}{x.required ? ' *' : ''}</label>
            {x.multiline
              ? <textarea id={'biz-' + x.key} rows={3} disabled={readOnly} value={form[x.key] || ''} onChange={e => setForm({ ...form, [x.key]: e.target.value })}
                  style={{ width:'100%',padding:'9px 11px',border:'1px solid var(--line)',borderRadius:10,background:'var(--bg)',color:'var(--ink)',font:'inherit',resize:'vertical' }}/>
              : <input id={'biz-' + x.key} type={x.type || 'text'} disabled={readOnly} value={form[x.key] || ''} onChange={e => setForm({ ...form, [x.key]: e.target.value })}/>}
            {x.hint && <div style={{ fontSize:11,color:'var(--muted)',marginTop:3 }}>{x.hint}</div>}
          </div>
        ))}
        {err && <p className="err" style={{ marginTop:10 }}>{err}</p>}
        <div className="wr" style={{ display:'flex',alignItems:'center',justifyContent:'flex-end',gap:8,marginTop:14 }}>
          {dirty && <span style={{ fontSize:12,color:'var(--muted)',marginRight:'auto' }}>Unsaved changes</span>}
          {dirty && <Btn alt disabled={saving} onClick={() => { setForm(orig); setErr(''); }}>Discard</Btn>}
          <Btn disabled={!dirty || saving} onClick={save} style={{ opacity:dirty?1:.5,background:saved?'#27ae60':undefined,color:saved?'#fff':undefined }}>
            {saving ? 'Saving…' : saved ? 'Saved!' : 'Save changes'}
          </Btn>
        </div>
      </div>
      <div className="card">
        <h2>Preview</h2>
        <p style={{ fontSize:12,color:'var(--muted)',marginBottom:12 }}>How your details will read on documents.</p>
        <div style={{ background:'#fff',color:'#1a1410',border:'1px solid var(--line)',borderRadius:10,padding:14,fontSize:12,lineHeight:1.6 }}>
          <div style={{ fontWeight:700,fontSize:14 }}>{biz.business_name}</div>
          <div style={{ color:'#7b6558',marginTop:4 }}>
            {[biz.phone, biz.email, ...String(biz.address || '').split('\n')].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
          </div>
          <div style={{ borderTop:'1px solid #e8e1da',marginTop:10,paddingTop:8 }}>
            <div>Account Name: {biz.account_name}</div>
            <div>Account Number: {biz.account_number}</div>
          </div>
          <div style={{ borderTop:'1px solid #e8e1da',marginTop:8,paddingTop:8,color:'#9a8880' }}>Authorised by<br/><strong style={{ color:'#1a1410' }}>{biz.signatory}</strong>{biz.signatory_position && <><br/>{biz.signatory_position}</>}</div>
        </div>
      </div>
    </div>
  );
}

/* ── Tab 3: Appearance ── */
function AppearanceTab({ userId }) {
  const [theme, setTheme] = useState('light');
  const [accent, setAccent] = useState('#C19A6B');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const persisted = useRef({ theme:'light', accent:'#C19A6B' }); // what is stored in the database

  useEffect(() => {
    if (!userId) return;
    sb.from('user_preferences').select('theme,accent').eq('id',userId).maybeSingle().then(({ data }) => {
      if (data) {
        persisted.current = { theme:data.theme||'light', accent:data.accent||'#C19A6B' };
        setTheme(persisted.current.theme); setAccent(persisted.current.accent);
      }
      setLoading(false);
    });
  }, [userId]);

  // Leaving the tab without saving: undo the live preview so the app matches what is stored.
  useEffect(() => () => {
    const { theme: t, accent: a } = persisted.current;
    if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
    document.documentElement.style.setProperty('--accent', a);
    document.documentElement.style.setProperty('--on', onColor(a));
  }, []);

  const apply = (newTheme, newAccent) => {
    const t = newTheme || theme;
    const a = newAccent || accent;
    if (t === 'system') { document.documentElement.removeAttribute('data-theme'); } else { document.documentElement.setAttribute('data-theme', t); }
    document.documentElement.style.setProperty('--accent', a);
    document.documentElement.style.setProperty('--on', onColor(a));
  };

  const save = async () => {
    apply(theme, accent);
    const r = await sb.from('user_preferences').upsert({ id:userId, theme, accent, updated_at:new Date().toISOString() });
    if (r.error) return alert('Could not save: ' + r.error.message);
    persisted.current = { theme, accent };
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  };

  const pickTheme = (t) => { setTheme(t); apply(t, accent); };
  const pickAccent = (a) => { setAccent(a); apply(theme, a); };

  if (loading) return <p className="muted" style={{ fontSize:13 }}>Loading…</p>;

  return (
    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))', gap:14 }}>
      <div className="card">
        <h2>Theme</h2>
        <p style={{ fontSize:12,color:'var(--muted)',marginBottom:14 }}>Choose how the app looks. Synced across all your devices.</p>
        <div style={{ display:'flex',flexDirection:'column',gap:8 }}>
          {[['light','☀️  Light'],['dark','🌙  Dark'],['system','⚙️  System default']].map(([val,label]) => (
            <button key={val} onClick={()=>pickTheme(val)} style={{ display:'flex',alignItems:'center',gap:12,padding:'12px 14px',borderRadius:10,border:'2px solid',cursor:'pointer',font:'inherit',textAlign:'left',background:'var(--bg)',fontSize:13,fontWeight:500,borderColor:theme===val?'var(--accent)':'var(--line)',color:theme===val?'var(--accent)':'var(--ink)' }}>
              {label}
              {theme===val && <span style={{ marginLeft:'auto',fontSize:16 }}>✓</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Accent colour</h2>
        <p style={{ fontSize:12,color:'var(--muted)',marginBottom:14 }}>The highlight colour used throughout the app.</p>
        <div style={{ display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:16 }}>
          {ACCENTS.map(c => (
            <button key={c.value} onClick={()=>pickAccent(c.value)} style={{ padding:'14px 8px',borderRadius:10,border:'2px solid',cursor:'pointer',background:c.value,color:'#fff',font:'inherit',fontSize:12,fontWeight:600,borderColor:accent===c.value?'var(--ink)':'transparent',boxShadow:accent===c.value?'0 0 0 3px rgba(0,0,0,0.15)':'none' }}>
              {c.name}
              {accent===c.value && <div style={{ fontSize:16,marginTop:4 }}>✓</div>}
            </button>
          ))}
        </div>
        <div style={{ display:'flex',alignItems:'center',gap:10,marginBottom:4 }}>
          <label style={{ fontSize:12,color:'var(--muted)',fontWeight:500 }}>Custom colour</label>
          <input type="color" value={accent} onChange={e=>pickAccent(e.target.value)} style={{ width:36,height:36,border:'none',borderRadius:8,cursor:'pointer',padding:2,background:'none' }}/>
          <span style={{ fontSize:12,color:'var(--muted)' }}>{accent}</span>
        </div>
      </div>

      <div style={{ gridColumn:'1/-1',display:'flex',justifyContent:'flex-end',alignItems:'center',gap:12 }}>
        {(theme !== persisted.current.theme || accent !== persisted.current.accent) && <span style={{ fontSize:12,color:'var(--muted)' }}>Preview only - click Save to keep it.</span>}
        <Btn onClick={save} style={{ minWidth:120,background:saved?'#27ae60':undefined,color:saved?'#fff':undefined }}>{saved?'Saved!':'Save changes'}</Btn>
      </div>
    </div>
  );
}

/* ── Main settings page ── */
export default function Settings() {
  const [tab, setTab] = useState('appearance');
  const [userId, setUserId] = useState(null);
  const [role, setRole] = useState(null);

  useEffect(() => {
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      setUserId(data.user.id);
      const r = await sb.from('profiles').select('role').eq('id', data.user.id).single();
      setRole(r.data?.role || 'staff');
    });
  }, []);

  const tabs = [
    { key:'payroll', label:'Payroll & Bonus', roles: ['owner', 'viewer'] },
    { key:'business', label:'Business', roles: ['owner', 'viewer'] },
    { key:'users', label:'Users & Permissions', roles: ['owner'] },
    { key:'appearance', label:'Appearance' },
  ].filter(t => !t.roles || t.roles.includes(role));

  // Owners land on the first tab; everyone else only has Appearance.
  useEffect(() => { if (role === 'owner' || role === 'viewer') setTab('payroll'); }, [role]);

  if (role === null) return <><h1>Settings</h1><p className="muted" style={{ fontSize:13 }}>Loading…</p></>;

  return (
    <>
      <h1>Settings</h1>
      <div style={{ display:'flex',gap:4,marginBottom:20,flexWrap:'wrap' }}>
        {tabs.map(t => (
          <button key={t.key} onClick={()=>setTab(t.key)} style={{ margin:0,padding:'8px 16px',borderRadius:10,cursor:'pointer',font:'inherit',fontSize:13,fontWeight:600,background:tab===t.key?'var(--accent)':'var(--bg)',color:tab===t.key?'var(--on)':'var(--muted)',border:'1px solid',borderColor:tab===t.key?'var(--accent)':'var(--line)' }}>
            {t.label}
          </button>
        ))}
      </div>
      {tab==='payroll' && (role==='owner' || role==='viewer') && <BonusTab readOnly={role==='viewer'}/>}
      {tab==='business' && (role==='owner' || role==='viewer') && <BusinessTab readOnly={role==='viewer'}/>}
      {tab==='users' && role==='owner' && <UsersTab currentUserId={userId}/>}
      {tab==='appearance' && <AppearanceTab userId={userId}/>}
    </>
  );
}
