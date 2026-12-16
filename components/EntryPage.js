//Entry Page

'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../lib/supabase';
import { f, dmy, today } from '../lib/util';
import { useRole } from '../lib/role';
import { useT } from '../lib/i18n';
import { parseCsv, parseDate, parseAmount } from '../lib/csv';

const compareLatest = (a, b) => {
  const dateCmp = String(b.entry_date || '').localeCompare(String(a.entry_date || ''));
  if (dateCmp !== 0) return dateCmp;
  return String(b.created_at || '').localeCompare(String(a.created_at || ''));
};

const fmtShortDate = (v) => {
  const full = dmy(v);
  if (!full) return '';
  const parts = String(full).split('/');
  if (parts.length === 3 && parts[2].length === 4) {
    return `${parts[0]}/${parts[1]}/${parts[2].slice(-2)}`;
  }
  return full;
};

const modalInputStyle = {
  width: '100%',
  maxWidth: '100%',
  boxSizing: 'border-box',
  padding: '9px 11px',
  border: '1px solid #cfc6be',
  borderRadius: 10,
  background: '#faf8f5',
  color: '#1c1917',
  marginBottom: 10,
};

const PencilIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
);

// Text input with a suggestion list: recent values when empty, matches (starts-with first) as you type.
function Typeahead({ value, onChange, onPick, options, style, placeholder, caption, multiline }) {
  const t = useT();
  const taRef = useRef(null);
  // Long text wraps and the box grows to fit it (used for Details).
  useEffect(() => {
    const el = taRef.current;
    if (!multiline || !el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 2 + 'px';
  }, [value, multiline]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const q = String(value || '').trim().toLowerCase();
  const list = useMemo(() => {
    const low = (o) => o.toLowerCase();
    const matches = q
      ? [...options.filter((o) => low(o).startsWith(q)), ...options.filter((o) => !low(o).startsWith(q) && low(o).includes(q))]
      : options;
    return matches.filter((o) => low(o) !== q).slice(0, 6);
  }, [options, q]);
  const show = open && list.length > 0;
  const pick = (o) => { onChange(o); onPick && onPick(o); setOpen(false); setHi(-1); };
  const onKey = (e) => {
    if (!show) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => (h + 1) % list.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => (h <= 0 ? list.length - 1 : h - 1)); }
    else if (e.key === 'Enter' && hi >= 0) { e.preventDefault(); pick(list[hi]); }
    else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
  };
  // A multi-line box must not insert line breaks: Enter saves the form like it does for a single-line input.
  const onKeyDown = (e) => {
    if (multiline && e.key === 'Enter' && !(show && hi >= 0)) { e.preventDefault(); e.currentTarget.form && e.currentTarget.form.requestSubmit(); return; }
    onKey(e);
  };
  const Field = multiline ? 'textarea' : 'input';
  return (
    <div style={{ position:'relative' }}>
      <Field
        ref={taRef}
        {...(multiline ? { rows: 1 } : {})}
        value={value}
        placeholder={placeholder}
        autoComplete="off" autoCorrect="off" autoCapitalize="sentences" spellCheck={false}
        onChange={(e) => { onChange(multiline ? e.target.value.replace(/[\r\n]+/g, ' ') : e.target.value); setOpen(true); setHi(-1); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        style={multiline ? { ...style, display: 'block', resize: 'none', overflow: 'hidden', fontFamily: 'inherit', fontSize: 16, lineHeight: 1.4 } : style}
      />
      {show && (
        <div role="listbox" style={{ position:'absolute',left:0,right:0,top:'calc(100% - 8px)',zIndex:20,background:'var(--panel)',border:'1px solid var(--line)',borderRadius:10,boxShadow:'0 8px 24px rgba(0,0,0,.18)',overflow:'hidden' }}>
          <div style={{ padding:'6px 12px 2px',fontSize:10,fontWeight:700,letterSpacing:'.06em',textTransform:'uppercase',color:'var(--muted)' }}>{q ? t('Matches') : t(caption)}</div>
          {list.map((o, i) => (
            <div key={o} role="option" aria-selected={i === hi}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}
              onMouseEnter={() => setHi(i)}
              style={{ padding:'9px 12px',fontSize:14,cursor:'pointer',background:i === hi ? 'var(--bg)' : 'transparent',color:'var(--ink)',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis' }}>
              {q && o.toLowerCase().startsWith(q)
                ? <><strong>{o.slice(0, q.length)}</strong>{o.slice(q.length)}</>
                : o}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const Modal = ({ title, onClose, children, wide }) => (
  <div style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.45)',zIndex:50,display:'flex',alignItems:'flex-end',justifyContent:'center' }} onClick={(e)=>e.target===e.currentTarget&&onClose()}>
    <div style={{ background:'#f0ece8',borderRadius:'16px 16px 0 0',padding:20,width:'100%',maxWidth:wide?720:440,paddingBottom:'calc(20px + env(safe-area-inset-bottom))',maxHeight:'90vh',overflowY:'auto' }}>
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14 }}>
        <span style={{ fontSize:16,fontWeight:600 }}>{title}</span>
        <button type="button" onClick={onClose} style={{ margin:0,padding:6,background:'none',border:'none',color:'var(--muted)',cursor:'pointer',fontSize:20,lineHeight:1 }}>✕</button>
      </div>{children}
    </div>
  </div>
);

export default function EntryPage({
  table,
  title,
  noun,
  cats: base,
  open,
  onClose,
  renderActions,
  showBankBalance: showBankBalanceProp = false,
  hideCategory = false,
  hideAccount = false,
}) {
  const t = useT();
  const role = useRole();
  const isStaff = role === 'staff';
  // Staff only ever see the cash account(s): entries, form and balance. Both pages show the cash balance to them.
  const showBankBalance = showBankBalanceProp || isStaff;
  const isCash = (a) => (a.type || '').toLowerCase() === 'cash';
  // Default account for new entries: cash for staff, bank for everyone else (owners).
  const defaultAcct = (list) => (list.find((a) => (a.type || '').toLowerCase() === (isStaff ? 'cash' : 'bank'))?.id) ?? list[0]?.id ?? '';
  const [rows, setRows] = useState([]);
  const [accts, setAccts] = useState([]);
  const [salesRows, setSalesRows] = useState([]);
  const [expRows, setExpRows] = useState([]);
  const [transferRows, setTransferRows] = useState([]);
  const [m, setM] = useState(today().slice(0, 7));
  const [err, setErr] = useState('');
  const [localOpen, setLocalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [acctFilter, setAcctFilter] = useState(isStaff ? 'cash' : 'all');
  const [isMobile, setIsMobile] = useState(false);
  const [form, setForm] = useState({ entry_date: today(), details: '', category: '', amount: '', account_id: '' });

  const isOpen = editingId !== null || (open !== undefined ? open : localOpen);

  const resetForm = (defaultAcctId) => {
    setForm({
      entry_date: today(),
      details: '',
      category: '',
      amount: '',
      account_id: defaultAcctId ?? defaultAcct(accts),
    });
  };

  const close = () => {
    setErr('');
    if (editingId !== null) {
      setEditingId(null);
      resetForm();
      return;
    }
    onClose ? onClose() : setLocalOpen(false);
  };

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const load = async () => {
    const queries = [
      sb.from('accounts').select('*').order('created_at'),
      sb.from(table).select('*').order('entry_date', { ascending: false }).order('created_at', { ascending: false }),
    ];
    if (showBankBalance) {
      queries.push(sb.from('sales').select('amount,account_id'));
      queries.push(sb.from('expenses').select('amount,account_id'));
      queries.push(sb.from('transfers').select('amount,from_account,to_account'));
    }

    const [a, r, s, ex, tr] = await Promise.all(queries);
    if (a.error || r.error) return setErr((a.error || r.error).message);

    setAccts(isStaff ? (a.data || []).filter(isCash) : (a.data || []));
    setRows([...(r.data || [])].sort(compareLatest));
    if (showBankBalance) {
      if (s && !s.error) setSalesRows(s.data || []);
      if (ex && !ex.error) setExpRows(ex.data || []);
      if (tr && !tr.error) setTransferRows(tr.data || []);
    }
    setForm((p) => ({ ...p, account_id: p.account_id || defaultAcct(a.data || []) }));
  };

  useEffect(() => { load(); }, [table, showBankBalance]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const an = (id) => (accts.find((x) => x.id === id) || {}).name || '';

  const startEdit = (row) => {
    setErr('');
    setEditingId(row.id);
    setForm({
      entry_date: row.entry_date || today(),
      details: row.details || '',
      category: row.category || '',
      amount: String(row.amount ?? ''),
      account_id: row.account_id || (accts[0]?.id || ''),
    });
  };

  const saveEntry = async (e) => {
    if (e) e.preventDefault();
    if (saving) return;
    const a = parseFloat(form.amount);
    if (!form.details.trim() || !(a > 0) || !form.account_id) {
      return setErr(t('Enter details, an amount above 0 and an account.'));
    }
    setSaving(true);
    const payload = {
      entry_date: form.entry_date,
      details: form.details.trim(),
      category: form.category.trim() || null,
      amount: a,
      account_id: form.account_id,
    };

    const r = editingId !== null
      ? await sb.from(table).update(payload).eq('id', editingId)
      : await sb.from(table).insert(payload);

    setSaving(false);
    if (r.error) return setErr(r.error.message);

    setErr('');
    if (editingId !== null) {
      setEditingId(null);
      resetForm();
    } else {
      setForm((p) => ({ ...p, details: '', amount: '' }));
      close();
    }
    load();
  };

  const del = async (id) => {
    if (confirm(t('Delete this ' + noun + '?'))) {
      await sb.from(table).delete().eq('id', id);
      if (editingId === id) {
        setEditingId(null);
        resetForm();
      }
      load();
    }
  };

  const cats = useMemo(() => [...new Set([...base, ...rows.map((x) => x.category).filter(Boolean)])], [rows, base]);
  // Suggestions, newest first (rows are already sorted latest-first).
  const catOptions = useMemo(() => [...new Set([...rows.map((x) => x.category).filter(Boolean), ...base])], [rows, base]);
  const detailOptions = useMemo(() => [...new Set(rows.map((x) => (x.details || '').trim()).filter(Boolean))], [rows]);
  const detailMeta = useMemo(() => {
    const m = {};
    rows.forEach((x) => { const k = (x.details || '').trim(); if (k && !m[k]) m[k] = { category: x.category || '', account_id: x.account_id }; });
    return m;
  }, [rows]);

  const filteredAcctIds = useMemo(() => {
    if (acctFilter === 'all') return null;
    return new Set(accts.filter(a => (a.type || '').toLowerCase() === acctFilter).map(a => a.id));
  }, [accts, acctFilter]);

  const bankBalance = useMemo(() => {
    if (!showBankBalance) return 0;

    const balByAcct = {};
    accts.forEach((acct) => {
      balByAcct[acct.id] = Number(acct.opening_balance) || 0;
    });
    salesRows.forEach((s) => {
      if (s.account_id) balByAcct[s.account_id] = (balByAcct[s.account_id] || 0) + (Number(s.amount) || 0);
    });
    expRows.forEach((x) => {
      if (x.account_id) balByAcct[x.account_id] = (balByAcct[x.account_id] || 0) - (Number(x.amount) || 0);
    });
    transferRows.forEach((t) => {
      const amt = Number(t.amount) || 0;
      if (t.from_account) balByAcct[t.from_account] = (balByAcct[t.from_account] || 0) - amt;
      if (t.to_account) balByAcct[t.to_account] = (balByAcct[t.to_account] || 0) + amt;
    });

    const targetAccts = filteredAcctIds
      ? accts.filter((acct) => filteredAcctIds.has(acct.id))
      : accts;

    return targetAccts.reduce((sum, acct) => sum + (balByAcct[acct.id] || 0), 0);
  }, [showBankBalance, filteredAcctIds, accts, salesRows, expRows, transferRows]);

  const balanceLabel = acctFilter === 'cash'
    ? t('Cash balance')
    : acctFilter === 'bank'
    ? t('Bank balance')
    : t('Balance');

  const { list, total, top } = useMemo(() => {
    let list = rows
      .filter((x) => !m || x.entry_date.slice(0, 7) === m)
      .map((x) => ({ ...x, a: +x.amount }))
      .sort(compareLatest);
    if (filteredAcctIds) list = list.filter(x => filteredAcctIds.has(x.account_id));
    const by = {}; let total = 0;
    list.forEach((x) => { total += x.a; const c = x.category || 'Uncategorised'; by[c] = (by[c] || 0) + x.a; });
    const best = Object.entries(by).sort((p, q) => q[1] - p[1])[0];
    return { list, total, top: best ? best[0] : '-' };
  }, [rows, m, filteredAcctIds]);

  const csv = () => {
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const t = [['Date', 'Details', 'Amount', 'Category', 'Account'], ...list.map((x) => [dmy(x.entry_date), x.details, x.a.toFixed(2), x.category || '', an(x.account_id)])].map((r) => r.map(q).join(',')).join('\n');
    const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' }));
    l.download = 'huvan-' + table + '.csv'; l.click();
  };

  // ── Import CSV ──
  const fileRef = useRef(null);
  const [imp, setImp] = useState(null); // { rows, acct, busy, err }

  const buildImportRows = (matrix, defaultAcct) => {
    if (!matrix.length) return [];
    const head = matrix[0].map((h) => h.trim().toLowerCase());
    const hasHeader = head.includes('date') && (head.includes('amount') || head.includes('details'));
    const idx = (names, fallback) => { const i = head.findIndex((h) => names.includes(h)); return hasHeader ? i : fallback; };
    const col = { date: idx(['date'], 0), details: idx(['details', 'description', 'detail'], 1), amount: idx(['amount'], 2), category: idx(['category'], 3), account: idx(['account'], 4) };
    const existing = new Set(rows.map((x) => `${x.entry_date}|${String(x.details || '').trim().toLowerCase()}|${(+x.amount).toFixed(2)}`));
    return matrix.slice(hasHeader ? 1 : 0).map((r, i) => {
      const get = (k) => (col[k] >= 0 && r[col[k]] != null ? String(r[col[k]]).trim() : '');
      const date = parseDate(get('date'));
      const amount = parseAmount(get('amount'));
      const details = get('details');
      const acctName = get('account');
      const match = acctName ? accts.find((a) => a.name.trim().toLowerCase() === acctName.toLowerCase()) : null;
      const errors = [];
      if (!date) errors.push('Invalid date');
      if (!details) errors.push('Missing details');
      if (!(amount > 0)) errors.push('Amount must be above 0'); // translated when shown
      const note = acctName && !match ? `Account "${acctName}" not found - uses selected account` : '';
      const dup = !errors.length && existing.has(`${date}|${details.toLowerCase()}|${amount.toFixed(2)}`);
      return { line: i + 1 + (hasHeader ? 1 : 0), date, details, amount, category: get('category'), accountId: match ? match.id : '', note, errors, dup, include: !errors.length && !dup };
    });
  };

  const onPickFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    const matrix = parseCsv(await file.text());
    const built = buildImportRows(matrix, defaultAcct(accts));
    if (!built.length) return setErr(t('That file has no rows to import.'));
    setImp({ rows: built, acct: defaultAcct(accts), busy: false, err: '' });
  };

  const doImport = async () => {
    const chosen = imp.rows.filter((r) => r.include && !r.errors.length);
    if (!chosen.length) return;
    if (!imp.acct) return setImp((p) => ({ ...p, err: t('Choose an account.') }));
    setImp((p) => ({ ...p, busy: true, err: '' }));
    const payload = chosen.map((r) => ({ entry_date: r.date, details: r.details, category: r.category || null, amount: r.amount, account_id: r.accountId || imp.acct }));
    for (let i = 0; i < payload.length; i += 100) {
      const res = await sb.from(table).insert(payload.slice(i, i + 100));
      if (res.error) return setImp((p) => ({ ...p, busy: false, err: t('Imported {n} of {total} before an error: {msg}', { n: i, total: payload.length, msg: res.error.message }) }));
    }
    setImp(null);
    setErr('');
    setNotice(t(payload.length === 1 ? 'Imported {n} entry.' : 'Imported {n} entries.', { n: payload.length }));
    setTimeout(() => setNotice(''), 4000);
    load();
  };

  const filterBtnStyle = (val) => ({
    margin:0, padding:'6px 14px', borderRadius:20, border:'1px solid',
    cursor:'pointer', font:'inherit', fontSize:12, fontWeight:600,
    background: acctFilter === val ? 'var(--accent)' : 'transparent',
    color: acctFilter === val ? 'var(--on)' : 'var(--muted)',
    borderColor: acctFilter === val ? 'var(--accent)' : 'var(--line)',
  });

  const isExpenses = table === 'expenses';
  const badgeStyle = isExpenses
    ? { background: 'rgba(192, 57, 43, 0.12)', color: '#c0392b' }
    : { background: 'rgba(39, 174, 96, 0.14)', color: '#27ae60' };

  const visibleCols = isMobile
    ? 4
    : 4 + (hideCategory ? 0 : 1) + (hideAccount ? 0 : 1);

  return (<>
    <style>{`
      .entry-reg-wrap {
        width: 100%;
        overflow-x: auto;
      }

      .entry-reg-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 13px;
      }

      .entry-reg-table th {
        text-align: left;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .04em;
        color: var(--muted);
        padding: 8px 10px;
        border-bottom: 1px solid var(--line);
        white-space: nowrap;
      }

      .entry-reg-table td {
        padding: 10px 10px;
        border-bottom: 1px solid var(--line);
        vertical-align: middle;
      }

      .entry-reg-details {
        font-weight: 500;
        white-space: normal;
        overflow-wrap: anywhere;
        line-height: 1.35;
      }

      .entry-reg-row:hover {
        background: var(--bg);
      }

      .entry-reg-badge {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 12px;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
      }

      .entry-reg-actions {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 2px;
      }

      .entry-reg-act {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        border-radius: 6px;
        color: var(--muted);
        cursor: pointer;
        font-size: 16px;
        line-height: 1;
        text-decoration: none;
      }

      .entry-reg-act:hover {
        color: var(--ink);
        background: var(--panel);
      }

      @media (max-width: 640px) {
        .entry-reg-wrap {
          overflow-x: visible;
        }

        .entry-reg-table {
          table-layout: fixed;
          min-width: 0 !important;
        }

        .entry-reg-table th,
        .entry-reg-table td {
          padding: 8px 5px;
          font-size: 12px;
        }

        .entry-reg-table th:first-child,
        .entry-reg-table td:first-child {
          padding-left: 0;
        }

        .entry-reg-table th:last-child,
        .entry-reg-table td:last-child {
          padding-right: 0;
        }

        .entry-reg-details {
          white-space: normal;
          overflow-wrap: break-word;
          line-height: 1.35;
        }

        .entry-col-desktop {
          display: none;
        }
      }
    `}</style>

    <h1>{t(title)}</h1>
    <div className="card" style={{ marginBottom:16 }}>
      <h2>{t(title + ' overview')}</h2>
      <label>{t('Month (clear to show all)')}</label>
      <input type="month" value={m} onChange={(e) => setM(e.target.value)} style={{ ...modalInputStyle, marginBottom:12 }} />
      <div className="sum">
        <div>{t('Total')}<b>{f(total)}</b></div>
        <div>{t('Entries')}<b>{list.length}</b></div>
        {showBankBalance
          ? <div>{balanceLabel}<b>{f(bankBalance)}</b></div>
          : <div>{t('Biggest category')}<b>{top}</b></div>}
      </div>
      {!isStaff && <div style={{ display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginBottom:12 }}>
        <span style={{ fontSize:12,fontWeight:500,color:'var(--muted)' }}>{t('Account:')}</span>
        <button type="button" style={filterBtnStyle('all')} onClick={()=>setAcctFilter('all')}>{t('All')}</button>
        <button type="button" style={filterBtnStyle('bank')} onClick={()=>setAcctFilter('bank')}>{t('Bank')}</button>
        <button type="button" style={filterBtnStyle('cash')} onClick={()=>setAcctFilter('cash')}>{t('Cash')}</button>
      </div>}
      <div style={{ display:'flex',gap:10,flexWrap:'wrap' }}>
        {renderActions && <span className="wr" style={{ display:'contents' }}>{renderActions({ openModal: () => { setErr(''); setEditingId(null); resetForm(); setLocalOpen(true); } })}</span>}
        {!isStaff && <button type="button" className="alt" onClick={csv}>{t('Export CSV')}</button>}
        {!isStaff && <span className="wr" style={{ display:'contents' }}>
          <button type="button" className="alt" onClick={() => fileRef.current && fileRef.current.click()}>{t('Import CSV')}</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" onChange={onPickFile} style={{ display:'none' }} />
        </span>}
      </div>
      {!isOpen && err && <p className="err">{err}</p>}
      {notice && <p style={{ fontSize:12,color:'#27ae60',marginTop:8 }}>{notice}</p>}
    </div>
    <div className="card">
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:10,flexWrap:'wrap' }}>
        <h2 style={{ margin:0 }}>{t(title + ' list')}</h2>
        <span style={{ fontSize:11,color:'var(--muted)' }}>{list.length} {t(list.length === 1 ? 'entry' : 'entries')}</span>
      </div>
      <div className="xt entry-reg-wrap">
        <table className="entry-reg-table">
          <thead>
            <tr>
              <th style={{ width: 64 }}>{t('Date')}</th>
              <th>{t('Details')}</th>
              {!hideCategory && <th className="entry-col-desktop" style={{ width: 110 }}>{t('Category')}</th>}
              {!hideAccount && <th className="entry-col-desktop" style={{ width: 105 }}>{t('Account')}</th>}
              <th style={{ width: 84, textAlign: 'right' }}>{t('Amount')}</th>
              <th style={{ width: 56 }}></th>
            </tr>
          </thead>
          <tbody>
            {list.length ? list.map((x) => {
              const acctName = an(x.account_id);
              return (
                <tr key={x.id} className="entry-reg-row">
                  <td style={{ whiteSpace: 'nowrap', color: 'var(--muted)', fontWeight: 500 }}>{fmtShortDate(x.entry_date)}</td>
                  <td className="entry-reg-details">{x.details}</td>
                  {!hideCategory && (
                    <td className="entry-col-desktop" style={{ whiteSpace: 'nowrap' }}>
                      {x.category && (
                        <span className="entry-reg-badge" style={badgeStyle}>{x.category}</span>
                      )}
                    </td>
                  )}
                  {!hideAccount && (
                    <td className="entry-col-desktop" style={{ whiteSpace: 'nowrap', color: 'var(--muted)', fontSize: 12 }}>{acctName}</td>
                  )}
                  <td className="n" style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{f(x.a)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <span className="entry-reg-actions wr">
                      <a className="entry-reg-act" title={t('Edit ' + noun)} onClick={() => startEdit(x)}>
                        <PencilIcon />
                      </a>
                      <a className="entry-reg-act" title={t('Delete ' + noun)} onClick={() => del(x.id)}>×</a>
                    </span>
                  </td>
                </tr>
              );
            }) : <tr><td colSpan={visibleCols} style={{ textAlign: 'center', color: 'var(--muted)', padding: '20px 10px' }}>{t('No entries')}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
    {imp && (() => {
      const total = imp.rows.length;
      const bad = imp.rows.filter((r) => r.errors.length).length;
      const dups = imp.rows.filter((r) => r.dup).length;
      const picked = imp.rows.filter((r) => r.include && !r.errors.length);
      const sum = picked.reduce((t, r) => t + r.amount, 0);
      const toggle = (i) => setImp((p) => ({ ...p, rows: p.rows.map((r, j) => (j === i ? { ...r, include: !r.include } : r)) }));
      return (
        <Modal wide title={t('Import ' + noun + 's from CSV')} onClose={() => !imp.busy && setImp(null)}>
          <p style={{ fontSize:12,color:'var(--muted)',marginBottom:10 }}>
            {[t('{n} rows found', { n: total }), t('{n} ready', { n: picked.length }), dups ? t(dups > 1 ? '{n} possible duplicates (unticked)' : '{n} possible duplicate (unticked)', { n: dups }) : '', bad ? t('{n} with errors (skipped)', { n: bad }) : ''].filter(Boolean).join(' · ')}
          </p>
          <label style={{ display:'block',fontSize:11,fontWeight:600,color:'var(--muted)',marginBottom:4 }}>{t("Account for rows that don't name one")}</label>
          <select value={imp.acct} onChange={(e) => setImp((p) => ({ ...p, acct: e.target.value }))} style={modalInputStyle}>
            {accts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <div style={{ maxHeight:'38vh',overflow:'auto',border:'1px solid var(--line)',borderRadius:10,background:'var(--panel)' }}>
            <table style={{ width:'100%',fontSize:12,borderCollapse:'collapse' }}>
              <thead><tr>
                <th style={{ width:28 }}></th><th style={{ textAlign:'left',padding:'6px 4px' }}>{t('Date')}</th><th style={{ textAlign:'left' }}>{t('Details')}</th><th style={{ textAlign:'right' }}>{t('Amount')}</th><th style={{ textAlign:'left',paddingLeft:8 }}>{t('Status')}</th>
              </tr></thead>
              <tbody>
                {imp.rows.map((r, i) => (
                  <tr key={i} style={{ opacity:r.errors.length ? .6 : 1 }}>
                    <td style={{ padding:'6px 4px 6px 8px' }}><input type="checkbox" checked={r.include && !r.errors.length} disabled={!!r.errors.length} onChange={() => toggle(i)} style={{ width:16,height:16,padding:0,margin:0,appearance:'checkbox',WebkitAppearance:'checkbox',accentColor:'var(--accent)' }} /></td>
                    <td style={{ whiteSpace:'nowrap',padding:'6px 4px' }}>{r.date ? fmtShortDate(r.date) : '—'}</td>
                    <td style={{ maxWidth:220,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }} title={r.details}>{r.details || '—'}</td>
                    <td style={{ textAlign:'right',whiteSpace:'nowrap',fontWeight:600 }}>{r.amount > 0 ? f(r.amount) : '—'}</td>
                    <td style={{ paddingLeft:8,whiteSpace:'nowrap',fontSize:11,color:r.errors.length ? '#c0392b' : r.dup || r.note ? '#b9770e' : '#27ae60' }}>
                      {r.errors.length ? r.errors.map((x) => t(x)).join(', ') : t(r.dup ? 'Possible duplicate' : r.note ? 'Check account' : 'Ready')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {imp.rows.some((r) => r.note) && <p style={{ fontSize:11,color:'#b9770e',marginTop:6 }}>{t('Some rows name an account that does not exist here, so they will use the account selected above.')}</p>}
          {imp.err && <p className="err">{imp.err}</p>}
          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginTop:14 }}>
            <button type="button" className="alt" style={{ margin:0 }} disabled={imp.busy} onClick={() => setImp(null)}>{t('Cancel')}</button>
            <button type="button" style={{ margin:0 }} disabled={imp.busy || !picked.length} onClick={doImport}>
              {imp.busy ? t('Importing…') : t('Import {n} ({sum})', { n: picked.length, sum: f(sum) })}
            </button>
          </div>
        </Modal>
      );
    })()}
    {isOpen && <Modal title={t((editingId !== null ? 'Edit ' : 'Add ') + noun)} onClose={close}><form onSubmit={saveEntry}>
      <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:10 }}>
        <div>
          <label style={{ display:'block',fontSize:11,fontWeight:600,color:'var(--muted)',marginBottom:4 }}>{t('Date')}</label>
          <input type="date" value={form.entry_date} onChange={set('entry_date')} style={modalInputStyle} />
        </div>
        <div>
          <label style={{ display:'block',fontSize:11,fontWeight:600,color:'var(--muted)',marginBottom:4 }}>{t('Account')}</label>
          <select value={form.account_id} onChange={set('account_id')} style={modalInputStyle}>{accts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        </div>
      </div>
      <label style={{ display:'block',fontSize:11,fontWeight:600,color:'var(--muted)',marginBottom:4 }}>{t('Details')}</label>
      <Typeahead
        value={form.details}
        onChange={(v) => setForm((p) => ({ ...p, details: v }))}
        onPick={(o) => setForm((p) => ({ ...p, details: o, category: p.category || detailMeta[o]?.category || '' }))}
        options={detailOptions} caption="Recent entries" style={modalInputStyle} multiline />
      <label style={{ display:'block',fontSize:11,fontWeight:600,color:'var(--muted)',marginBottom:4 }}>{t('Category')}</label>
      <Typeahead
        value={form.category}
        onChange={(v) => setForm((p) => ({ ...p, category: v }))}
        options={catOptions} caption="Recent categories" style={modalInputStyle} />
      <label style={{ display:'block',fontSize:11,fontWeight:600,color:'var(--muted)',marginBottom:4 }}>{t('Amount')}</label>
      <input type="number" step="0.01" min="0" value={form.amount} onChange={set('amount')} style={modalInputStyle} />
      <button type="submit" disabled={saving}>{t(saving ? 'Saving…' : editingId !== null ? 'Save' : 'Add')}</button><p className="err">{err}</p>
    </form></Modal>}
  </>);
}
