import React, { useEffect, useMemo, useState } from 'react';
import {
  watchAuthState,
  loginWithGoogle,
  logoutUser,
  saveCloudData,
  listenCloudData,
} from './firebase';

const STORAGE_KEY = 'mana_inti_budget_v1';
const LANG_KEY = 'mana_inti_budget_lang_v1';

const DEFAULT_DATA = {
  monthlyBudget: 45000,
  expenses: [
    { id: 1, title: 'Kirana / Groceries', amount: 4200, category: 'Groceries', member: 'Amma', mode: 'UPI', date: '2026-12-20' },
    { id: 2, title: 'Current Bill', amount: 1850, category: 'Bills', member: 'Nanna', mode: 'UPI', date: '2026-12-18' },
    { id: 3, title: 'Paalu (Milk)', amount: 1500, category: 'Milk', member: 'Amma', mode: 'Cash', date: '2026-12-15' },
  ],
};

const LABELS = {
  te: {
    title: 'మన ఇంటి బడ్జెట్',
    subtitle: 'కుటుంబ ఖర్చులు • ఆఫ్‌లైన్ + గూగుల్ క్లౌడ్ సింక్',
    signIn: 'Gmail తో లాగిన్',
    signOut: 'లాగ్ అవుట్',
    budget: 'నెలవారీ బడ్జెట్',
    spent: 'ఖర్చు అయినది',
    remaining: 'మిగిలింది',
    addExpense: 'ఖర్చు జోడించండి',
    desc: 'వివరం (ఉదా: కూరగాయలు)',
    amount: 'మొత్తం (₹)',
    category: 'విభాగం',
    member: 'సభ్యుడు',
    mode: 'చెల్లింపు విధానం',
    save: 'సేవ్ చేయి',
    recent: 'ఇటీవలి ఖర్చులు',
    cloudSynced: 'క్లౌడ్ సింక్ అయింది',
    localOnly: 'లోకల్ స్టోరేజ్ (ఆఫ్‌లైన్)',
    syncing: 'సింక్ అవుతోంది...',
  },
  en: {
    title: 'Mana Inti Budget',
    subtitle: 'Family Expenses • Offline + Google Cloud Sync',
    signIn: 'Sign in with Gmail',
    signOut: 'Sign out',
    budget: 'Monthly Budget',
    spent: 'Total Spent',
    remaining: 'Remaining',
    addExpense: 'Add Expense',
    desc: 'Description (e.g., Vegetables)',
    amount: 'Amount (₹)',
    category: 'Category',
    member: 'Member',
    mode: 'Payment Mode',
    save: 'Save Expense',
    recent: 'Recent Expenses',
    cloudSynced: 'Cloud Synced',
    localOnly: 'Local Storage (Offline)',
    syncing: 'Syncing...',
  },
};

