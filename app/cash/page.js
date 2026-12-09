'use client';
import { useEffect, useMemo, useState } from 'react';
import { sb } from '../../lib/supabase';
import { f, dmy, today } from '../../lib/util';

const dmy2 = (v) => {
  const s = dmy(v);
  return s && s.length === 10 ? `${s.slice(0, 6)}${s.slice(8)}` : s;
};

/* ── tiny atoms ─────────────────────────────────────────── */
const Inp = ({ style: s, ...p }) => (
  <input
    className="cash-control"
    style={{
      width: '100%',
      padding: '9px 11px',
      border: '1px solid var(--line)',
      borderRadius: 10,
      background: 'var(--bg)',
      color: 'var(--ink)',
      boxSizing: 'border-box',
      ...s,
    }}
    {...p}
  />
);

const Sel = ({ children, style: s, ...p }) => (
  <select
    className="cash-control"
    style={{
      width: '100%',
      padding: '9px 11px',
      border: '1px solid var(--line)',
      borderRadius: 10,
      background: 'var(--bg)',
      color: 'var(--ink)',
      boxSizing: 'border-box',
      ...s,
    }}
    {...p}
  >
    {children}
  </select>
);

const Btn = ({ alt, style: s, ...p }) => (
  <button
    className={alt ? 'cash-btn cash-btn-alt' : 'cash-btn cash-btn-primary'}
    style={{
      margin: 0,
      background: alt ? 'var(--panel)' : 'var(--accent)',
      color: alt ? 'var(--ink)' : 'var(--on)',
      border: alt ? '1px solid var(--line)' : 'none',
      borderRadius: 10,
      padding: '10px 16px',
      font: 'inherit',
      fontWeight: 600,
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      ...s,
    }}
    {...p}
  />
);

const Field = ({ label, children, style: s }) => (
  <div style={{ marginBottom: 10, minWidth: 0, ...s }}>
    <label
      style={{
        display: 'block',
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: '.02em',
        color: 'var(--muted)',
        marginBottom: 4,
      }}
    >
      {label}
    </label>
    {children}
  </div>
);

/* ── slide-up modal ─────────────────────────────────────── */
const Modal = ({ title, onClose, children }) => (
  <div
    style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.45)',
      zIndex: 50,
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'center',
    }}
    onClick={(e) => e.target === e.currentTarget && onClose()}
  >
    <div
      style={{
        background: 'var(--panel)',
        borderRadius: '16px 16px 0 0',
        padding: 20,
        width: '100%',
        maxWidth: 520,
        maxHeight: '88vh',
        overflowY: 'auto',
        paddingBottom: 'calc(20px + env(safe-area-inset-bottom))',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>{title}</span>
        <button
          type="button"
          onClick={onClose}
          style={{
            margin: 0,
            padding: '4px 8px',
            background: 'none',
            border: 'none',
            color: 'var(--muted)',
            cursor: 'pointer',
            fontSize: 20,
            lineHeight: 1,
          }}
        >
          ✕
        </button>
      </div>
      {children}
    </div>
  </div>
);

const Grid2 = ({ children, style: s }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10, ...s }}>
    {children}
  </div>
);

