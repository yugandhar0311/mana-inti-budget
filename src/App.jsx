import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts';
import {
  watchAuthState, loginWithGoogle, logoutUser,
  saveCloudData, listenCloudData,
} from './firebase';

const STORAGE_KEY = 'mana_inti_budget_v2';
const LANG_KEY = 'mana_inti_budget_lang_v1';
const MODES = ['UPI', 'Cash', 'Card'];
const DEFAULT_MEMBERS = ['Amma', 'Nanna', 'Nenu', 'Family'];
const DEFAULT_CATEGORIES = [
  { id: 'Groceries', te: 'కిరాణా', en: 'Groceries', color: '#0d9488' },
  { id: 'Milk', te: 'పాలు', en: 'Milk', color: '#0284c7' },
  { id: 'Bills', te: 'బిల్స్', en: 'Bills', color: '#f59e0b' },
  { id: 'Rent', te: 'అద్దె', en: 'Rent', color: '#7c3aed' },
  { id: 'Medical', te: 'మెడిసిన్', en: 'Medical', color: '#ef4444' },
  { id: 'Travel', te: 'ప్రయాణం', en: 'Travel', color: '#10b981' },
  { id: 'Festival', te: 'పండుగలు', en: 'Festival', color: '#ec4899' },
];
const currentMonthStr = () => new Date().toISOString().slice(0, 7);
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const DEFAULT_DATA = {
  monthlyBudget: 45000,
  categories: DEFAULT_CATEGORIES,
  members: DEFAULT_MEMBERS,
  expenses: [
    { id: 1, title: 'Kirana', amount: 4200, category: 'Groceries', member: 'Amma', mode: 'UPI', date: '2026-12-20' },
    { id: 2, title: 'Current Bill', amount: 1850, category: 'Bills', member: 'Nanna', mode: 'UPI', date: '2026-12-18' },
  ],
  incomes: [{ id: 101, title: 'Salary', amount: 65000, member: 'Nanna', date: '2026-12-01' }],
  recurring: [{ id: 201, title: 'Paalu', amount: 1500, category: 'Milk', member: 'Amma', mode: 'Cash' }],
};
const T = {
  te: {
    appName: 'మన ఇంటి బడ్జెట్', tagline: 'ఆఫ్‌లైన్ + క్లౌడ్ సింక్', overview: 'ఓవర్‌వ్యూ',
    expenses: 'ఖర్చులు', analytics: 'విశ్లేషణ', manage: 'సెట్టింగ్స్', signIn: 'Gmail లాగిన్',
    signOut: 'లాగ్ అవుట్', budget: 'బడ్జెట్', income: 'ఆదాయం', spent: 'ఖర్చు', savings: 'పొదుపు',
    edit: 'మార్చు', addExpense: 'ఖర్చు జోడించు', addIncome: 'ఆదాయం జోడించు',
    addRecurring: 'ఫిక్స్‌డ్ ఐటమ్', desc: 'వివరం', amount: 'మొత్తం (₹)', save: 'సేవ్', cancel: 'రద్దు',
    search: 'వెతకండి...', all: 'అన్నీ', exportCsv: 'CSV', addToMonth: 'జోడించు',
    synced: 'క్లౌడ్ సింక్', syncing: 'సింక్...', offline: 'ఆఫ్‌లైన్',
  },
  en: {
    appName: 'Mana Inti Budget', tagline: 'Offline + Cloud Sync', overview: 'Overview',
    expenses: 'Expenses', analytics: 'Analytics', manage: 'Settings', signIn: 'Gmail Login',
    signOut: 'Sign out', budget: 'Budget', income: 'Income', spent: 'Spent', savings: 'Savings',
    edit: 'Edit', addExpense: 'Add Expense', addIncome: 'Add Income',
    addRecurring: 'Recurring', desc: 'Description', amount: 'Amount (₹)', save: 'Save', cancel: 'Cancel',
    search: 'Search...', all: 'All', exportCsv: 'CSV', addToMonth: 'Add',
    synced: 'Synced', syncing: 'Syncing...', offline: 'Offline',
  },
};
export default function App() {
  const [lang, setLang] = useState(() => {
    try { const s = localStorage.getItem(LANG_KEY); return s === 'en' || s === 'te' ? s : 'te'; } catch { return 'te'; }
  });
  const [tab, setTab] = useState('overview');
  const [month, setMonth] = useState(currentMonthStr);
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('offline');
  const [data, setData] = useState(() => {
    try { const s = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('mana_inti_budget_v1'); return s ? { ...DEFAULT_DATA, ...JSON.parse(s) } : DEFAULT_DATA; } catch { return DEFAULT_DATA; }
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState('expense');
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState(''); const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Groceries'); const [member, setMember] = useState('Amma');
  const [mode, setMode] = useState('UPI'); const [date, setDate] = useState(() => `${currentMonthStr()}-01`);
  const [newCatName, setNewCatName] = useState(''); const [newCatColor, setNewCatColor] = useState('#6366f1');
  const [newMemberName, setNewMemberName] = useState('');
  const [search, setSearch] = useState(''); const [filterCat, setFilterCat] = useState('ALL'); const [filterMember, setFilterMember] = useState('ALL');
  const t = T[lang];
  const categories = data.categories?.length ? data.categories : DEFAULT_CATEGORIES;
  const members = data.members?.length ? data.members : DEFAULT_MEMBERS;
  useEffect(() => { try { localStorage.setItem(LANG_KEY, lang); } catch {} }, [lang]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {} }, [data]);
  useEffect(() => { const u = watchAuthState((usr) => { setUser(usr || null); if (!usr) setSyncStatus('offline'); }); return () => u(); }, []);
  useEffect(() => {
    if (!user) return;
    setSyncStatus('syncing');
    const u = listenCloudData(user.uid, (c) => {
      if (c) setData((p) => ({ ...p, monthlyBudget: c.monthlyBudget ?? p.monthlyBudget, expenses: c.expenses ?? p.expenses, incomes: c.incomes ?? p.incomes, recurring: c.recurring ?? p.recurring, categories: c.categories?.length ? c.categories : p.categories, members: c.members?.length ? c.members : p.members }));
      setSyncStatus('synced');
    });
    return () => u();
  }, [user]);
  const persist = async (next) => { setData(next); if (user) { setSyncStatus('syncing'); try { await saveCloudData(user.uid, next); setSyncStatus('synced'); } catch { setSyncStatus('offline'); } } };
  const monthExpenses = useMemo(() => (data.expenses || []).filter((x) => (x.date || '').startsWith(month)), [data.expenses, month]);
  const monthIncomes = useMemo(() => (data.incomes || []).filter((x) => (x.date || '').startsWith(month)), [data.incomes, month]);
  const totalSpent = useMemo(() => monthExpenses.reduce((s, x) => s + Number(x.amount || 0), 0), [monthExpenses]);
  const totalIncome = useMemo(() => monthIncomes.reduce((s, x) => s + Number(x.amount || 0), 0), [monthIncomes]);
  const budget = Number(data.monthlyBudget || 0);
  const savings = totalIncome - totalSpent;
  const pct = budget > 0 ? Math.min(100, Math.round((totalSpent / budget) * 100)) : 0;
  const byCategory = useMemo(() => { const m = {}; for (const x of monthExpenses) m[x.category] = (m[x.category] || 0) + Number(x.amount || 0); return categories.map((c) => ({ id: c.id, name: lang === 'te' ? c.te : c.en, value: m[c.id] || 0, color: c.color || '#0d9488' })).filter((d) => d.value > 0); }, [monthExpenses, categories, lang]);
  const byMember = useMemo(() => { const m = {}; for (const x of monthExpenses) m[x.member] = (m[x.member] || 0) + Number(x.amount || 0); return members.map((mb) => ({ name: mb, amount: m[mb] || 0 })); }, [monthExpenses, members]);
  const monthTrend = useMemo(() => { const m = {}; for (const x of data.expenses || []) { const k = (x.date || '').slice(0, 7); if (k) m[k] = (m[k] || 0) + Number(x.amount || 0); } return Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).slice(-6).map(([mKey, total]) => ({ month: mKey, total })); }, [data.expenses]);
  const filtered = useMemo(() => monthExpenses.filter((x) => { const q = search.trim().toLowerCase(); return (!q || x.title.toLowerCase().includes(q) || x.category.toLowerCase().includes(q)) && (filterCat === 'ALL' || x.category === filterCat) && (filterMember === 'ALL' || x.member === filterMember); }), [monthExpenses, search, filterCat, filterMember]);
  const openModal = (type, item = null) => { setModalType(type); setEditingId(item ? item.id : null); setTitle(item ? item.title : ''); setAmount(item ? String(item.amount) : ''); setCategory(item?.category || categories[0]?.id || 'Groceries'); setMember(item?.member || members[0] || 'Amma'); setMode(item?.mode || 'UPI'); setDate(item?.date || (todayStr().startsWith(month) ? todayStr() : `${month}-01`)); setModalOpen(true); };
  const handleSubmit = async (e) => { e.preventDefault(); const num = Number(amount); if (!title.trim() || !num || num <= 0) return; if (modalType === 'income') await persist({ ...data, incomes: [{ id: Date.now(), title: title.trim(), amount: num, member, date }, ...(data.incomes || [])] }); else if (modalType === 'recurring') await persist({ ...data, recurring: [{ id: Date.now(), title: title.trim(), amount: num, category, member, mode }, ...(data.recurring || [])] }); else await persist({ ...data, expenses: editingId ? (data.expenses || []).map((x) => x.id === editingId ? { ...x, title: title.trim(), amount: num, category, member, mode, date } : x) : [{ id: Date.now(), title: title.trim(), amount: num, category, member, mode, date }, ...(data.expenses || [])] }); setModalOpen(false); setEditingId(null); };
  const addRec = async (r) => persist({ ...data, expenses: [{ id: Date.now(), title: r.title, amount: Number(r.amount), category: r.category, member: r.member, mode: r.mode || 'UPI', date: `${month}-01` }, ...(data.expenses || [])] });
  const exportCsv = () => { const rows = [['Date', 'Title', 'Category', 'Member', 'Mode', 'Amount'], ...monthExpenses.map((x) => [x.date, x.title, x.category, x.member, x.mode, x.amount])]; const blob = new Blob([rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `mana-inti-budget-${month}.csv`; a.click(); URL.revokeObjectURL(url); };
  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 via-slate-50 to-slate-100 text-slate-900 pb-24">
      <header className="sticky top-0 z-20 bg-gradient-to-r from-teal-800 to-emerald-700 text-white shadow">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div><h1 className="text-lg font-bold">{t.appName}</h1><p className="text-[11px] text-teal-100">{t.tagline}</p></div>
          <div className="flex items-center gap-1.5">
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value || currentMonthStr())} className="bg-white/15 text-xs rounded-lg px-2 py-1.5 border border-white/25" />
            <button onClick={exportCsv} className="px-2.5 py-1.5 rounded-lg bg-white/15 text-xs font-semibold">{t.exportCsv}</button>
            <button onClick={() => setLang((p) => (p === 'te' ? 'en' : 'te'))} className="px-2.5 py-1.5 rounded-lg bg-white/15 text-xs font-semibold">{lang === 'te' ? 'EN' : 'తెలుగు'}</button>
            {user ? <button onClick={logoutUser} className="px-3 py-1.5 rounded-lg bg-white text-teal-900 text-xs font-bold">{t.signOut}</button> : <button onClick={() => loginWithGoogle().catch((e) => alert(e?.message))} className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold">{t.signIn}</button>}
          </div>
        </div>
        <nav className="max-w-5xl mx-auto px-4 flex gap-1 overflow-x-auto border-t border-white/15">
          {[['overview', t.overview], ['expenses', `${t.expenses} (${monthExpenses.length})`], ['analytics', t.analytics], ['manage', t.manage]].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 ${tab === k ? 'border-amber-300 text-white' : 'border-transparent text-teal-100'}`}>{l}</button>
          ))}
        </nav>
      </header>
      <main className="max-w-5xl mx-auto px-4 mt-4 space-y-4">
        <div className="flex justify-between text-xs bg-white border rounded-xl px-3 py-2">
          <span>{user ? `👤 ${user.email}` : '📱 Guest'}</span>
          <span className="font-semibold text-teal-700">{syncStatus === 'synced' ? `☁️ ${t.synced}` : syncStatus === 'syncing' ? `⏳ ${t.syncing}` : `💾 ${t.offline}`}</span>
        </div>
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl p-3.5 border"><div className="flex justify-between"><span className="text-xs text-slate-500">{t.income}</span><button onClick={() => openModal('income')} className="text-xs font-bold text-emerald-700">+</button></div><p className="text-lg font-extrabold text-emerald-700 mt-1">{fmtINR(totalIncome)}</p></div>
          <div className="bg-white rounded-2xl p-3.5 border"><div className="flex justify-between"><span className="text-xs text-slate-500">{t.budget}</span><button onClick={() => { const v = prompt(t.budget, String(budget)); const n = Number(v); if (n > 0) persist({ ...data, monthlyBudget: n }); }} className="text-xs font-bold text-teal-700">{t.edit}</button></div><p className="text-lg font-extrabold mt-1">{fmtINR(budget)}</p></div>
          <div className="bg-white rounded-2xl p-3.5 border"><span className="text-xs text-slate-500">{t.spent}</span><p className="text-lg font-extrabold text-rose-600 mt-1">{fmtINR(totalSpent)}</p></div>
          <div className="bg-white rounded-2xl p-3.5 border"><span className="text-xs text-slate-500">{t.savings}</span><p className={`text-lg font-extrabold mt-1 ${savings < 0 ? 'text-rose-600' : 'text-teal-700'}`}>{fmtINR(savings)}</p></div>
        </section>
        <div className="bg-white rounded-2xl p-3 border"><div className="flex justify-between text-xs mb-1"><span>{month}</span><span>{pct}%</span></div><div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"><div className={`h-full ${pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-teal-600'}`} style={{ width: `${pct}%` }} /></div></div>
        {tab === 'overview' && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-4 border space-y-2">
              {byCategory.map((c) => { const p = totalSpent ? Math.round((c.value / totalSpent) * 100) : 0; return (<div key={c.id}><div className="flex justify-between text-xs"><span>{c.name}</span><b>{fmtINR(c.value)} ({p}%)</b></div><div className="w-full h-2 bg-slate-100 rounded-full mt-1"><div className="h-full rounded-full" style={{ width: `${p}%`, backgroundColor: c.color }} /></div></div>); })}
            </div>
            <div className="bg-white rounded-2xl p-4 border space-y-2">
              <div className="flex justify-between items-center"><b className="text-xs">{t.addRecurring}</b><button onClick={() => openModal('recurring')} className="text-xs text-teal-700 font-bold">+ Add</button></div>
              {(data.recurring || []).map((r) => (<div key={r.id} className="flex justify-between items-center p-2 rounded-xl bg-slate-50 border text-xs"><div><b>{r.title}</b><p className="text-slate-500">{fmtINR(r.amount)} • {r.member}</p></div><div className="flex gap-2"><button onClick={() => addRec(r)} className="px-2 py-1 rounded bg-teal-700 text-white">{t.addToMonth}</button><button onClick={() => persist({ ...data, recurring: (data.recurring || []).filter((x) => x.id !== r.id) })} className="text-rose-600">✕</button></div></div>))}
            </div>
          </section>
        )}
        {(tab === 'overview' || tab === 'expenses') && (
          <section className="bg-white rounded-2xl p-4 border space-y-3">
            <div className="flex flex-wrap gap-2 justify-between">
              <b className="text-sm">{t.expenses}</b>
              <div className="flex flex-wrap gap-1.5">
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t.search} className="border rounded-lg px-2 py-1 text-xs" />
                <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="border rounded-lg px-2 py-1 text-xs bg-white"><option value="ALL">{t.all}</option>{categories.map((c) => <option key={c.id} value={c.id}>{lang === 'te' ? c.te : c.en}</option>)}</select>
                <select value={filterMember} onChange={(e) => setFilterMember(e.target.value)} className="border rounded-lg px-2 py-1 text-xs bg-white"><option value="ALL">{t.all}</option>{members.map((m) => <option key={m} value={m}>{m}</option>)}</select>
              </div>
            </div>
            <div className="divide-y">{filtered.map((x) => (<div key={x.id} className="py-2.5 flex justify-between items-center gap-2"><div><p className="font-bold text-sm">{x.title}</p><p className="text-xs text-slate-500">{x.category} • {x.member} • {x.mode} • {x.date}</p></div><div className="flex items-center gap-2.5"><b className="text-sm">{fmtINR(x.amount)}</b><button onClick={() => openModal('expense', x)} className="text-xs text-teal-700">{t.edit}</button><button onClick={() => persist({ ...data, expenses: (data.expenses || []).filter((i) => i.id !== x.id) })} className="text-xs text-rose-600">✕</button></div></div>))}</div>
          </section>
        )}
        {tab === 'analytics' && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-4 border h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={monthTrend}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis /><Tooltip formatter={(v) => fmtINR(v)} /><Bar dataKey="total" fill="#0f766e" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
            <div className="bg-white rounded-2xl p-4 border h-64"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={45} outerRadius={78}>{byCategory.map((d) => <Cell key={d.id} fill={d.color} />)}</Pie><Tooltip formatter={(v) => fmtINR(v)} /></PieChart></ResponsiveContainer></div>
            <div className="bg-white rounded-2xl p-4 border h-56 md:col-span-2"><ResponsiveContainer width="100%" height="100%"><BarChart data={byMember}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip formatter={(v) => fmtINR(v)} /><Bar dataKey="amount" fill="#0284c7" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
          </section>
        )}
        {tab === 'manage' && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-4 border space-y-2.5">
              <b className="text-xs">{t.expenses} Categories</b>
              <form onSubmit={(e) => { e.preventDefault(); if (!newCatName.trim()) return; persist({ ...data, categories: [...categories, { id: newCatName.trim(), te: newCatName.trim(), en: newCatName.trim(), color: newCatColor }] }); setNewCatName(''); }} className="flex gap-1.5"><input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} className="flex-1 border rounded-lg px-2 py-1.5 text-xs" /><input type="color" value={newCatColor} onChange={(e) => setNewCatColor(e.target.value)} className="w-9 h-8" /><button className="px-3 rounded-lg bg-teal-700 text-white text-xs font-bold">+</button></form>
              <div className="flex flex-wrap gap-1.5">{categories.map((c) => <span key={c.id} className="px-2 py-1 rounded-full bg-slate-100 border text-xs">{lang === 'te' ? c.te : c.en} {categories.length > 1 && <button onClick={() => persist({ ...data, categories: categories.filter((i) => i.id !== c.id) })} className="text-rose-600 ml-1">×</button>}</span>)}</div>
            </div>
            <div className="bg-white rounded-2xl p-4 border space-y-2.5">
              <b className="text-xs">Members</b>
              <form onSubmit={(e) => { e.preventDefault(); if (!newMemberName.trim() || members.includes(newMemberName.trim())) return; persist({ ...data, members: [...members, newMemberName.trim()] }); setNewMemberName(''); }} className="flex gap-1.5"><input value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} className="flex-1 border rounded-lg px-2 py-1.5 text-xs" /><button className="px-3 rounded-lg bg-teal-700 text-white text-xs font-bold">+</button></form>
              <div className="flex flex-wrap gap-1.5">{members.map((m) => <span key={m} className="px-2 py-1 rounded-full bg-slate-100 border text-xs">{m} {members.length > 1 && <button onClick={() => persist({ ...data, members: members.filter((i) => i !== m) })} className="text-rose-600 ml-1">×</button>}</span>)}</div>
            </div>
          </section>
        )}
      </main>
      <button onClick={() => openModal('expense')} className="fixed bottom-6 right-6 z-30 w-14 h-14 rounded-full bg-teal-700 text-white text-3xl font-bold shadow-xl">+</button>
      {modalOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-3">
          <form onSubmit={handleSubmit} className="w-full max-w-md bg-white rounded-2xl p-4 shadow-2xl space-y-2.5">
            <div className="flex justify-between"><b className="text-sm">{modalType === 'income' ? t.addIncome : modalType === 'recurring' ? t.addRecurring : t.addExpense}</b><button type="button" onClick={() => setModalOpen(false)}>✕</button></div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.desc} className="w-full border rounded-xl px-3 py-2 text-sm" required />
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t.amount} min="1" className="w-full border rounded-xl px-3 py-2 text-sm" required />
            {modalType !== 'income' && <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-sm bg-white">{categories.map((c) => <option key={c.id} value={c.id}>{lang === 'te' ? c.te : c.en}</option>)}</select>}
            <div className="grid grid-cols-3 gap-2">
              <select value={member} onChange={(e) => setMember(e.target.value)} className="border rounded-xl px-2 py-2 text-xs bg-white">{members.map((m) => <option key={m} value={m}>{m}</option>)}</select>
              {modalType !== 'income' && <select value={mode} onChange={(e) => setMode(e.target.value)} className="border rounded-xl px-2 py-2 text-xs bg-white">{MODES.map((m) => <option key={m} value={m}>{m}</option>)}</select>}
              {modalType !== 'recurring' && <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border rounded-xl px-2 py-2 text-xs" />}
            </div>
            <div className="flex gap-2"><button className="flex-1 py-2 rounded-xl bg-teal-700 text-white text-sm font-bold">{t.save}</button><button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border text-sm">{t.cancel}</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
