'use client';
import { useEffect, useState, useMemo, useRef } from 'react';
import { sb } from '../lib/supabase';
import { f, dmy, today } from '../lib/util';
import { useRole } from '../lib/role';

function DonutChart({ data, colors }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  useEffect(() => {
    if (!canvasRef.current || !data.length) return;
    const load = () => {
      if (!window.Chart) return setTimeout(load, 50);
      if (chartRef.current) chartRef.current.destroy();
      const isDark = matchMedia('(prefers-color-scheme:dark)').matches;
      chartRef.current = new window.Chart(canvasRef.current, {
        type: 'doughnut',
        data: { labels: data.map(d => d.label), datasets: [{ data: data.map(d => d.value), backgroundColor: colors, borderWidth: 0, hoverOffset: 8, borderRadius: 4 }] },
        options: {
          responsive: true, maintainAspectRatio: false, cutout: '72%',
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: isDark ? '#1e1e2e' : '#fff', titleColor: isDark ? '#f0efec' : '#0b0b0b',
              bodyColor: isDark ? '#c3c2b7' : '#52514e', borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
              borderWidth: 1, padding: 10, cornerRadius: 8,
              callbacks: { label: (c) => ' ' + c.label + ': MVR ' + Number(c.raw).toLocaleString() }
            }
          }
        }
      });
    };
    load();
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [data]);
  return <canvas ref={canvasRef} />;
}

function TrendChart({ labels, values }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  useEffect(() => {
    if (!canvasRef.current) return;
    const load = () => {
      if (!window.Chart) return setTimeout(load, 50);
      if (chartRef.current) chartRef.current.destroy();
      const isDark = matchMedia('(prefers-color-scheme:dark)').matches;
      const grid = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      const ctx = canvasRef.current.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, 0, 240);
      grad.addColorStop(0, isDark ? 'rgba(61,90,254,0.35)' : 'rgba(61,90,254,0.18)');
      grad.addColorStop(1, 'rgba(61,90,254,0)');
      chartRef.current = new window.Chart(canvasRef.current, {
        type: 'line',
        data: { labels, datasets: [{ label: 'Revenue', data: values, borderColor: '#3D5AFE', backgroundColor: grad, borderWidth: 2.5, pointRadius: 4, pointBackgroundColor: '#3D5AFE', pointBorderColor: isDark ? '#1a1a2e' : '#fff', pointBorderWidth: 2, pointHoverRadius: 6, tension: 0.45, fill: true }] },
        options: {
          responsive: true, maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: isDark ? '#1e1e2e' : '#fff', titleColor: isDark ? '#f0efec' : '#0b0b0b',
              bodyColor: isDark ? '#c3c2b7' : '#52514e', borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
              borderWidth: 1, padding: 10, cornerRadius: 8,
              callbacks: { label: (c) => ' MVR ' + Number(c.raw).toLocaleString() }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: '#898781', font: { size: 11 } }, border: { display: false } },
            y: { grid: { color: grid }, ticks: { color: '#898781', font: { size: 11 }, callback: (v) => 'MVR ' + Math.round(v / 1000) + 'k' }, border: { display: false } }
          }
        }
      });
    };
    load();
    return () => { if (chartRef.current) chartRef.current.destroy(); };
  }, [labels, values]);
  return <canvas ref={canvasRef} />;
}

const CAT_COLORS = ['#3D5AFE', '#f59e0b', '#10b981', '#3b82f6', '#f43f5e', '#a78bfa', '#14b8a6', '#fb923c'];

