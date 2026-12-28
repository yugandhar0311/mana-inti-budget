import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  watchAuthState,
  loginWithGoogle,
  logoutUser,
  saveCloudData,
  listenCloudData,
} from './firebase';

const STORAGE_KEY = 'mana_inti_budget_v1';
const LANG_KEY = 'mana_inti_budget_lang_v1';

const CATEGORIES = [
  { id: 'Groceries', te: 'కిరాణా / కూరగాయలు', en: 'Groceries', color: '#0d9488' },
  { id: 'Milk', te: 'పాలు', en: 'Milk', color: '#0284c7' },
  { id: 'Bills', te: 'కరెంట్ / గ్యాస్ / బిల్స్', en: 'Bills', color: '#f59e0b' },
  { id: 'Rent', te: 'ఇంటి అద్దె', en: 'Rent', color: '#7c3aed' },
  { id: 'Medical', te: 'మెడిసిన్ / హాస్పిటల్', en: 'Medical', color: '#ef4444' },
  { id: 'Travel', te: 'పెట్రోల్ / ప్రయాణం', en: 'Travel', color: '#10b981' },
  { id: 'Festival', te: 'పండుగలు / ఇతర', en: 'Festival', color: '#ec4899' },
];

const MEMBERS = ['Amma', 'Nanna', 'Nenu', 'Family'];
const MODES = ['UPI', 'Cash', 'Card'];

const DEFAULT_DATA = {
  monthlyBudget: 45000,
  expenses: [
    { id: 1, title: 'Kirana / Groceries', amount: 4200, category: 'Groceries', member: 'Amma', mode: 'UPI', date: '2026-12-20' },
    { id: 2, title: 'Current Bill', amount: 1850, category: 'Bills', member: 'Nanna', mode: 'UPI', date: '2026-12-18' },
    { id: 3, title: 'Paalu (Milk)', amount: 1500, category: 'Milk', member: 'Amma', mode: 'Cash', date: '2026-12-15' },
  ],
};

const T = {
  te: {
    appName: 'మన ఇంటి బడ్జెట్',
    tagline: 'కుటుంబ ఆర్థిక డాష్‌బోర్డ్ • ఆఫ్‌లైన్ + క్లౌడ్ సింక్',
    overview: 'ఓవర్‌వ్యూ',
    expenses: 'ఖర్చులు',
    analytics: 'విశ్లేషణ',
    signIn: 'Gmail లాగిన్',
    signOut: 'లాగ్ అవుట్',
    budget: 'నెలవారీ బడ్జెట్',
    spent: 'మొత్తం ఖర్చు',
    remaining: 'మిగిలిన బ్యాలెన్స్',
    edit: 'మార్చు',
    addTitle: 'కొత్త ఖర్చు నమోదు',
    updateTitle: 'ఖర్చు అప్‌డేట్',
    desc: 'వివరం (ఉదా: కూరగాయలు)',
    amount: 'మొత్తం (₹)',
    save: 'సేవ్ చేయి',
    update: 'అప్‌డేట్ చేయి',
    cancel: 'రద్దు',
    search: 'వెతకండి...',
    all: 'అన్నీ',
    exportCsv: 'CSV',
    catBreakdown: 'విభాగాల వారీగా ఖర్చు',
    memberBreakdown: 'సభ్యుల వారీగా ఖర్చు',
    synced: 'క్లౌడ్ సింక్',
    syncing: 'సింక్ అవుతోంది...',
    offline: 'ఆఫ్‌లైన్ (లోకల్)',
    alertHigh: 'హెచ్చరిక: నెలవారీ బడ్జెట్‌లో 85% దాటింది!',
  },
  en: {
    appName: 'Mana Inti Budget',
    tagline: 'Family Finance Dashboard • Offline + Cloud Sync',
    overview: 'Overview',
    expenses: 'Expenses',
    analytics: 'Analytics',
    signIn: 'Gmail Login',
    signOut: 'Sign out',
    budget: 'Monthly Budget',
    spent: 'Total Spent',
    remaining: 'Remaining Balance',
    edit: 'Edit',
    addTitle: 'Add Expense',
    updateTitle: 'Update Expense',
    desc: 'Description (e.g., Vegetables)',
    amount: 'Amount (₹)',
    save: 'Save Expense',
    update: 'Update Expense',
    cancel: 'Cancel',
    search: 'Search...',
    all: 'All',
    exportCsv: 'CSV',
    catBreakdown: 'Category Breakdown',
    memberBreakdown: 'Member Breakdown',
    synced: 'Cloud Synced',
    syncing: 'Syncing...',
    offline: 'Offline (Local)',
    alertHigh: 'Alert: You have crossed 85% of your monthly budget!',
  },
};

const fmtINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export default function App() {
  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return saved === 'en' || saved === 'te' ? saved : 'te';
    } catch {
      return 'te';
    }
  });

  const [tab, setTab] = useState('overview');
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('offline');

  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_DATA;
    } catch {
      return DEFAULT_DATA;
    }
  });

  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [member, setMember] = useState('Amma');
  const [mode, setMode] = useState('UPI');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('ALL');
  const [filterMember, setFilterMember] = useState('ALL');

  const t = T[lang];

  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {}
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }, [data]);

  useEffect(() => {
    const unsub = watchAuthState((u) => {
      setUser(u || null);
      if (!u) setSyncStatus('offline');
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    setSyncStatus('syncing');
    const unsub = listenCloudData(user.uid, (cloudData) => {
      if (cloudData?.expenses) {
        setData({
          monthlyBudget: cloudData.monthlyBudget ?? 45000,
          expenses: cloudData.expenses,
        });
      }
      setSyncStatus('synced');
    });
    return () => unsub();
  }, [user]);

  const persist = async (nextData) => {
    setData(nextData);
    if (user) {
      setSyncStatus('syncing');
      try {
        await saveCloudData(user.uid, nextData);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('offline');
      }
    }
  };

  const totalSpent = useMemo(
    () => (data.expenses || []).reduce((s, x) => s + Number(x.amount || 0), 0),
    [data.expenses]
  );
  const budget = Number(data.monthlyBudget || 0);
  const remaining = budget - totalSpent;
  const pct = budget > 0 ? Math.min(100, Math.round((totalSpent / budget) * 100)) : 0;

  const byCategory = useMemo(() => {
    const map = {};
    for (const x of data.expenses || []) {
      map[x.category] = (map[x.category] || 0) + Number(x.amount || 0);
    }
    return CATEGORIES.map((c) => ({
      id: c.id,
      name: lang === 'te' ? c.te : c.en,
      value: map[c.id] || 0,
      color: c.color,
    })).filter((d) => d.value > 0);
  }, [data.expenses, lang]);

  const byMember = useMemo(() => {
    const map = {};
    for (const x of data.expenses || []) {
      map[x.member] = (map[x.member] || 0) + Number(x.amount || 0);
    }
    return MEMBERS.map((m) => ({ name: m, amount: map[m] || 0 }));
  }, [data.expenses]);

  const filtered = useMemo(() => {
    return (data.expenses || []).filter((x) => {
      const q = search.trim().toLowerCase();
      const okQ = !q || x.title.toLowerCase().includes(q) || x.category.toLowerCase().includes(q);
      const okC = filterCat === 'ALL' || x.category === filterCat;
      const okM = filterMember === 'ALL' || x.member === filterMember;
      return okQ && okC && okM;
    });
  }, [data.expenses, search, filterCat, filterMember]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || !num || num <= 0) return;

    const expenses = editingId
      ? (data.expenses || []).map((x) =>
          x.id === editingId ? { ...x, title: title.trim(), amount: num, category, member, mode, date } : x
        )
      : [{ id: Date.now(), title: title.trim(), amount: num, category, member, mode, date }, ...(data.expenses || [])];

    await persist({ ...data, expenses });
    setEditingId(null);
    setTitle('');
    setAmount('');
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setTitle(item.title);
    setAmount(String(item.amount));
    setCategory(item.category);
    setMember(item.member);
    setMode(item.mode);
    setDate(item.date || new Date().toISOString().slice(0, 10));
    setTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    await persist({ ...data, expenses: (data.expenses || []).filter((x) => x.id !== id) });
  };

  const handleEditBudget = async () => {
    const val = prompt(t.budget, String(budget));
    if (!val) return;
    const num = Number(val);
    if (!num || num <= 0) return;
    await persist({ ...data, monthlyBudget: num });
  };

  const handleExportCsv = () => {
    const rows = [
      ['Date', 'Title', 'Category', 'Member', 'Mode', 'Amount'],
      ...(data.expenses || []).map((x) => [x.date, x.title, x.category, x.member, x.mode, x.amount]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mana-inti-budget-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogin = async () => {
    try {
      await loginWithGoogle();
    } catch (err) {
      alert(err?.message || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 via-slate-50 to-slate-100 text-slate-900 pb-16">
      <header className="sticky top-0 z-20 bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-700 text-white shadow-md">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">{t.appName}</h1>
            <p className="text-[11px] sm:text-xs text-teal-100">{t.tagline}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/15">
              {syncStatus === 'synced' ? `☁️ ${t.synced}` : syncStatus === 'syncing' ? `⏳ ${t.syncing}` : `💾 ${t.offline}`}
            </span>
            <button onClick={handleExportCsv} className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold">
              {t.exportCsv}
            </button>
            <button
              onClick={() => setLang((prev) => (prev === 'te' ? 'en' : 'te'))}
              className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold"
            >
              {lang === 'te' ? 'EN' : 'తెలుగు'}
            </button>
            {user ? (
              <button onClick={logoutUser} className="px-3 py-1.5 rounded-lg bg-white text-teal-900 text-xs font-bold">
                {t.signOut}
              </button>
            ) : (
              <button onClick={handleLogin} className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold">
                {t.signIn}
              </button>
            )}
          </div>
        </div>

        <nav className="max-w-5xl mx-auto px-4 flex gap-1 border-t border-white/15">
          {[
            ['overview', t.overview],
            ['expenses', `${t.expenses} (${(data.expenses || []).length})`],
            ['analytics', t.analytics],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition ${
                tab === key ? 'border-amber-300 text-white' : 'border-transparent text-teal-100 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-5xl mx-auto px-4 mt-5 space-y-5">
        {pct >= 85 && (
          <div className="bg-amber-50 border border-amber-300 text-amber-900 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold">
            ⚠️ {t.alertHigh}
          </div>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">{t.budget}</p>
              <p className="text-2xl font-extrabold mt-1 text-slate-900">{fmtINR(budget)}</p>
            </div>
            <button onClick={handleEditBudget} className="text-xs font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg">
              {t.edit}
            </button>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{t.spent}</p>
            <p className="text-2xl font-extrabold mt-1 text-rose-600">{fmtINR(totalSpent)}</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{t.remaining}</p>
            <p className={`text-2xl font-extrabold mt-1 ${remaining < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
              {fmtINR(remaining)}
            </p>
          </div>
        </section>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
            <span>{user ? `👤 ${user.email}` : '📱 Guest Mode'}</span>
            <span>{pct}%</span>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-teal-600'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {(tab === 'overview' || tab === 'expenses') && (
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-sm space-y-3.5">
            <h2 className="text-sm sm:text-base font-bold text-slate-800">
              {editingId ? t.updateTitle : t.addTitle}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder={t.desc}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              />
              <input
                type="number"
                placeholder={t.amount}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="1"
                className="border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white">
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'te' ? c.te : c.en}
                  </option>
                ))}
              </select>
              <select value={member} onChange={(e) => setMember(e.target.value)} className="border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white">
                {MEMBERS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white">
                {MODES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm shadow-sm">
                {editingId ? t.update : t.save}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setTitle('');
                    setAmount('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  {t.cancel}
                </button>
              )}
            </div>
          </form>
        )}

        {tab === 'overview' && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
              <h3 className="font-bold text-sm text-slate-800">{t.catBreakdown}</h3>
              <div className="space-y-2.5">
                {byCategory.map((c) => {
                  const p = totalSpent > 0 ? Math.round((c.value / totalSpent) * 100) : 0;
                  return (
                    <div key={c.id} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span>{c.name}</span>
                        <span className="font-bold">{fmtINR(c.value)} ({p}%)</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${p}%`, backgroundColor: c.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
              <h3 className="font-bold text-sm text-slate-800">{t.memberBreakdown}</h3>
              <div className="grid grid-cols-2 gap-2.5">
                {byMember.map((m) => (
                  <div key={m.name} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                    <p className="text-xs text-slate-500 font-medium">{m.name}</p>
                    <p className="text-base font-extrabold text-slate-900 mt-0.5">{fmtINR(m.amount)}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {(tab === 'overview' || tab === 'expenses') && (
          <section className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base text-slate-800">{t.expenses}</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder={t.search}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white">
                  <option value="ALL">{t.all}</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{lang === 'te' ? c.te : c.en}</option>
                  ))}
                </select>
                <select value={filterMember} onChange={(e) => setFilterMember(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white">
                  <option value="ALL">{t.all}</option>
                  {MEMBERS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500">
                      {item.category} • {item.member} • {item.mode} • {item.date}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-sm text-slate-900">{fmtINR(item.amount)}</span>
                    <button onClick={() => handleEdit(item)} className="text-xs font-semibold text-teal-700 hover:underline">
                      {t.edit}
                    </button>
                    <button onClick={() => handleDelete(item.id)} className="text-xs font-semibold text-rose-600 hover:underline">
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === 'analytics' && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
              <h3 className="font-bold text-sm mb-3">{t.catBreakdown}</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={48} outerRadius={82} paddingAngle={3}>
                      {byCategory.map((d) => (
                        <Cell key={d.id} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => fmtINR(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm">
              <h3 className="font-bold text-sm mb-3">{t.memberBreakdown}</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byMember}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(v) => fmtINR(v)} />
                    <Bar dataKey="amount" fill="#0d9488" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