export default function App() {
  const [lang, setLang] = useState(() => {
  try {
    const savedLang = localStorage.getItem(LANG_KEY);
    return savedLang === 'en' || savedLang === 'te' ? savedLang : 'te';
  } catch {
    return 'te';
  }
});
  
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('local');
  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_DATA;
    } catch {
      return DEFAULT_DATA;
    }
  });

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [member, setMember] = useState('Amma');
  const [mode, setMode] = useState('UPI');

  const t = LABELS[lang];

  // Persist locally always (offline-first)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [data]);

  // Auth watcher
  useEffect(() => {
    const unsub = watchAuthState((u) => {
      setUser(u || null);
      if (!u) setSyncStatus('local');
    });
    return () => unsub();
  }, []);

  // Firestore live sync when logged in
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
useEffect(() => {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {}
}, [lang]);
  
  const totalSpent = useMemo(
    () => (data.expenses || []).reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [data.expenses]
  );
  const remaining = Number(data.monthlyBudget || 0) - totalSpent;

  const handleAddExpense = async (e) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!title.trim() || !numAmount || numAmount <= 0) return;

    const newItem = {
      id: Date.now(),
      title: title.trim(),
      amount: numAmount,
      category,
      member,
      mode,
      date: new Date().toISOString().slice(0, 10),
    };

    const nextData = {
      ...data,
      expenses: [newItem, ...(data.expenses || [])],
    };

    setData(nextData);
    setTitle('');
    setAmount('');

    if (user) {
      setSyncStatus('syncing');
      try {
        await saveCloudData(user.uid, nextData);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('local');
      }
    }
  };

  const handleDelete = async (id) => {
    const nextData = {
      ...data,
      expenses: (data.expenses || []).filter((x) => x.id !== id),
    };
    setData(nextData);
    if (user) {
      setSyncStatus('syncing');
      try {
        await saveCloudData(user.uid, nextData);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('local');
      }
    }
  };

  const handleLogin = async () => {
    try {
      await loginWithGoogle();
    } catch (err) {
      alert(err?.message || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12">
      <header className="bg-teal-700 text-white px-4 py-4 shadow">
        <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{t.title}</h1>
            <p className="text-xs text-teal-100">{t.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === 'te' ? 'en' : 'te')}
              className="px-3 py-1.5 rounded-lg bg-teal-800 hover:bg-teal-900 text-xs font-semibold"
            >
              {lang === 'te' ? 'English' : 'తెలుగు'}
            </button>
            {user ? (
              <button
                onClick={logoutUser}
                className="px-3 py-1.5 rounded-lg bg-white text-teal-800 text-xs font-semibold"
              >
                {t.signOut}
              </button>
            ) : (
              <button
                onClick={handleLogin}
                className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold"
              >
                {t.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 mt-5 space-y-5">
        <div className="flex items-center justify-between text-xs bg-white border rounded-xl px-3 py-2">
          <span className="font-medium text-slate-600">
            {user ? `👤 ${user.email}` : '📱 Guest / Offline'}
          </span>
          <span className="font-semibold text-teal-700">
            {syncStatus === 'synced'
              ? `☁️ ${t.cloudSynced}`
              : syncStatus === 'syncing'
              ? `⏳ ${t.syncing}`
              : `💾 ${t.localOnly}`}
          </span>
        </div>

        <section className="grid grid-cols-3 gap-3">
          <div className="bg-white p-3.5 rounded-2xl border shadow-sm">
            <p className="text-xs text-slate-500">{t.budget}</p>
            <p className="text-lg font-bold mt-1">₹{Number(data.monthlyBudget).toLocaleString('en-IN')}</p>
          </div>
          <div className="bg-white p-3.5 rounded-2xl border shadow-sm">
            <p className="text-xs text-slate-500">{t.spent}</p>
            <p className="text-lg font-bold text-rose-600 mt-1">₹{totalSpent.toLocaleString('en-IN')}</p>
          </div>
          <div className="bg-white p-3.5 rounded-2xl border shadow-sm">
            <p className="text-xs text-slate-500">{t.remaining}</p>
            <p className={`text-lg font-bold mt-1 ${remaining < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
              ₹{remaining.toLocaleString('en-IN')}
            </p>
          </div>
        </section>

        <form onSubmit={handleAddExpense} className="bg-white p-4 rounded-2xl border shadow-sm space-y-3">
          <h2 className="font-bold text-base">{t.addExpense}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder={t.desc}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="border rounded-xl px-3 py-2 text-sm"
              required
            />
            <input
              type="number"
              placeholder={t.amount}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="border rounded-xl px-3 py-2 text-sm"
              min="1"
              required
            />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="border rounded-xl px-3 py-2 text-sm">
              <option value="Groceries">Kirana / Groceries</option>
              <option value="Milk">Paalu / Milk</option>
              <option value="Bills">Current / Gas / Bills</option>
              <option value="Rent">Inti Rent</option>
              <option value="Medical">Medicines</option>
              <option value="Travel">Petrol / Travel</option>
              <option value="Festival">Festivals</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select value={member} onChange={(e) => setMember(e.target.value)} className="border rounded-xl px-2 py-2 text-sm">
                <option value="Amma">Amma</option>
                <option value="Nanna">Nanna</option>
                <option value="Nenu">Nenu</option>
                <option value="Family">Family</option>
              </select>
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="border rounded-xl px-2 py-2 text-sm">
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm"
          >
            {t.save}
          </button>
        </form>

        <section className="bg-white p-4 rounded-2xl border shadow-sm space-y-3">
          <h2 className="font-bold text-base">{t.recent}</h2>
          <div className="divide-y">
            {(data.expenses || []).map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm">{item.title}</p>
                  <p className="text-xs text-slate-500">
                    {item.category} • {item.member} • {item.mode} • {item.date}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-sm">₹{Number(item.amount).toLocaleString('en-IN')}</span>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
