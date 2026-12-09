'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { sb } from '../../lib/supabase';

// ─── helpers ────────────────────────────────────────────────────────────────
const uuid = () => crypto.randomUUID();
const toUSD = (mvr, rate) => (mvr / rate).toFixed(2);
const fmtPrice = (price, currency, rate) =>
  currency === 'USD'
    ? `$${toUSD(price, rate)}`
    : `MVR ${Number(price).toFixed(2)}`;

function csvEscape(v) {
  const s = String(v ?? '');
  return s.includes(',') || s.includes('"') || s.includes('\n')
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

function parseCSV(text) {
  const lines = text.trim().split('\n');
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).map(line => {
    const cols = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; continue; }
      if (ch === ',' && !inQ) { cols.push(cur); cur = ''; continue; }
      cur += ch;
    }
    cols.push(cur);
    return Object.fromEntries(headers.map((h, i) => [h, (cols[i] ?? '').trim()]));
  });
}

// ─── tiny UI atoms ───────────────────────────────────────────────────────────
const Inp = ({ style: s, ...p }) => (
  <input style={{
    width: '100%', padding: '9px 11px', border: '1px solid var(--line)',
    borderRadius: 10, background: 'var(--bg)', color: 'var(--ink)',
    font: 'inherit', fontSize: 13, boxSizing: 'border-box', ...s
  }} {...p} />
);

const Btn = ({ variant = 'pri', style: s, ...p }) => {
  const styles = {
    pri: { background: 'var(--accent)', color: 'var(--on)', border: 'none' },
    sec: { background: 'transparent', color: 'var(--ink)', border: '1px solid var(--line)' },
    danger: { background: '#c0392b', color: '#fff', border: 'none' },
    ghost: { background: 'transparent', color: 'var(--muted)', border: '1px solid var(--line)' },
  };
  return (
    <button style={{
      padding: '8px 14px', borderRadius: 10, font: 'inherit',
      fontWeight: 600, fontSize: 13, cursor: 'pointer', ...styles[variant], ...s
    }} {...p} />
  );
};

const Field = ({ label, children, style: s }) => (
  <div style={{ marginBottom: 12, ...s }}>
    {label && <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--muted)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</label>}
    {children}
  </div>
);

// ─── image upload button ──────────────────────────────────────────────────────
function ImgUpload({ value, onChange, label = 'Upload image', size = 80 }) {
  const ref = useRef();
  const pick = () => ref.current.click();
  const handleFile = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => onChange(ev.target.result);
    reader.readAsDataURL(file);
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div onClick={pick} style={{
        width: size, height: size, borderRadius: 10, border: '1.5px dashed var(--line)',
        cursor: 'pointer', overflow: 'hidden', flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--bg)', position: 'relative'
      }}>
        {value
          ? <img src={value} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <span style={{ fontSize: 22, color: 'var(--muted)' }}>+</span>
        }
      </div>
      <div>
        <Btn variant="ghost" onClick={pick} style={{ fontSize: 12 }}>{label}</Btn>
        {value && (
          <button onClick={() => onChange(null)} style={{
            display: 'block', marginTop: 4, background: 'none', border: 'none',
            color: 'var(--muted)', fontSize: 11, cursor: 'pointer', padding: 0
          }}>Remove</button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
    </div>
  );
}

// ─── drawer modal ─────────────────────────────────────────────────────────────
function Drawer({ open, onClose, children, title }) {
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      display: 'flex', flexDirection: 'column', justifyContent: 'flex-end'
    }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)' }} />
      <div style={{
        position: 'relative', background: 'var(--panel)', borderRadius: '20px 20px 0 0',
        maxHeight: '90vh', display: 'flex', flexDirection: 'column',
        boxShadow: '0 -4px 32px rgba(0,0,0,0.18)'
      }}>
        <div style={{ padding: '12px 20px 0', flexShrink: 0 }}>
          <div style={{ width: 36, height: 4, borderRadius: 2, background: 'var(--line)', margin: '0 auto 12px' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottom: '1px solid var(--line)' }}>
            <span style={{ fontWeight: 700, fontSize: 15 }}>{title}</span>
            <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: 'var(--muted)', lineHeight: 1, padding: 0 }}>✕</button>
          </div>
        </div>
        <div style={{ overflowY: 'auto', padding: '16px 20px 32px', flex: 1 }}>
          {children}
        </div>
      </div>
    </div>
  );
}