function StatCard({ icon, tone, label, value, delta, deltaType }) {
  const tones = {
    blue: ['var(--info-bg)', 'var(--info)'],
    orange: ['var(--warn-bg)', 'var(--warn)'],
    green: ['var(--ok-bg)', 'var(--ok)'],
    violet: ['color-mix(in srgb,#7c3aed 14%,transparent)', '#7c3aed'],
  };
  const [bg, fg] = tones[tone] || tones.blue;
  return (
    <div className="kpi">
      <div className="kpi-top">
        <span className="kpi-l">{label}</span>
        <span className="kpi-i" style={{ background: bg, color: fg }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
        </span>
      </div>
      <div className="kpi-v">{value}</div>
      <span className={'kpi-d ' + (deltaType === 'up' || deltaType === 'dn' ? deltaType : '')}>{delta}</span>
    </div>
  );
}

function Activity({ title, rows, sign }) {
  return (
    <div className="card">
      <div className="card-head"><h2>{title}</h2></div>
      {rows.length === 0
        ? <p className="muted" style={{ fontSize: 13 }}>Nothing recorded yet.</p>
        : rows.map((x, i) => (
          <div key={x.id || i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.details || x.category || '-'}</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{dmy(x.entry_date)}{x.category ? ' · ' + x.category : ''}</div>
            </div>
            <div style={{ fontWeight: 700, fontSize: 13, fontVariantNumeric: 'tabular-nums', color: sign > 0 ? 'var(--ok)' : 'var(--ink)' }}>{sign > 0 ? '+' : '−'} {f(x.amount)}</div>
          </div>
        ))}
    </div>
  );
}

export default function Dashboard() {
  const role = useRole();
  const isStaff = role === 'staff'; // staff only see total revenue on the stat cards
  const [month, setMonth] = useState(today().slice(0, 7));
  const [sales, setSales] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [s, e, a] = await Promise.all([
        sb.from('sales').select('id,entry_date,amount,category,details,created_at'),
        sb.from('expenses').select('id,entry_date,amount,category,details,created_at'),
        isStaff ? Promise.resolve({ data: [] }) : sb.from('accounts').select('opening_balance'),
      ]);
      setSales(s.data || []);
      setExpenses(e.data || []);
      setAccounts(a.data || []);
      setLoading(false);
    })();
  }, []);

  const prevMonth = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 2, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }, [month]);

  const sumMonth = (arr, m) => arr.filter(x => x.entry_date.slice(0, 7) === m).reduce((t, x) => t + +x.amount, 0);
  const curSales = sumMonth(sales, month);
  const curExp = sumMonth(expenses, month);
  const prevSales = sumMonth(sales, prevMonth);
  const prevExp = sumMonth(expenses, prevMonth);
  const curProfit = curSales - curExp;
  const prevProfit = prevSales - prevExp;
  const totalBal = accounts.reduce((t, a) => t + +a.opening_balance, 0) + sales.reduce((t, x) => t + +x.amount, 0) - expenses.reduce((t, x) => t + +x.amount, 0);

  const deltaLabel = (cur, prev) => {
    if (prev === 0) return { label: 'No previous data', type: 'nt' };
    const p = Math.round((cur - prev) / prev * 100);
    return { label: (p >= 0 ? '↑' : '↓') + ' ' + Math.abs(p) + '% vs last month', type: p >= 0 ? 'up' : 'dn' };
  };

  const expByCategory = useMemo(() => {
    const by = {};
    expenses.filter(x => x.entry_date.slice(0, 7) === month).forEach(x => {
      const c = x.category || 'Other'; by[c] = (by[c] || 0) + +x.amount;
    });
    return Object.entries(by).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
  }, [expenses, month]);

  const trendData = useMemo(() => {
    const months = [];
    const [y, m] = month.split('-').map(Number);
    for (let i = 7; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1);
      months.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
    }
    return {
      labels: months.map(m => { const [y, mo] = m.split('-'); return new Date(y, mo - 1, 1).toLocaleString('en-US', { month: 'short' }); }),
      values: months.map(m => sumMonth(sales, m)),
    };
  }, [sales, month]);

  const monthLabel = (m) => { const [y, mo] = m.split('-'); return new Date(y, mo - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' }); };
  const revDelta = deltaLabel(curSales, prevSales);
  const expDelta = deltaLabel(curExp, prevExp);
  const profDelta = deltaLabel(curProfit, prevProfit);

  const recent = (arr) => [...arr].sort((a, b) => String(b.entry_date).localeCompare(String(a.entry_date)) || String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 6);

  return (
    <>
      <script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js" async />
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Business overview · {monthLabel(month)}</p>
        </div>
        <div className="page-actions">
          <input type="month" value={month} onChange={e => setMonth(e.target.value)} aria-label="Month" style={{ width: 170 }} />
        </div>
      </div>

      {loading ? <p className="muted">Loading…</p> : <>
        <div className="kpis">
          <StatCard tone="blue" icon="M23 6l-9.5 9.5-5-5L1 18 M17 6h6v6" label="Total revenue" value={<><small>MVR</small>{f(curSales)}</>} delta={revDelta.label} deltaType={revDelta.type} />
          {!isStaff && <StatCard tone="orange" icon="M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z M9 7h6 M9 11h6" label="Total expenses" value={<><small>MVR</small>{f(curExp)}</>} delta={expDelta.label} deltaType={expDelta.type === 'up' ? 'dn' : expDelta.type === 'dn' ? 'up' : expDelta.type} />}
          {!isStaff && <StatCard tone="green" icon="M12 2a10 10 0 1 0 0 20A10 10 0 0 0 12 2z M12 6v6l4 2" label="Net profit" value={<><small>MVR</small>{f(curProfit)}</>} delta={profDelta.label} deltaType={profDelta.type} />}
          {!isStaff && <StatCard tone="violet" icon="M3 7h18v12H3z M3 7l2-3h14l2 3 M16 13h2" label="Account balance" value={<><small>MVR</small>{f(totalBal)}</>} delta="All accounts" deltaType="nt" />}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 16, marginBottom: 16 }}>
          <div className="card">
            <div className="card-head">
              <div><h2>Expenses breakdown</h2><div className="card-sub">By category - {monthLabel(month)}</div></div>
            </div>
            {expByCategory.length === 0
              ? <p className="muted" style={{ fontSize: 13 }}>No expenses recorded.</p>
              : <>
                <div style={{ position: 'relative', width: 170, height: 170, margin: '6px auto 20px', touchAction: 'none' }}>
                  <DonutChart data={expByCategory} colors={CAT_COLORS} />
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                    <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--ink)' }}>MVR {Math.round(curExp / 1000)}k</span>
                    <span style={{ fontSize: 11, color: 'var(--muted)', marginTop: 1 }}>Total</span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {expByCategory.map((d, i) => (
                    <div key={d.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)' }}>
                        <span style={{ width: 9, height: 9, borderRadius: 3, background: CAT_COLORS[i % CAT_COLORS.length], flexShrink: 0 }} />
                        {d.label}
                      </div>
                      <span style={{ fontWeight: 650, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>
                        {f(d.value)} <span style={{ fontWeight: 400, color: 'var(--muted)' }}>{Math.round(d.value / curExp * 100)}%</span>
                      </span>
                    </div>
                  ))}
                </div>
              </>}
          </div>

          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head">
              <div><h2>Monthly revenue</h2><div className="card-sub">Income over the last 8 months</div></div>
            </div>
            <div style={{ position: 'relative', width: '100%', height: 250 }}>
              <TrendChart labels={trendData.labels} values={trendData.values} />
            </div>
          </div>
        </div>

        {!isStaff && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 16 }}>
            <Activity title="Recent sales" rows={recent(sales)} sign={1} />
            <Activity title="Recent expenses" rows={recent(expenses)} sign={-1} />
          </div>
        )}
      </>}
    </>
  );
}