export default function Cash() {
  const [A, setA] = useState([]);
  const [S, setS] = useState([]);
  const [E, setE] = useState([]);
  const [T, setT] = useState([]);
  const [err, setErr] = useState('');
  const [sel, setSel] = useState('');
  const [filterMonth, setFilterMonth] = useState(today().slice(0, 7));
  const [modal, setModal] = useState(null);
  const [editing, setEditing] = useState(null);
  const [tf, setTf] = useState({ entry_date: today(), from_account: '', to_account: '', amount: '', note: '' });
  const [af, setAf] = useState({ name: '', type: 'bank', opening_balance: '' });

  const load = async () => {
    const r = await Promise.all([
      sb.from('accounts').select('*').order('created_at'),
      sb.from('sales').select('*'),
      sb.from('expenses').select('*'),
      sb.from('transfers').select('*'),
    ]);
    const bad = r.find((x) => x.error);
    if (bad) return setErr(bad.error.message);
    const [ac, sa, ex, tr] = r.map((x) => x.data);
    setA(ac || []);
    setS(sa || []);
    setE(ex || []);
    setT(tr || []);
    setSel((p) => p || (ac?.[0]?.id || ''));
    setTf((p) => ({
      ...p,
      from_account: p.from_account || (ac?.[0]?.id || ''),
      to_account: p.to_account || (ac?.[1]?.id || ''),
    }));
  };

  useEffect(() => {
    load();
  }, []);

  const name = (id) => (A.find((x) => x.id === id) || {}).name || '';

  const bal = useMemo(() => {
    const b = {};
    A.forEach((a) => { b[a.id] = +a.opening_balance; });
    S.forEach((x) => { b[x.account_id] = (b[x.account_id] || 0) + +x.amount; });
    E.forEach((x) => { b[x.account_id] = (b[x.account_id] || 0) - +x.amount; });
    T.forEach((x) => { b[x.from_account] = (b[x.from_account] || 0) - +x.amount; b[x.to_account] = (b[x.to_account] || 0) + +x.amount; });
    return b;
  }, [A, S, E, T]);

  const total = Object.values(bal).reduce((t, v) => t + v, 0);

  const stmt = useMemo(() => {
    const a = A.find((x) => x.id === sel);
    if (!a) return [];
    const ev = [];
    S.filter((x) => x.account_id === sel).forEach((x) =>
      ev.push({ d: x.entry_date, c: x.created_at, t: 'Sale', n: x.details, v: +x.amount })
    );
    E.filter((x) => x.account_id === sel).forEach((x) =>
      ev.push({ d: x.entry_date, c: x.created_at, t: 'Expense', n: x.details, v: -x.amount })
    );
    T.forEach((x) => {
      if (x.from_account === sel)
        ev.push({ d: x.entry_date, c: x.created_at, t: 'Transfer out', n: 'To ' + name(x.to_account) + (x.note ? ' · ' + x.note : ''), v: -x.amount });
      if (x.to_account === sel)
        ev.push({ d: x.entry_date, c: x.created_at, t: 'Transfer in', n: 'From ' + name(x.from_account) + (x.note ? ' · ' + x.note : ''), v: +x.amount });
    });
    ev.sort((p, q) => p.d.localeCompare(q.d) || p.c.localeCompare(q.c));

    let opening = +a.opening_balance;
    let visibleEvents = ev;

    if (filterMonth) {
      ev.forEach((x) => {
        if ((x.d || '').slice(0, 7) < filterMonth) {
          opening += x.v;
        }
      });
      visibleEvents = ev.filter((x) => (x.d || '').slice(0, 7) === filterMonth);
    }

    let running = opening;
    return [
      {
        d: '',
        t: filterMonth ? 'Opening balance' : 'Initial opening balance',
        n: '',
        v: null,
        r: opening,
        isSummary: true,
        summaryKind: 'open',
      },
      ...visibleEvents.map((x) => ({ ...x, r: (running += x.v) })),
      {
        d: '',
        t: 'Closing balance',
        n: '',
        v: null,
        r: running,
        isSummary: true,
        summaryKind: 'close',
      },
    ];
  }, [A, S, E, T, sel, filterMonth]);

  const txCount = useMemo(
    () => stmt.filter((x) => !x.isSummary).length,
    [stmt]
  );

  const hist = useMemo(() => {
    return [...T]
      .filter((x) => !filterMonth || (x.entry_date || '').slice(0, 7) === filterMonth)
      .sort((p, q) => q.entry_date.localeCompare(p.entry_date) || q.created_at.localeCompare(p.created_at));
  }, [T, filterMonth]);

  const addT = async () => {
    const a = parseFloat(tf.amount);
    if (!tf.from_account || !tf.to_account || tf.from_account === tf.to_account)
      return setErr('Choose two different accounts.');
    if (!(a > 0)) return setErr('Enter an amount above 0.');
    if ((bal[tf.from_account] || 0) < a &&
      !confirm(name(tf.from_account) + ' will go below zero. Continue?')) return;
    const r = await sb.from('transfers').insert({
      entry_date: tf.entry_date,
      from_account: tf.from_account,
      to_account: tf.to_account,
      amount: a,
      note: tf.note.trim() || null,
    });
    if (r.error) return setErr(r.error.message);
    setErr('');
    setTf((p) => ({ ...p, amount: '', note: '' }));
    setModal(null);
    load();
  };

  const addA = async () => {
    if (!af.name.trim()) return setErr('Enter an account name.');
    const r = await sb.from('accounts').insert({
      name: af.name.trim(),
      type: af.type,
      opening_balance: parseFloat(af.opening_balance) || 0,
    });
    if (r.error) return setErr(r.error.message.includes('duplicate')
      ? 'That account name already exists.' : r.error.message);
    setErr('');
    setAf({ name: '', type: 'bank', opening_balance: '' });
    setModal(null);
    load();
  };

  const saveEdit = async () => {
    if (!editing.name.trim()) return setErr('Enter an account name.');
    const r = await sb.from('accounts')
      .update({ name: editing.name.trim(), opening_balance: parseFloat(editing.opening_balance) || 0 })
      .eq('id', editing.id);
    if (r.error) return setErr(r.error.message);
    setErr('');
    setModal(null);
    setEditing(null);
    load();
  };

  const rmA = async (a) => {
    if (!confirm('Delete ' + a.name + '? This cannot be undone.')) return;
    const r = await sb.from('accounts').delete().eq('id', a.id);
    if (r.error) setErr('Cannot delete ' + a.name + ' — it has existing entries.');
    else { setErr(''); load(); }
  };

  const delT = async (id) => {
    if (!confirm('Delete this transfer?')) return;
    await sb.from('transfers').delete().eq('id', id);
    load();
  };

  const csv = () => {
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const t = [['Date', 'Type', 'Details', 'Amount', 'Balance'],
      ...stmt.map((x) => [x.d ? dmy(x.d) : '', x.t, x.n, x.v != null ? x.v.toFixed(2) : '', x.r.toFixed(2)])]
      .map((r) => r.map(q).join(',')).join('\n');
    const l = document.createElement('a');
    l.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' }));
    l.download = 'statement-' + name(sel).replace(/\W+/g, '-') + (filterMonth ? '-' + filterMonth : '') + '.csv';
    l.click();
  };

  return (
    <>
      <style>{`
        .cash-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 18px;
        }

        .cash-topbar h1 {
          margin: 0;
        }

        .cash-actions {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .cash-btn {
          transition: transform 0.14s ease, box-shadow 0.14s ease, border-color 0.14s ease;
        }

        .cash-btn-primary {
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        }

        .cash-btn:hover {
          transform: translateY(-1px);
        }

        .cash-control:focus {
          outline: none;
          border-color: var(--accent) !important;
        }

        .cash-bal-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
          gap: 12px;
          margin-bottom: 20px;
        }

        .cash-bal-card {
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 15px 16px;
          border-radius: 14px;
          border: 1px solid var(--line);
          background: var(--panel);
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
          transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
          cursor: pointer;
        }

        .cash-bal-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0, 0, 0, 0.06);
        }

        .cash-bal-card.is-selected {
          border-color: var(--accent);
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
        }

        .cash-bal-total {
          cursor: default;
          background: linear-gradient(145deg, var(--panel) 0%, var(--bg) 100%);
          border: 1px solid var(--accent);
        }

        .cash-bal-total:hover {
          transform: none;
        }

        .cash-bal-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 8px;
        }

        .cash-bal-name {
          font-size: 12.5px;
          font-weight: 600;
          color: var(--muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .cash-type-pill {
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          padding: 2px 7px;
          border-radius: 999px;
          flex-shrink: 0;
        }

        .cash-type-bank {
          background: rgba(26, 95, 168, 0.1);
          color: #1a5fa8;
        }

        .cash-type-cash {
          background: rgba(39, 174, 96, 0.12);
          color: #218c4e;
        }

        .cash-type-total {
          background: var(--accent);
          color: var(--on);
        }

        .cash-bal-val {
          font-size: 16px;
          font-weight: 700;
          letter-spacing: -0.01em;
          color: var(--ink);
          margin-bottom: 10px;
        }

        .cash-card-foot {
          display: flex;
          align-items: center;
          gap: 6px;
          padding-top: 8px;
          border-top: 1px solid var(--line);
        }

        .cash-pill-act {
          font-size: 11px;
          font-weight: 600;
          color: var(--muted);
          padding: 3px 9px;
          border-radius: 7px;
          border: 1px solid var(--line);
          background: var(--bg);
          cursor: pointer;
          text-decoration: none;
          transition: color 0.12s ease, border-color 0.12s ease;
        }

        .cash-pill-act:hover {
          color: var(--ink);
          border-color: var(--muted);
        }

        .cash-pill-act.is-danger:hover {
          color: #c0392b;
          border-color: rgba(192, 57, 43, 0.4);
        }

        .cash-controls-row {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          align-items: end;
          margin-bottom: 10px;
        }

        .cash-csv-row {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          margin-bottom: 10px;
        }

        .cash-count-badge {
          font-size: 11px;
          font-weight: 600;
          color: var(--muted);
          background: var(--bg);
          border: 1px solid var(--line);
          padding: 2px 9px;
          border-radius: 999px;
        }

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
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .entry-reg-row:hover {
          background: var(--bg);
        }

        .entry-reg-summary td {
          background: var(--bg);
          color: var(--ink);
        }

        .entry-reg-summary-close td {
          border-top: 1.5px solid var(--line);
          border-bottom: none;
        }

        .entry-reg-del {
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

        .entry-reg-del:hover {
          color: var(--ink);
          background: var(--panel);
        }

        @media (max-width: 640px) {
          .cash-bal-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
          }

          .cash-bal-card {
            padding: 12px 12px;
          }

          .cash-bal-total {
            grid-column: 1 / -1;
          }

          .cash-controls-row {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
          }

          .entry-reg-wrap {
            overflow-x: visible;
          }

          .entry-reg-table {
            table-layout: fixed;
            width: 100% !important;
            min-width: 0 !important;
          }

          .entry-reg-table th,
          .entry-reg-table td {
            padding: 8px 4px;
            font-size: 11.5px;
          }

          .entry-reg-table th {
            font-size: 10px;
            letter-spacing: .02em;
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
            line-height: 1.3;
          }

          .cash-hide-xs {
            display: none;
          }
        }
      `}</style>

      {/* ── header & action buttons ── */}
      <div className="cash-topbar">
        <h1>Cash &amp; Accounts</h1>
        <div className="cash-actions">
          <span className="wr" style={{ display:'contents' }}>
            <Btn onClick={() => { setErr(''); setModal('transfer'); }}>⇄ Transfer</Btn>
            <Btn alt onClick={() => { setErr(''); setModal('addaccount'); }}>+ Add account</Btn>
          </span>
        </div>
      </div>

      {err && <p className="err" style={{ marginBottom: 12 }}>{err}</p>}

      {/* ── balance cards ── */}
      <div className="cash-bal-grid">
        {A.map((a) => {
          const isCash = (a.type || '').toLowerCase() === 'cash';
          const isSelected = a.id === sel;
          return (
            <div
              key={a.id}
              className={`cash-bal-card ${isSelected ? 'is-selected' : ''}`}
              onClick={() => setSel(a.id)}
              title={`View ${a.name} statement`}
            >
              <div>
                <div className="cash-bal-top">
                  <span className="cash-bal-name">{a.name}</span>
                  <span className={`cash-type-pill ${isCash ? 'cash-type-cash' : 'cash-type-bank'}`}>
                    {isCash ? 'Cash' : 'Bank'}
                  </span>
                </div>
                <div className="cash-bal-val">
                  {f(bal[a.id] || 0)}
                </div>
              </div>
              <div className="cash-card-foot" onClick={(e) => e.stopPropagation()}>
                <a
                  className="cash-pill-act wr"
                  onClick={() => { setEditing({ ...a }); setErr(''); setModal('edit'); }}
                >
                  Edit
                </a>
                <a
                  className="cash-pill-act is-danger wr"
                  onClick={() => rmA(a)}
                >
                  Delete
                </a>
              </div>
            </div>
          );
        })}
        <div className="cash-bal-card cash-bal-total">
          <div>
            <div className="cash-bal-top">
              <span className="cash-bal-name">Total Balance</span>
              <span className="cash-type-pill cash-type-total">All</span>
            </div>
            <div className="cash-bal-val" style={{ marginBottom: 0 }}>
              {f(total)}
            </div>
          </div>
          <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8 }}>
            Across {A.length} {A.length === 1 ? 'account' : 'accounts'}
          </div>
        </div>
      </div>

      {/* ── statement + history (stack on mobile) ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))', gap: 14 }}>

        {/* account statement */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0 }}>Account statement</h2>
            <span className="cash-count-badge">
              {txCount} {txCount === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="cash-controls-row">
            <Field label="Account" style={{ marginBottom: 0 }}>
              <Sel value={sel} onChange={(e) => setSel(e.target.value)}>
                {A.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Sel>
            </Field>
            <Field label="Month (clear for all)" style={{ marginBottom: 0 }}>
              <Inp type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} />
            </Field>
          </div>

          <div className="cash-csv-row">
            <Btn alt onClick={csv} style={{ padding: '7px 14px', fontSize: 12 }}>
              Export CSV
            </Btn>
          </div>

          <div className="xt entry-reg-wrap">
            <table className="entry-reg-table">
              <thead>
                <tr>
                  <th style={{ width: '17%' }}>Date</th>
                  <th>Details</th>
                  <th style={{ width: '21%', textAlign: 'right' }}>Amount</th>
                  <th style={{ width: '22%', textAlign: 'right' }}>Balance</th>
                </tr>
              </thead>
              <tbody>
                {stmt.length ? stmt.map((x, i) => (
                  <tr
                    key={i}
                    className={
                      x.isSummary
                        ? `entry-reg-summary ${x.summaryKind === 'close' ? 'entry-reg-summary-close' : ''}`
                        : 'entry-reg-row'
                    }
                  >
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--muted)', fontWeight: 500 }}>
                      {x.d ? dmy2(x.d) : '—'}
                    </td>
                    <td className="entry-reg-details" style={{ fontWeight: x.isSummary ? 600 : 500 }}>
                      {x.n || x.t}
                    </td>
                    <td
                      className="n"
                      style={{
                        textAlign: 'right',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        color: x.v == null ? 'var(--muted)' : x.v < 0 ? '#c0392b' : '#27ae60',
                      }}
                    >
                      {x.v != null ? f(x.v) : '—'}
                    </td>
                    <td className="n" style={{ textAlign: 'right', fontWeight: x.isSummary ? 700 : 600, whiteSpace: 'nowrap' }}>
                      {f(x.r)}
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', color: 'var(--muted)', padding: '20px 10px' }}>
                      No entries yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* transfer history */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0 }}>Transfer history</h2>
            <span className="cash-count-badge">
              {hist.length} {hist.length === 1 ? 'transfer' : 'transfers'}
            </span>
          </div>

          <div className="xt entry-reg-wrap">
            <table className="entry-reg-table">
              <thead>
                <tr>
                  <th style={{ width: '16%' }}>Date</th>
                  <th style={{ width: '20%' }}>From</th>
                  <th style={{ width: '20%' }}>To</th>
                  <th className="cash-hide-xs">Note</th>
                  <th style={{ width: '21%', textAlign: 'right' }}>Amount</th>
                  <th style={{ width: 24 }}></th>
                </tr>
              </thead>
              <tbody>
                {hist.length ? hist.map((x) => (
                  <tr key={x.id} className="entry-reg-row">
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--muted)', fontWeight: 500 }}>
                      {dmy2(x.entry_date)}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {name(x.from_account)}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {name(x.to_account)}
                    </td>
                    <td className="entry-reg-details cash-hide-xs" style={{ color: 'var(--muted)' }}>
                      {x.note || '—'}
                    </td>
                    <td className="n" style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {f(x.amount)}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <a className="entry-reg-del wr" title="Delete transfer" onClick={() => delT(x.id)}>×</a>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', color: 'var(--muted)', padding: '20px 10px' }}>
                      No transfers yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── Transfer modal ── */}
      {modal === 'transfer' && (
        <Modal title="Transfer between accounts" onClose={() => setModal(null)}>
          <Grid2>
            <Field label="From">
              <Sel value={tf.from_account} onChange={(e) => setTf({ ...tf, from_account: e.target.value })}>
                {A.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Sel>
            </Field>
            <Field label="To">
              <Sel value={tf.to_account} onChange={(e) => setTf({ ...tf, to_account: e.target.value })}>
                {A.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Sel>
            </Field>
          </Grid2>
          <Field label="Date">
            <Inp type="date" value={tf.entry_date} onChange={(e) => setTf({ ...tf, entry_date: e.target.value })} />
          </Field>
          <Field label="Amount">
            <Inp type="number" step="0.01" min="0" value={tf.amount}
              onChange={(e) => setTf({ ...tf, amount: e.target.value })} />
          </Field>
          <Field label="Note (optional)">
            <Inp value={tf.note} onChange={(e) => setTf({ ...tf, note: e.target.value })} />
          </Field>
          {err && <p className="err">{err}</p>}
          <Grid2 style={{ marginTop: 14 }}>
            <Btn alt onClick={() => setModal(null)} style={{ width: '100%' }}>Cancel</Btn>
            <Btn onClick={addT} style={{ width: '100%' }}>Transfer</Btn>
          </Grid2>
        </Modal>
      )}

      {/* ── Add account modal ── */}
      {modal === 'addaccount' && (
        <Modal title="Add account" onClose={() => setModal(null)}>
          <Field label="Name">
            <Inp value={af.name} onChange={(e) => setAf({ ...af, name: e.target.value })} />
          </Field>
          <Field label="Type">
            <Sel value={af.type} onChange={(e) => setAf({ ...af, type: e.target.value })}>
              <option value="bank">Bank</option>
              <option value="cash">Cash</option>
            </Sel>
          </Field>
          <Field label="Initial opening balance">
            <Inp type="number" step="0.01" value={af.opening_balance}
              onChange={(e) => setAf({ ...af, opening_balance: e.target.value })} />
          </Field>
          {err && <p className="err">{err}</p>}
          <Grid2 style={{ marginTop: 14 }}>
            <Btn alt onClick={() => setModal(null)} style={{ width: '100%' }}>Cancel</Btn>
            <Btn onClick={addA} style={{ width: '100%' }}>Add account</Btn>
          </Grid2>
        </Modal>
      )}

      {/* ── Edit account modal ── */}
      {modal === 'edit' && editing && (
        <Modal title="Edit account" onClose={() => { setModal(null); setEditing(null); }}>
          <Field label="Name">
            <Inp value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
          </Field>
          <Field label="Initial opening balance">
            <Inp type="number" step="0.01" value={editing.opening_balance}
              onChange={(e) => setEditing({ ...editing, opening_balance: e.target.value })} />
          </Field>
          {err && <p className="err">{err}</p>}
          <Grid2 style={{ marginTop: 14 }}>
            <Btn alt onClick={() => { setModal(null); setEditing(null); }} style={{ width: '100%' }}>Cancel</Btn>
            <Btn onClick={saveEdit} style={{ width: '100%' }}>Save</Btn>
          </Grid2>
        </Modal>
      )}
    </>
  );
}