// ─── small confirm dialog ─────────────────────────────────────────────────────
function Confirm({ msg, onYes, onNo }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div onClick={onNo} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)' }} />
      <div style={{ position: 'relative', background: 'var(--panel)', borderRadius: 16, padding: 24, maxWidth: 320, width: '100%', textAlign: 'center' }}>
        <p style={{ fontSize: 14, marginBottom: 20 }}>{msg}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <Btn variant="sec" onClick={onNo}>Cancel</Btn>
          <Btn variant="danger" onClick={onYes}>Delete</Btn>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════════════════════
export default function MenuPage() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [settings, setSettings] = useState({ exchange_rate: 15.4 });
  const [activeId, setActiveId] = useState(null);
  const [currency, setCurrency] = useState('MVR');
  const [lang, setLang] = useState('en');
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState('categories');
  const [confirm, setConfirm] = useState(null); // { msg, onYes }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  // admin form state
  const [catForm, setCatForm] = useState({ id: null, name: '', name_dv: '', image_b64: null, sort_order: 0 });
  const [itemForm, setItemForm] = useState({ id: null, category_id: '', name: '', name_dv: '', description: '', description_dv: '', price: '', image_b64: null, sort_order: 0 });
  const [itemFilter, setItemFilter] = useState('');
  const [exRate, setExRate] = useState('');

  const catRefs = useRef({});
  const tabsRef = useRef();
  const csvRef = useRef();
  const observerRef = useRef();

  // ─── load data ─────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    const [cRes, iRes, sRes] = await Promise.all([
      sb.from('menu_categories').select('*').order('sort_order').order('created_at'),
      sb.from('menu_items').select('*').order('sort_order').order('created_at'),
      sb.from('menu_settings').select('*').eq('id', 1).single(),
    ]);
    if (cRes.data) { setCategories(cRes.data); if (!activeId && cRes.data.length) setActiveId(cRes.data[0].id); }
    if (iRes.data) setItems(iRes.data);
    if (sRes.data) { setSettings(sRes.data); setExRate(String(sRes.data.exchange_rate)); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // check auth
  useEffect(() => {
    sb.auth.getUser().then(({ data }) => setIsAdmin(!!data?.user));
    const { data: sub } = sb.auth.onAuthStateChange((_, session) => setIsAdmin(!!session?.user));
    return () => sub?.subscription?.unsubscribe();
  }, []);

  // ─── scroll spy ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();
    observerRef.current = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) setActiveId(e.target.dataset.catid); });
    }, { rootMargin: '-20% 0px -70% 0px' });
    Object.values(catRefs.current).forEach(el => el && observerRef.current.observe(el));
    return () => observerRef.current?.disconnect();
  }, [categories]);

  // scroll active tab into view
  useEffect(() => {
    if (!activeId || !tabsRef.current) return;
    const btn = tabsRef.current.querySelector(`[data-tabid="${activeId}"]`);
    btn?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeId]);

  const scrollTo = (id) => {
    setActiveId(id);
    catRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ─── admin: categories ─────────────────────────────────────────────────────
  const blankCat = () => setCatForm({ id: null, name: '', name_dv: '', image_b64: null, sort_order: categories.length });
  const editCat = (c) => setCatForm({ ...c });

  const saveCat = async () => {
    if (!catForm.name.trim()) return setErr('Category name required.');
    setSaving(true); setErr('');
    const payload = { name: catForm.name.trim(), name_dv: catForm.name_dv || null, image_b64: catForm.image_b64 || null, sort_order: Number(catForm.sort_order) || 0 };
    const r = catForm.id
      ? await sb.from('menu_categories').update(payload).eq('id', catForm.id)
      : await sb.from('menu_categories').insert({ ...payload, id: uuid() });
    if (r.error) setErr(r.error.message);
    else { blankCat(); await load(); }
    setSaving(false);
  };

  const deleteCat = (id) => setConfirm({
    msg: 'Delete this category and all its items?',
    onYes: async () => {
      setConfirm(null);
      await sb.from('menu_categories').delete().eq('id', id);
      await load();
    }
  });

  // ─── admin: items ──────────────────────────────────────────────────────────
  const blankItem = () => setItemForm({ id: null, category_id: categories[0]?.id || '', name: '', name_dv: '', description: '', description_dv: '', price: '', image_b64: null, sort_order: 0 });
  const editItem = (it) => setItemForm({ ...it });

  const saveItem = async () => {
    if (!itemForm.name.trim()) return setErr('Item name required.');
    if (!itemForm.category_id) return setErr('Select a category.');
    setSaving(true); setErr('');
    const payload = {
      category_id: itemForm.category_id,
      name: itemForm.name.trim(),
      name_dv: itemForm.name_dv || null,
      description: itemForm.description || null,
      description_dv: itemForm.description_dv || null,
      price: parseFloat(itemForm.price) || 0,
      image_b64: itemForm.image_b64 || null,
      sort_order: Number(itemForm.sort_order) || 0,
    };
    const r = itemForm.id
      ? await sb.from('menu_items').update(payload).eq('id', itemForm.id)
      : await sb.from('menu_items').insert({ ...payload, id: uuid() });
    if (r.error) setErr(r.error.message);
    else { blankItem(); await load(); }
    setSaving(false);
  };

  const deleteItem = (id) => setConfirm({
    msg: 'Delete this menu item?',
    onYes: async () => {
      setConfirm(null);
      await sb.from('menu_items').delete().eq('id', id);
      await load();
    }
  });

  // ─── admin: settings ───────────────────────────────────────────────────────
  const saveSettings = async () => {
    const rate = parseFloat(exRate);
    if (!rate || rate <= 0) return setErr('Enter a valid exchange rate.');
    setSaving(true); setErr('');
    const r = await sb.from('menu_settings').update({ exchange_rate: rate, updated_at: new Date().toISOString() }).eq('id', 1);
    if (r.error) setErr(r.error.message);
    else { setSettings(s => ({ ...s, exchange_rate: rate })); }
    setSaving(false);
  };

  // ─── CSV export ────────────────────────────────────────────────────────────
  const exportCSV = () => {
    const headers = ['category_id', 'category_name', 'item_name', 'item_name_dv', 'description', 'description_dv', 'price', 'sort_order'];
    const rows = items.map(it => {
      const cat = categories.find(c => c.id === it.category_id);
      return [it.category_id, cat?.name || '', it.name, it.name_dv || '', it.description || '', it.description_dv || '', it.price, it.sort_order].map(csvEscape).join(',');
    });
    const blob = new Blob([headers.join(',') + '\n' + rows.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'huvan-menu.csv'; a.click();
  };

  // ─── CSV import ────────────────────────────────────────────────────────────
  const importCSV = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const text = await file.text();
    const rows = parseCSV(text);
    if (!rows.length) return setErr('CSV is empty or malformed.');
    setConfirm({
      msg: `Import ${rows.length} items? This will add new items (existing items are not deleted).`,
      onYes: async () => {
        setConfirm(null); setSaving(true);
        for (const row of rows) {
          const price = parseFloat(row.price) || 0;
          const catId = row.category_id || categories.find(c => c.name === row.category_name)?.id;
          if (!catId || !row.item_name) continue;
          await sb.from('menu_items').insert({
            id: uuid(), category_id: catId, name: row.item_name,
            name_dv: row.item_name_dv || null, description: row.description || null,
            description_dv: row.description_dv || null, price,
            sort_order: parseInt(row.sort_order) || 0,
          });
        }
        await load(); setSaving(false);
      }
    });
    e.target.value = '';
  };

  // ─── grouped items ─────────────────────────────────────────────────────────
  const getName = (obj) => (lang === 'dv' && obj?.name_dv) ? obj.name_dv : (obj?.name || '');
  const getDesc = (obj) => (lang === 'dv' && obj?.description_dv) ? obj.description_dv : (obj?.description || '');

  const filteredItems = itemFilter ? items.filter(it => it.category_id === itemFilter) : items;

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
      <p style={{ color: 'var(--muted)', fontSize: 14 }}>Loading menu…</p>
    </div>
  );

  return (
    <>
      <style>{`
        .menu-page { background: var(--bg); min-height: 100vh; }

        /* ── top bar ── */
        .menu-topbar {
          position: sticky; top: 0; z-index: 40;
          background: var(--panel);
          border-bottom: 1px solid var(--line);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }
        .menu-topbar-inner {
          display: flex; align-items: center; justify-content: space-between;
          padding: 10px 16px; gap: 10px;
        }
        .menu-brand { font-size: 15px; font-weight: 700; color: var(--ink); letter-spacing: -.01em; }
        .menu-topbar-actions { display: flex; align-items: center; gap: 8px; }
        .toggle-pill {
          display: flex; align-items: center; border: 1px solid var(--line);
          border-radius: 20px; overflow: hidden; background: var(--bg);
        }
        .toggle-pill button {
          padding: 5px 11px; font: inherit; font-size: 12px; font-weight: 600;
          cursor: pointer; border: none; background: transparent; color: var(--muted);
          transition: background .15s, color .15s;
        }
        .toggle-pill button.active {
          background: var(--accent); color: var(--on); border-radius: 20px;
        }
        .lang-btn {
          padding: 6px 10px; border: 1px solid var(--line); border-radius: 20px;
          background: var(--bg); color: var(--ink); font: inherit; font-size: 12px;
          font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 4px;
        }

        /* ── category tabs ── */
        .menu-tabs-wrap {
          border-bottom: 1px solid var(--line);
          overflow-x: auto; scrollbar-width: none;
        }
        .menu-tabs-wrap::-webkit-scrollbar { display: none; }
        .menu-tabs {
          display: flex; padding: 0 12px; gap: 0; width: max-content; min-width: 100%;
        }
        .cat-tab {
          padding: 11px 16px; font: inherit; font-size: 13px; font-weight: 500;
          cursor: pointer; border: none; background: transparent;
          color: var(--muted); white-space: nowrap; border-bottom: 2px solid transparent;
          transition: color .15s, border-color .15s;
        }
        .cat-tab.active { color: var(--accent); border-bottom-color: var(--accent); font-weight: 700; }

        /* ── category sections ── */
        .menu-sections { padding: 0 0 80px; }
        .cat-section { margin-bottom: 0; }
        .cat-hero {
          width: 100%; height: 200px; object-fit: cover;
          display: block; background: var(--line);
        }
        @media (min-width: 600px) { .cat-hero { height: 260px; } }
        .cat-section-title {
          padding: 18px 16px 10px;
          font-size: 17px; font-weight: 700; color: var(--ink);
          border-bottom: 1px solid var(--line); margin-bottom: 2px;
        }

        /* ── item cards ── */
        .menu-items { display: flex; flex-direction: column; }
        .menu-item {
          display: flex; align-items: center; gap: 12px;
          padding: 13px 16px; border-bottom: 1px solid var(--line);
          cursor: default;
        }
        .menu-item:last-child { border-bottom: none; }
        .item-img {
          width: 70px; height: 70px; border-radius: 10px; object-fit: cover; flex-shrink: 0;
        }
        .item-info { flex: 1; min-width: 0; }
        .item-name { font-size: 14px; font-weight: 600; color: var(--ink); }
        .item-desc { font-size: 12px; color: var(--muted); margin-top: 2px; line-height: 1.4; }
        .item-price {
          font-size: 14px; font-weight: 700; color: var(--accent);
          white-space: nowrap; flex-shrink: 0;
        }

        /* ── FAB ── */
        .menu-fab {
          position: fixed; bottom: 24px; right: 20px; z-index: 50;
          width: 52px; height: 52px; border-radius: 50%;
          background: var(--accent); color: var(--on); border: none;
          font-size: 22px; cursor: pointer; display: flex; align-items: center;
          justify-content: center; box-shadow: 0 4px 16px rgba(0,0,0,0.25);
          transition: transform .15s;
        }
        .menu-fab:active { transform: scale(.93); }

        /* ── drawer tab bar ── */
        .drawer-tabs {
          display: flex; gap: 4px; padding: 4px;
          background: var(--bg); border-radius: 10px; margin-bottom: 16px;
        }
        .drawer-tab {
          flex: 1; padding: 7px 4px; border: none; border-radius: 7px;
          background: transparent; font: inherit; font-size: 12px; font-weight: 500;
          cursor: pointer; color: var(--muted); transition: all .15s;
        }
        .drawer-tab.active { background: var(--panel); color: var(--ink); box-shadow: 0 1px 4px rgba(0,0,0,.08); }

        /* ── admin list items ── */
        .admin-list-item {
          display: flex; align-items: center; gap: 10px; padding: 10px 0;
          border-bottom: 1px solid var(--line);
        }
        .admin-list-item:last-child { border-bottom: none; }
        .admin-thumb {
          width: 42px; height: 42px; border-radius: 8px; object-fit: cover;
          flex-shrink: 0; background: var(--line);
        }
        .admin-list-info { flex: 1; min-width: 0; }
        .admin-list-name { font-size: 13px; font-weight: 600; color: var(--ink); }
        .admin-list-sub { font-size: 12px; color: var(--muted); }
        .admin-list-actions { display: flex; gap: 6px; }

        /* ── form card ── */
        .form-card {
          background: var(--bg); border-radius: 12px; padding: 14px;
          border: 1px solid var(--line); margin-bottom: 14px;
        }
        .form-card-title { font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; margin-bottom: 12px; }

        /* ── csv section ── */
        .csv-row { display: flex; gap: 10px; flex-wrap: wrap; }
        .csv-row button { flex: 1; min-width: 120px; }

        /* ── empty state ── */
        .empty-state { text-align: center; padding: 48px 20px; color: var(--muted); font-size: 14px; }

        /* ── DV font placeholder ── */
        [lang="dv"] { direction: rtl; font-family: 'MVAWaheed', 'Faruma', system-ui, sans-serif; }
      `}</style>

      <div className="menu-page">

        {/* ══ TOP BAR ══════════════════════════════════════════════════════ */}
        <div className="menu-topbar">
          <div className="menu-topbar-inner">
            <span className="menu-brand">☕ Huvan Café</span>
            <div className="menu-topbar-actions">
              {/* language toggle */}
              <button
                className="lang-btn"
                onClick={() => setLang(l => l === 'en' ? 'dv' : 'en')}
                title="Switch language"
              >
                {lang === 'en' ? '🌐 DV' : '🌐 EN'}
              </button>

              {/* currency toggle */}
              <div className="toggle-pill">
                {['MVR', 'USD'].map(c => (
                  <button key={c} className={currency === c ? 'active' : ''} onClick={() => setCurrency(c)}>{c}</button>
                ))}
              </div>
            </div>
          </div>

          {/* ── category tabs ── */}
          {categories.length > 0 && (
            <div className="menu-tabs-wrap">
              <div className="menu-tabs" ref={tabsRef}>
                {categories.map(cat => (
                  <button
                    key={cat.id}
                    data-tabid={cat.id}
                    className={`cat-tab${activeId === cat.id ? ' active' : ''}`}
                    onClick={() => scrollTo(cat.id)}
                    lang={lang === 'dv' && cat.name_dv ? 'dv' : undefined}
                  >
                    {getName(cat)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ══ MENU CONTENT ════════════════════════════════════════════════ */}
        <div className="menu-sections">
          {categories.length === 0 && !loading && (
            <div className="empty-state">
              <p style={{ fontSize: 32, marginBottom: 8 }}>🍽️</p>
              <p>Menu is being prepared. Check back soon!</p>
            </div>
          )}

          {categories.map(cat => {
            const catItems = items.filter(it => it.category_id === cat.id);
            return (
              <section
                key={cat.id}
                className="cat-section"
                ref={el => { if (el) catRefs.current[cat.id] = el; }}
                data-catid={cat.id}
              >
                {/* hero image */}
                {cat.image_b64 && (
                  <img src={cat.image_b64} alt={cat.name} className="cat-hero" />
                )}

                {/* section title */}
                <div className="cat-section-title" lang={lang === 'dv' && cat.name_dv ? 'dv' : undefined}>
                  {getName(cat)}
                </div>

                {/* items */}
                <div className="menu-items">
                  {catItems.length === 0 && (
                    <p style={{ padding: '16px 16px', color: 'var(--muted)', fontSize: 13 }}>No items yet.</p>
                  )}
                  {catItems.map(item => (
                    <div key={item.id} className="menu-item">
                      {item.image_b64 && (
                        <img src={item.image_b64} alt={item.name} className="item-img" />
                      )}
                      <div className="item-info">
                        <div className="item-name" lang={lang === 'dv' && item.name_dv ? 'dv' : undefined}>
                          {getName(item)}
                        </div>
                        {getDesc(item) && (
                          <div className="item-desc" lang={lang === 'dv' && item.description_dv ? 'dv' : undefined}>
                            {getDesc(item)}
                          </div>
                        )}
                      </div>
                      <div className="item-price">
                        {fmtPrice(item.price, currency, settings.exchange_rate)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* ══ ADMIN FAB ════════════════════════════════════════════════════ */}
        {isAdmin && (
          <button className="menu-fab wr" onClick={() => { setAdminOpen(true); setErr(''); }} title="Manage menu">
            ⚙️
          </button>
        )}

        {/* ══ ADMIN DRAWER ═════════════════════════════════════════════════ */}
        <Drawer open={adminOpen} onClose={() => setAdminOpen(false)} title="Manage Menu">

          {/* drawer tab bar */}
          <div className="drawer-tabs">
            {[['categories', '📂 Categories'], ['items', '🍽 Items'], ['settings', '⚙️ Settings']].map(([t, l]) => (
              <button key={t} className={`drawer-tab${drawerTab === t ? ' active' : ''}`} onClick={() => { setDrawerTab(t); setErr(''); }}>{l}</button>
            ))}
          </div>

          {err && <p style={{ color: '#c0392b', fontSize: 13, marginBottom: 10 }}>{err}</p>}

          {/* ── CATEGORIES TAB ─────────────────────────────────────────── */}
          {drawerTab === 'categories' && (
            <>
              <div className="form-card">
                <div className="form-card-title">{catForm.id ? 'Edit Category' : 'New Category'}</div>

                <Field label="Name (English)">
                  <Inp value={catForm.name} onChange={e => setCatForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Breakfast" />
                </Field>

                <Field label="Name (Dhivehi — optional)">
                  <Inp value={catForm.name_dv || ''} onChange={e => setCatForm(f => ({ ...f, name_dv: e.target.value }))} placeholder="ދިވެހި" lang="dv" />
                </Field>

                <Field label="Sort order">
                  <Inp type="number" value={catForm.sort_order} onChange={e => setCatForm(f => ({ ...f, sort_order: e.target.value }))} style={{ width: 80 }} />
                </Field>

                <Field label="Hero image">
                  <ImgUpload size={90} value={catForm.image_b64} onChange={v => setCatForm(f => ({ ...f, image_b64: v }))} label="Upload hero image" />
                </Field>

                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <Btn onClick={saveCat} style={{ flex: 1 }}>{saving ? 'Saving…' : catForm.id ? 'Update' : 'Add Category'}</Btn>
                  {catForm.id && <Btn variant="sec" onClick={blankCat}>Cancel</Btn>}
                </div>
              </div>

              {/* category list */}
              <div>
                {categories.map(cat => (
                  <div key={cat.id} className="admin-list-item">
                    {cat.image_b64
                      ? <img src={cat.image_b64} alt="" className="admin-thumb" />
                      : <div className="admin-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>📂</div>
                    }
                    <div className="admin-list-info">
                      <div className="admin-list-name">{cat.name}</div>
                      {cat.name_dv && <div className="admin-list-sub" lang="dv">{cat.name_dv}</div>}
                      <div className="admin-list-sub">{items.filter(i => i.category_id === cat.id).length} items · order {cat.sort_order}</div>
                    </div>
                    <div className="admin-list-actions">
                      <Btn variant="ghost" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => editCat(cat)}>Edit</Btn>
                      <Btn variant="danger" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => deleteCat(cat.id)}>Del</Btn>
                    </div>
                  </div>
                ))}
                {categories.length === 0 && <p style={{ color: 'var(--muted)', fontSize: 13 }}>No categories yet.</p>}
              </div>
            </>
          )}

          {/* ── ITEMS TAB ──────────────────────────────────────────────── */}
          {drawerTab === 'items' && (
            <>
              <div className="form-card">
                <div className="form-card-title">{itemForm.id ? 'Edit Item' : 'New Item'}</div>

                <Field label="Category">
                  <select
                    value={itemForm.category_id}
                    onChange={e => setItemForm(f => ({ ...f, category_id: e.target.value }))}
                    style={{ width: '100%', padding: '9px 11px', border: '1px solid var(--line)', borderRadius: 10, background: 'var(--bg)', color: 'var(--ink)', font: 'inherit', fontSize: 13 }}
                  >
                    <option value="">— select —</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <Field label="Name (English)" style={{ marginBottom: 0 }}>
                    <Inp value={itemForm.name} onChange={e => setItemForm(f => ({ ...f, name: e.target.value }))} placeholder="Item name" />
                  </Field>
                  <Field label="Price (MVR)" style={{ marginBottom: 0 }}>
                    <Inp type="number" step="0.01" min="0" value={itemForm.price} onChange={e => setItemForm(f => ({ ...f, price: e.target.value }))} placeholder="0.00" />
                  </Field>
                </div>

                <Field label="Name (Dhivehi — optional)" style={{ marginTop: 10 }}>
                  <Inp value={itemForm.name_dv || ''} onChange={e => setItemForm(f => ({ ...f, name_dv: e.target.value }))} placeholder="ދިވެހި" lang="dv" />
                </Field>

                <Field label="Description (English — optional)">
                  <Inp value={itemForm.description || ''} onChange={e => setItemForm(f => ({ ...f, description: e.target.value }))} placeholder="Short description" />
                </Field>

                <Field label="Description (Dhivehi — optional)">
                  <Inp value={itemForm.description_dv || ''} onChange={e => setItemForm(f => ({ ...f, description_dv: e.target.value }))} placeholder="ދިވެހި" lang="dv" />
                </Field>

                <Field label="Sort order">
                  <Inp type="number" value={itemForm.sort_order} onChange={e => setItemForm(f => ({ ...f, sort_order: e.target.value }))} style={{ width: 80 }} />
                </Field>

                <Field label="Item photo (optional)">
                  <ImgUpload size={80} value={itemForm.image_b64} onChange={v => setItemForm(f => ({ ...f, image_b64: v }))} label="Upload photo" />
                </Field>

                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <Btn onClick={saveItem} style={{ flex: 1 }}>{saving ? 'Saving…' : itemForm.id ? 'Update' : 'Add Item'}</Btn>
                  {itemForm.id && <Btn variant="sec" onClick={blankItem}>Cancel</Btn>}
                </div>
              </div>

              {/* filter by category */}
              <div style={{ marginBottom: 10 }}>
                <select
                  value={itemFilter}
                  onChange={e => setItemFilter(e.target.value)}
                  style={{ width: '100%', padding: '8px 11px', border: '1px solid var(--line)', borderRadius: 10, background: 'var(--bg)', color: 'var(--ink)', font: 'inherit', fontSize: 13 }}
                >
                  <option value="">All categories</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              {/* items list */}
              <div>
                {filteredItems.map(item => {
                  const cat = categories.find(c => c.id === item.category_id);
                  return (
                    <div key={item.id} className="admin-list-item">
                      {item.image_b64
                        ? <img src={item.image_b64} alt="" className="admin-thumb" />
                        : <div className="admin-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🍽️</div>
                      }
                      <div className="admin-list-info">
                        <div className="admin-list-name">{item.name}</div>
                        <div className="admin-list-sub">{cat?.name} · MVR {Number(item.price).toFixed(2)}</div>
                      </div>
                      <div className="admin-list-actions">
                        <Btn variant="ghost" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => editItem(item)}>Edit</Btn>
                        <Btn variant="danger" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => deleteItem(item.id)}>Del</Btn>
                      </div>
                    </div>
                  );
                })}
                {filteredItems.length === 0 && <p style={{ color: 'var(--muted)', fontSize: 13 }}>No items yet.</p>}
              </div>
            </>
          )}

          {/* ── SETTINGS TAB ───────────────────────────────────────────── */}
          {drawerTab === 'settings' && (
            <>
              <div className="form-card">
                <div className="form-card-title">Exchange Rate</div>
                <Field label="1 USD = ? MVR">
                  <Inp type="number" step="0.01" min="1" value={exRate} onChange={e => setExRate(e.target.value)} placeholder="15.4" style={{ width: 140 }} />
                </Field>
                <Btn onClick={saveSettings}>{saving ? 'Saving…' : 'Save Rate'}</Btn>
                <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 8 }}>
                  Current rate: 1 USD = MVR {settings.exchange_rate}
                </p>
              </div>

              <div className="form-card">
                <div className="form-card-title">CSV Import / Export</div>
                <p style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 12, lineHeight: 1.5 }}>
                  Export downloads all menu items as a CSV. Import adds items from a CSV — existing items are not deleted.
                  Columns: <code style={{ fontSize: 11 }}>category_id, category_name, item_name, item_name_dv, description, description_dv, price, sort_order</code>
                </p>
                <div className="csv-row">
                  <Btn variant="sec" onClick={exportCSV}>⬇ Export CSV</Btn>
                  <Btn variant="sec" onClick={() => csvRef.current.click()}>⬆ Import CSV</Btn>
                </div>
                <input ref={csvRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={importCSV} />
              </div>
            </>
          )}

        </Drawer>

        {/* ── confirm dialog ── */}
        {confirm && (
          <Confirm msg={confirm.msg} onYes={confirm.onYes} onNo={() => setConfirm(null)} />
        )}
      </div>
    </>
  );
}
