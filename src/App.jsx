import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  BookMarked,
  BookOpen,
  Compass,
  HeartHandshake,
  LayoutDashboard,
  Leaf,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { auth, isFirebaseConfigured } from './firebase';
import AuthPage from './components/AuthPage';
import Dashboard from './components/Dashboard';
import CheckIn, { BLANK_DRAFT } from './components/CheckIn';
import FeelingsWheel from './components/FeelingsWheel';
import Learn from './components/Learn';
import Journal from './components/Journal';
import {
  clearJournal,
  deleteCheckIn,
  markLessonDone,
  saveCheckIn,
  subscribeJournal,
  subscribeLessons,
} from './services/journalService';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', short: 'Home', Icon: LayoutDashboard },
  { id: 'check-in', label: 'Check-In', short: 'Check-In', Icon: HeartHandshake },
  { id: 'wheel', label: 'Feelings Wheel', short: 'Wheel', Icon: Compass },
  { id: 'learn', label: 'Learn', short: 'Learn', Icon: BookOpen },
  { id: 'journal', label: 'Journal', short: 'Journal', Icon: BookMarked },
];

const fromHash = () => {
  const hash = window.location.hash.slice(1);
  return NAV_ITEMS.some((t) => t.id === hash) ? hash : 'dashboard';
};

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('fn-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [theme, setTheme] = useState(getInitialTheme);

  const [tab, setTab] = useState(fromHash);
  const [log, setLog] = useState([]);
  const [journalLoading, setJournalLoading] = useState(false);
  const [journalError, setJournalError] = useState('');
  const [draft, setDraft] = useState(BLANK_DRAFT);
  const [done, setDone] = useState({});

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('fn-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return undefined;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setLog([]);
        setDraft(BLANK_DRAFT);
        setDone({});
        setJournalError('');
        setJournalLoading(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    setJournalLoading(true);
    setJournalError('');

    const unsubJournal = subscribeJournal(
      user.uid,
      (entries) => {
        setLog(entries);
        setJournalLoading(false);
      },
      (err) => {
        setJournalError(err?.message || 'Unable to sync journal entries.');
        setJournalLoading(false);
      }
    );

    const unsubLessons = subscribeLessons(user.uid, (lessonState) => {
      setDone(lessonState);
    });

    return () => {
      unsubJournal();
      unsubLessons();
    };
  }, [user]);

  useEffect(() => {
    const f = () => setTab(fromHash());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  const go = (t) => {
    setTab(t);
    try {
      window.history.replaceState(null, '', `#${t}`);
    } catch {
      // ignore history errors
    }
    window.scrollTo(0, 0);
  };

  const handleSave = async (entry) => {
    if (!user) return;
    const existing = log.find((x) => x.id === entry.id);
    await saveCheckIn(user.uid, entry, existing ? existing.at : undefined);
  };

  const handleRemove = async (id) => {
    if (!user) return;
    await deleteCheckIn(user.uid, id);
    setDraft((d) => (d.savedId === id ? { ...d, savedId: null, shown: false } : d));
  };

  const handleClear = async () => {
    if (!user) return;
    await clearJournal(user.uid);
    setDraft(BLANK_DRAFT);
  };

  const handleMarkLessonDone = async (lessonId) => {
    setDone((d) => ({ ...d, [lessonId]: true }));
    if (user) {
      try {
        await markLessonDone(user.uid, lessonId);
      } catch {
        // local state already updated
      }
    }
  };

  const handleQuickEmotion = (eid) => {
    setDraft({ ...BLANK_DRAFT, eid });
    go('check-in');
  };

  const handleCheckInWithFeeling = (eid, fname) => {
    setDraft({ ...BLANK_DRAFT, eid, fname });
    go('check-in');
  };

  const handleLogout = async () => {
    if (!auth) return;
    await signOut(auth);
    go('dashboard');
  };

  if (!authReady) {
    return (
      <div className="auth-shell">
        <div style={{ maxWidth: 420, width: '100%', margin: '0 auto' }}>
          <div className="card" style={{ textAlign: 'center', padding: '2rem 1.25rem' }}>
            <div className="brand-mark" style={{ margin: '0 auto 0.75rem' }}>
              <Leaf size={18} aria-hidden="true" />
            </div>
            <p className="muted" style={{ margin: 0 }}>
              Opening Feelings, Named...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage theme={theme} onToggleTheme={toggleTheme} />;
  }

  const userInitial = (user.email || 'U').charAt(0).toUpperCase();

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Primary navigation">
        <div>
          <div className="sidebar-brand">
            <div className="brand-lockup">
              <span className="brand-mark" aria-hidden="true">
                <Leaf size={18} />
              </span>
              <div style={{ minWidth: 0 }}>
                <span className="brand-name">Feelings, Named</span>
                <span className="brand-sub">Emotional awareness</span>
              </div>
            </div>
          </div>

          <nav className="sidebar-nav" role="tablist" aria-label="Sections">
            {NAV_ITEMS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`sidebar-tab-${id}`}
                aria-selected={tab === id}
                aria-controls={`panel-${id}`}
                onClick={() => go(id)}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
                {id === 'journal' && log.length > 0 && (
                  <span className="sidebar-badge">{log.length}</span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="user-avatar" aria-hidden="true">
              {userInitial}
            </span>
            <div className="user-meta">
              <span className="user-email" title={user.email || ''}>
                {user.email}
              </span>
              <span className="user-sub">Private account</span>
            </div>
          </div>

          <div className="sidebar-actions">
            <button
              type="button"
              className="btn ghost sm logout-btn"
              onClick={handleLogout}
            >
              <LogOut size={15} aria-hidden="true" />
              Log out
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        {/* Mobile & Tablet Top Bar */}
        <header className="mobile-topbar">
          <div className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">
              <Leaf size={17} />
            </span>
            <div style={{ minWidth: 0 }}>
              <span className="brand-name">Feelings, Named</span>
              <span className="brand-sub">{user.email}</span>
            </div>
          </div>

          <div className="mobile-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={handleLogout}
            >
              <LogOut size={14} aria-hidden="true" />
              Log out
            </button>
          </div>
        </header>

        {/* Tablet Horizontal Pill Nav */}
        <nav className="tablet-nav" role="tablist" aria-label="Sections">
          {NAV_ITEMS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              onClick={() => go(id)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
              {id === 'journal' && log.length > 0 && (
                <span className="sidebar-badge" style={{ marginLeft: 2 }}>
                  {log.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <main className="workspace">
          <div
            role="tabpanel"
            id="panel-dashboard"
            aria-labelledby="sidebar-tab-dashboard"
            hidden={tab !== 'dashboard'}
            className="fade"
          >
            {tab === 'dashboard' && (
              <Dashboard
                user={user}
                log={log}
                loading={journalLoading}
                done={done}
                onNavigate={go}
                onQuickEmotion={handleQuickEmotion}
              />
            )}
          </div>

          <div
            role="tabpanel"
            id="panel-check-in"
            aria-labelledby="sidebar-tab-check-in"
            hidden={tab !== 'check-in'}
            className="fade"
          >
            <CheckIn
              draft={draft}
              setDraft={setDraft}
              save={handleSave}
              goJournal={() => go('journal')}
              goWheel={() => go('wheel')}
            />
          </div>

          <div
            role="tabpanel"
            id="panel-wheel"
            aria-labelledby="sidebar-tab-wheel"
            hidden={tab !== 'wheel'}
            className="fade"
          >
            {tab === 'wheel' && (
              <FeelingsWheel onCheckInWithFeeling={handleCheckInWithFeeling} />
            )}
          </div>

          <div
            role="tabpanel"
            id="panel-learn"
            aria-labelledby="sidebar-tab-learn"
            hidden={tab !== 'learn'}
            className="fade"
          >
            <Learn done={done} markDone={handleMarkLessonDone} />
          </div>

          <div
            role="tabpanel"
            id="panel-journal"
            aria-labelledby="sidebar-tab-journal"
            hidden={tab !== 'journal'}
            className="fade"
          >
            <Journal
              log={log}
              loading={journalLoading}
              error={journalError}
              remove={handleRemove}
              clear={handleClear}
              goCheckIn={() => go('check-in')}
            />
          </div>

          <footer className="app-footer muted">
            For learning and self-reflection. It is not therapy or a diagnosis. Your journal is
            saved privately to your account.
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" role="tablist" aria-label="Mobile sections">
        {NAV_ITEMS.map(({ id, short, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            className="mobile-nav-btn"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => go(id)}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{short}</span>
            {id === 'journal' && log.length > 0 && (
              <span className="nav-count-dot">{log.length}</span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}
