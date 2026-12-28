import React, { useEffect, useMemo, useState } from 'react';
import {
  watchAuthState,
  loginWithGoogle,
  logoutUser,
  saveCloudData,
  listenCloudData,
} from './firebase';

const STORAGE_KEY = 'mana_inti_budget_v3';
const LANG_KEY = 'mana_inti_budget_lang_v1';
const THEME_KEY = 'mana_inti_budget_theme_v1';

const MODES = ['UPI', 'Cash', 'Bank Transfer', 'Credit Card', 'Debit Card'];
const DEFAULT_MEMBERS = ['Amma', 'Nanna', 'Nenu', 'Family'];
const DEFAULT_CATEGORIES = [
  { id: 'Groceries', te: 'కిరాణా', en: 'Groceries', color: '#0d9488', limit: 8000 },
  { id: 'Milk', te: 'పాలు', en: 'Milk', color: '#0284c7', limit: 2500 },
  { id: 'Bills', te: 'బిల్స్', en: 'Bills', color: '#f59e0b', limit: 4000 },
  { id: 'Rent', te: 'అద్దె', en: 'Rent', color: '#7c3aed', limit: 15000 },
  { id: 'Medical', te: 'మెడిసిన్', en: 'Medical', color: '#ef4444', limit: 3000 },
  { id: 'Travel', te: 'ప్రయాణం', en: 'Travel', color: '#10b981', limit: 4000 },
  { id: 'Festival', te: 'పండుగలు', en: 'Festival', color: '#ec4899', limit: 5000 },
];

const currentMonthStr = () => new Date().toISOString().slice(0, 7);
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const SEED = {
  monthlyBudget: 45000,
  categories: DEFAULT_CATEGORIES,
  members: DEFAULT_MEMBERS,
  transactions: [
    { id: 1, type: 'expense', title: 'Kirana & Vegetables', amount: 2450, category: 'Groceries', member: 'Amma', mode: 'UPI', date: '2026-12-26', note: 'Weekly stock' },
    { id: 2, type: 'expense', title: 'Paalu (Milk)', amount: 1500, category: 'Milk', member: 'Amma', mode: 'Cash', date: '2026-12-20', note: 'Monthly' },
    { id: 3, type: 'expense', title: 'Current Bill', amount: 1850, category: 'Bills', member: 'Nanna', mode: 'UPI', date: '2026-12-18', note: '' },
    { id: 4, type: 'income', title: 'Salary', amount: 65000, category: 'Bills', member: 'Nanna', mode: 'Bank Transfer', date: '2026-12-01', note: 'Monthly' },
    { id: 5, type: 'expense', title: 'Supermarket', amount: 3600, category: 'Groceries', member: 'Nenu', mode: 'Debit Card', date: '2026-11-22', note: '' },
  ],
  recurring: [
    { id: 11, title: 'Inti Rent', amount: 12000, category: 'Rent', member: 'Nanna', mode: 'Bank Transfer' },
    { id: 12, title: 'Paalu', amount: 1500, category: 'Milk', member: 'Amma', mode: 'Cash' },
  ],
  goals: [
    { id: 21, name: 'Emergency Fund', target: 100000, saved: 35000 },
    { id: 22, name: 'Festival / Gold', target: 50000, saved: 18000 },
  ],
};

const T = {
  te: {
    app: 'మన ఇంటి బడ్జెట్', home: 'హోమ్', history: 'లావాదేవీలు', analytics: 'విశ్లేషణ',
    goals: 'లక్ష్యాలు', settings: 'సెట్టింగ్స్', income: 'ఆదాయం', budget: 'బడ్జెట్',
    spent: 'ఖర్చు', savings: 'పొదుపు', recent: 'ఇటీవలివి', viewAll: 'అన్నీ చూడండి',
    add: 'జోడించు', expense: 'ఖర్చు', title: 'వివరం', amount: 'మొత్తం (₹)',
    note: 'నోట్ (ఐచ్ఛికం)', save: 'సేవ్', cancel: 'రద్దు', recurring: 'నెలవారీ ఫిక్స్‌డ్',
    addMonth: 'జోడించు', exportJson: 'JSON బ్యాకప్', importJson: 'రీస్టోర్',
    login: 'Gmail లాగిన్', logout: 'లాగ్ అవుట్',
  },
  en: {
    app: 'Mana Inti Budget', home: 'Home', history: 'History', analytics: 'Analytics',
    goals: 'Goals', settings: 'Settings', income: 'Income', budget: 'Budget',
    spent: 'Spent', savings: 'Savings', recent: 'Recent', viewAll: 'View All',
    add: 'Add', expense: 'Expense', title: 'Title', amount: 'Amount (₹)',
    note: 'Note (optional)', save: 'Save', cancel: 'Cancel', recurring: 'Recurring Bills',
    addMonth: 'Add', exportJson: 'JSON Backup', importJson: 'Restore',
    login: 'Gmail Login', logout: 'Logout',
  },
};

function TrashIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}
export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem(LANG_KEY) || 'te');
  const [dark, setDark] = useState(() => localStorage.getItem(THEME_KEY) === 'dark');
  const [tab, setTab] = useState('home');
  const [month, setMonth] = useState(currentMonthStr);
  const [user, setUser] = useState(null);
  const [syncState, setSyncState] = useState('offline');
  const [data, setData] = useState(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? { ...SEED, ...JSON.parse(raw) } : SEED; } catch { return SEED; }
  });
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ type: 'expense', title: '', amount: '', category: 'Groceries', member: 'Amma', mode: 'UPI', date: todayStr(), note: '' });
  const t = T[lang] || T.en;
  const categories = data.categories?.length ? data.categories : DEFAULT_CATEGORIES;
  const members = data.members?.length ? data.members : DEFAULT_MEMBERS;
  useEffect(() => { try { localStorage.setItem(LANG_KEY, lang); } catch {} }, [lang]);
  useEffect(() => { try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch {} }, [dark]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {} }, [data]);
  useEffect(() => { const u = watchAuthState((usr) => { setUser(usr || null); if (!usr) setSyncState('offline'); }); return () => u(); }, []);
  useEffect(() => {
    if (!user) return;
    setSyncState('syncing');
    const u = listenCloudData(user.uid, (c) => {
      if (c) setData((p) => ({ ...p, monthlyBudget: c.monthlyBudget ?? p.monthlyBudget, transactions: c.transactions ?? p.transactions, recurring: c.recurring ?? p.recurring, goals: c.goals ?? p.goals, categories: c.categories?.length ? c.categories : p.categories, members: c.members?.length ? c.members : p.members }));
      setSyncState('synced');
    });
    return () => u();
  }, [user]);
  const persist = async (next) => { setData(next); if (user) { setSyncState('syncing'); try { await saveCloudData(user.uid, next); setSyncState('synced'); } catch { setSyncState('offline'); } } };
  const monthTx = useMemo(() => (data.transactions || []).filter((x) => (x.date || '').startsWith(month)), [data.transactions, month]);
  const totalIncome = useMemo(() => monthTx.filter((x) => x.type === 'income').reduce((s, x) => s + Number(x.amount || 0), 0), [monthTx]);
  const totalExpense = useMemo(() => monthTx.filter((x) => x.type !== 'income').reduce((s, x) => s + Number(x.amount || 0), 0), [monthTx]);
  const budget = Number(data.monthlyBudget || 0);
  const pct = budget > 0 ? Math.min(100, Math.round((totalExpense / budget) * 100)) : 0;
  const savings = totalIncome - totalExpense;
  const catTotals = useMemo(() => { const m = {}; for (const x of monthTx) if (x.type !== 'income') m[x.category] = (m[x.category] || 0) + Number(x.amount || 0); return categories.map((c) => ({ ...c, spent: m[c.id] || 0, label: lang === 'te' ? c.te : c.en })); }, [monthTx, categories, lang]);
  const memberTotals = useMemo(() => { const m = {}; for (const x of monthTx) if (x.type !== 'income') m[x.member] = (m[x.member] || 0) + Number(x.amount || 0); return members.map((mb) => ({ name: mb, amount: m[mb] || 0 })); }, [monthTx, members]);
  const filteredTx = useMemo(() => monthTx.filter((x) => (typeFilter === 'all' || x.type === typeFilter) && (!search.trim() || x.title.toLowerCase().includes(search.trim().toLowerCase()) || (x.note || '').toLowerCase().includes(search.trim().toLowerCase()))), [monthTx, typeFilter, search]);
  const openAdd = (tx = null) => { setEditId(tx ? tx.id : null); setForm(tx ? { type: tx.type || 'expense', title: tx.title, amount: String(tx.amount), category: tx.category || categories[0]?.id || 'Groceries', member: tx.member || members[0] || 'Amma', mode: tx.mode || 'UPI', date: tx.date || todayStr(), note: tx.note || '' } : { type: 'expense', title: '', amount: '', category: categories[0]?.id || 'Groceries', member: members[0] || 'Amma', mode: 'UPI', date: todayStr().startsWith(month) ? todayStr() : `${month}-01`, note: '' }); setModalOpen(true); };
  const submitForm = async (e) => { e.preventDefault(); const n = Number(form.amount); if (!form.title.trim() || !n || n <= 0) return; const entry = { id: editId || Date.now(), type: form.type, title: form.title.trim(), amount: n, category: form.category, member: form.member, mode: form.mode, date: form.date, note: form.note.trim() }; await persist({ ...data, transactions: editId ? (data.transactions || []).map((x) => (x.id === editId ? entry : x)) : [entry, ...(data.transactions || [])] }); setModalOpen(false); };
  const deleteTx = async (id) => persist({ ...data, transactions: (data.transactions || []).filter((x) => x.id !== id) });
  const addRecurringToMonth = async (r) => persist({ ...data, transactions: [{ id: Date.now(), type: 'expense', title: r.title, amount: Number(r.amount), category: r.category, member: r.member, mode: r.mode || 'UPI', date: `${month}-01`, note: 'Recurring' }, ...(data.transactions || [])] });
  const exportBackup = () => { const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = `mana-inti-budget-backup-${month}.json`; a.click(); URL.revokeObjectURL(u); };
  const importBackup = async (e) => { const f = e.target.files?.[0]; if (!f) return; try { await persist({ ...SEED, ...JSON.parse(await f.text()) }); } catch { alert('Invalid JSON file'); } };
  const surface = dark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
  const muted = dark ? 'text-slate-400' : 'text-slate-500';
  return (
    <div className={`min-h-screen pb-28 ${dark ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'}`}>
      <header className="sticky top-0 z-20 bg-gradient-to-r from-teal-800 to-emerald-700 text-white shadow">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <h1 className="font-bold text-base sm:text-lg">{t.app}</h1>
            <p className="text-[11px] text-teal-100">{user ? user.email : 'Guest'} • {syncState}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value || currentMonthStr())} className="bg-white/15 text-xs rounded-lg px-2 py-1 border border-white/25" />
            <button onClick={() => setLang(lang === 'te' ? 'en' : 'te')} className="px-2 py-1 rounded-lg bg-white/15 text-xs font-semibold">{lang === 'te' ? 'EN' : 'తెలుగు'}</button>
            <button onClick={() => setDark(!dark)} className="px-2 py-1 rounded-lg bg-white/15 text-xs font-semibold">{dark ? '☀' : '🌙'}</button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {tab === 'home' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className={`p-4 rounded-2xl border ${surface}`}><p className={`text-xs ${muted}`}>{t.income}</p><p className="text-xl font-extrabold text-emerald-500 mt-1">{fmtINR(totalIncome)}</p></div>
              <div className={`p-4 rounded-2xl border ${surface}`}><p className={`text-xs ${muted}`}>{t.budget}</p><p className="text-xl font-extrabold mt-1">{fmtINR(budget)}</p></div>
              <div className={`p-4 rounded-2xl border ${surface}`}><p className={`text-xs ${muted}`}>{t.spent}</p><p className="text-xl font-extrabold text-rose-500 mt-1">{fmtINR(totalExpense)}</p></div>
              <div className={`p-4 rounded-2xl border ${surface}`}><p className={`text-xs ${muted}`}>{t.savings}</p><p className={`text-xl font-extrabold mt-1 ${savings < 0 ? 'text-rose-500' : 'text-teal-500'}`}>{fmtINR(savings)}</p></div>
            </div>
            <div className={`p-4 rounded-2xl border ${surface}`}>
              <div className="flex justify-between text-xs font-semibold mb-1.5"><span>{month} Budget</span><span>{pct}%</span></div>
              <div className={`h-2.5 rounded-full overflow-hidden ${dark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                <div className={`h-full ${pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-teal-600'}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
            <div className={`p-4 rounded-2xl border space-y-2.5 ${surface}`}>
              <div className="flex justify-between items-center"><h2 className="font-bold text-sm">{t.recent}</h2><button onClick={() => setTab('history')} className="text-xs font-bold text-teal-600">{t.viewAll} →</button></div>
              {monthTx.slice(0, 4).map((x) => (
                <div key={x.id} className="flex justify-between items-center text-sm py-1.5 border-t border-slate-200/20">
                  <div><p className="font-semibold">{x.title}</p><p className={`text-xs ${muted}`}>{x.category} • {x.member} • {x.mode}</p></div>
                  <span className={`font-bold ${x.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}`}>{x.type === 'income' ? '+' : '-'}{fmtINR(x.amount)}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'history' && (
          <div className={`p-4 rounded-2xl border space-y-3 ${surface}`}>
            <div className="flex flex-wrap gap-2">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." className="flex-1 min-w-[140px] border rounded-xl px-3 py-2 text-sm bg-transparent" />
              {['all', 'expense', 'income'].map((k) => <button key={k} onClick={() => setTypeFilter(k)} className={`px-3 py-2 rounded-xl text-xs font-bold capitalize ${typeFilter === k ? 'bg-teal-700 text-white' : 'border'}`}>{k}</button>)}
            </div>
            <div className="divide-y divide-slate-200/20">
              {filteredTx.map((x) => (
                <div key={x.id} className="py-3 flex justify-between items-center gap-2">
                  <div><p className="font-bold text-sm">{x.title}</p><p className={`text-xs ${muted}`}>{x.date} • {x.category} • {x.member} • {x.mode}</p></div>
                  <div className="flex items-center gap-2">
                    <b className={x.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}>{x.type === 'income' ? '+' : '-'}{fmtINR(x.amount)}</b>
                    <button onClick={() => openAdd(x)} className="text-xs text-teal-600 font-semibold">Edit</button>
                    <button type="button" onClick={() => deleteTx(x.id)} aria-label="Delete" className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"><TrashIcon /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'analytics' && (
          <div className="space-y-4">
            <div className={`p-4 rounded-2xl border space-y-3 ${surface}`}>
              <h2 className="font-bold text-sm">{t.budget} vs {t.spent}</h2>
              {catTotals.map((c) => {
                const p = c.limit > 0 ? Math.min(100, Math.round((c.spent / c.limit) * 100)) : 0;
                return (
                  <div key={c.id} className="space-y-1">
                    <div className="flex justify-between text-xs"><span>{c.label}</span><b>{fmtINR(c.spent)} / {fmtINR(c.limit)}</b></div>
                    <div className={`h-2 rounded-full overflow-hidden ${dark ? 'bg-slate-800' : 'bg-slate-200'}`}><div className="h-full" style={{ width: `${p}%`, backgroundColor: c.color }} /></div>
                  </div>
                );
              })}
            </div>
            <div className={`p-4 rounded-2xl border space-y-2 ${surface}`}>
              <h2 className="font-bold text-sm">Members</h2>
              {memberTotals.map((m) => <div key={m.name} className="flex justify-between text-sm py-1"><span>{m.name}</span><b>{fmtINR(m.amount)}</b></div>)}
            </div>
          </div>
        )}

        {tab === 'goals' && (
          <div className="space-y-4">
            <div className={`p-4 rounded-2xl border space-y-3 ${surface}`}>
              <h2 className="font-bold text-sm">{t.goals}</h2>
              {(data.goals || []).map((g) => {
                const p = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
                return (
                  <div key={g.id} className="p-3 rounded-xl border border-slate-200/20 space-y-1.5">
                    <div className="flex justify-between text-sm font-bold"><span>{g.name}</span><span>{p}%</span></div>
                    <p className={`text-xs ${muted}`}>{fmtINR(g.saved)} / {fmtINR(g.target)}</p>
                    <div className={`h-2 rounded-full overflow-hidden ${dark ? 'bg-slate-800' : 'bg-slate-200'}`}><div className="h-full bg-emerald-500" style={{ width: `${p}%` }} /></div>
                  </div>
                );
              })}
            </div>
            <div className={`p-4 rounded-2xl border space-y-2 ${surface}`}>
              <h2 className="font-bold text-sm">{t.recurring}</h2>
              {(data.recurring || []).map((r) => (
                <div key={r.id} className="flex justify-between items-center text-sm py-1.5">
                  <div><p className="font-semibold">{r.title}</p><p className={`text-xs ${muted}`}>{fmtINR(r.amount)} • {r.member}</p></div>
                  <button onClick={() => addRecurringToMonth(r)} className="px-3 py-1 rounded-lg bg-teal-700 text-white text-xs font-semibold">{t.addMonth}</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div className={`p-4 rounded-2xl border space-y-4 ${surface}`}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{t.budget}</span>
              <button onClick={() => { const n = Number(prompt(t.budget, String(budget))); if (n > 0) persist({ ...data, monthlyBudget: n }); }} className="px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold">{fmtINR(budget)}</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {user ? <button onClick={logoutUser} className="px-4 py-2 rounded-xl border text-xs font-bold">{t.logout}</button>
                : <button onClick={() => loginWithGoogle().catch((e) => alert(e?.message))} className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold">{t.login}</button>}
              <button onClick={exportBackup} className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold">{t.exportJson}</button>
              <label className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer">{t.importJson}<input type="file" accept="application/json" onChange={importBackup} className="hidden" /></label>
            </div>
          </div>
        )}
      </main>

      <nav className={`fixed bottom-0 inset-x-0 z-30 border-t ${surface}`}>
        <div className="max-w-3xl mx-auto grid grid-cols-6 items-center py-1.5 text-[10px] font-semibold">
          <button onClick={() => setTab('home')} className={tab === 'home' ? 'text-teal-600' : muted}>{t.home}</button>
          <button onClick={() => setTab('history')} className={tab === 'history' ? 'text-teal-600' : muted}>{t.history}</button>
          <button onClick={() => setTab('analytics')} className={tab === 'analytics' ? 'text-teal-600' : muted}>{t.analytics}</button>
          <button onClick={() => openAdd()} className="mx-auto -mt-5 w-11 h-11 rounded-full bg-teal-700 text-white text-2xl font-bold shadow-lg flex items-center justify-center">+</button>
          <button onClick={() => setTab('goals')} className={tab === 'goals' ? 'text-teal-600' : muted}>{t.goals}</button>
          <button onClick={() => setTab('settings')} className={tab === 'settings' ? 'text-teal-600' : muted}>{t.settings}</button>
        </div>
      </nav>

      {modalOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-3">
          <form onSubmit={submitForm} className={`w-full max-w-md rounded-2xl p-4 border space-y-2.5 ${surface}`}>
            <div className="flex gap-2">
              {['expense', 'income'].map((tp) => <button type="button" key={tp} onClick={() => setForm({ ...form, type: tp })} className={`flex-1 py-2 rounded-xl text-xs font-bold ${form.type === tp ? 'bg-teal-700 text-white' : 'border'}`}>{tp === 'income' ? t.income : t.expense}</button>)}
            </div>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t.title} className="w-full border rounded-xl px-3 py-2 text-sm bg-transparent" required />
            <input type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder={t.amount} className="w-full border rounded-xl px-3 py-2 text-sm bg-transparent" required />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="border rounded-xl px-2 py-2 text-xs bg-transparent">{categories.map((c) => <option key={c.id} value={c.id}>{lang === 'te' ? c.te : c.en}</option>)}</select>
              <select value={form.member} onChange={(e) => setForm({ ...form, member: e.target.value })} className="border rounded-xl px-2 py-2 text-xs bg-transparent">{members.map((m) => <option key={m} value={m}>{m}</option>)}</select>
              <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="border rounded-xl px-2 py-2 text-xs bg-transparent">{MODES.map((m) => <option key={m} value={m}>{m}</option>)}</select>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="border rounded-xl px-2 py-2 text-xs bg-transparent" />
            </div>
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={t.note} className="w-full border rounded-xl px-3 py-2 text-sm bg-transparent" />
            <div className="flex gap-2 pt-1">
              <button className="flex-1 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-bold">{t.save}</button>
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2.5 rounded-xl border text-sm">{t.cancel}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
