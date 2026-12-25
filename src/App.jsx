import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { getFirstName } from './utils/userName';
import AuthPage from './components/AuthPage';
import Dashboard from './components/Dashboard';
import CheckIn, { BLANK_DRAFT } from './components/CheckIn';
import FeelingsWheel from './components/FeelingsWheel';
import Learn from './components/Learn';
import Journal from './components/Journal';
import {
  clearCachedUserState,
  clearJournal,
  deleteCheckIn,
  markLessonDone,
  readCachedUserState,
  saveCheckIn,
  saveQuizResult,
  subscribeJournal,
  subscribeLessons,
  subscribeQuizResults,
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
    const saved = localStorage.getItem('eala-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [theme, setTheme] = useState(getInitialTheme);
  const [accessNotice, setAccessNotice] = useState('');

  const [tab, setTab] = useState(fromHash);
  const [log, setLog] = useState([]);
  const [journalLoading, setJournalLoading] = useState(false);
  const [journalError, setJournalError] = useState('');
  const [draft, setDraft] = useState(BLANK_DRAFT);
  const [done, setDone] = useState({});
  const [quizResults, setQuizResults] = useState({});
  const [selectedLessonId, setSelectedLessonId] = useState('l1');
  const [syncEpoch, setSyncEpoch] = useState(0);
  const logRef = useRef(log);
  logRef.current = log;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('eala-theme', theme);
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
      setUser(nextUser ? { ...nextUser, uid: nextUser.uid, email: nextUser.email, displayName: nextUser.displayName } : null);
      setAuthReady(true);
      if (nextUser) {
        setAccessNotice('');
      } else {
        setLog([]);
        setDraft(BLANK_DRAFT);
        setDone({});
        setQuizResults({});
        setJournalError('');
        setJournalLoading(false);

        const hash = window.location.hash.slice(1);
        if (hash === 'journal') {
          setAccessNotice('Please log in to view your private journal.');
        } else if (hash && hash !== 'dashboard') {
          setAccessNotice('Please log in to continue to your account.');
        }
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user?.uid) return undefined;

    const cached = readCachedUserState(user.uid);
    if (cached.lessons) setDone(cached.lessons);
    if (cached.quizzes) setQuizResults(cached.quizzes);

    if (cached.checkins !== null) {
      setLog(cached.checkins);
      setJournalLoading(false);
    } else {
      setJournalLoading(true);
    }
    setJournalError('');

    const unsubJournal = subscribeJournal(
      user.uid,
      (entries) => {
        setLog(entries);
        setJournalError('');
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

    const unsubQuizzes = subscribeQuizResults(user.uid, (resultsMap) => {
      setQuizResults(resultsMap);
    });

    return () => {
      unsubJournal();
      unsubLessons();
      unsubQuizzes();
    };
  }, [user?.uid, syncEpoch]);

  useEffect(() => {
    const f = () => {
      const next = fromHash();
      if (!auth?.currentUser && next === 'journal') {
        setAccessNotice('Please log in to view your private journal.');
      }
      setTab(next);
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  const go = useCallback((t) => {
    setTab(t);
    try {
      window.history.replaceState(null, '', `#${t}`);
    } catch {
      // ignore history errors
    }
    window.scrollTo(0, 0);
  }, []);

  const handleSave = useCallback(
    async (entry) => {
      if (!user?.uid) throw new Error('Please log in to save entries.');
      const existing = logRef.current.find((x) => x.id === entry.id);
      return await saveCheckIn(user.uid, entry, existing ? existing.at : undefined);
    },
    [user?.uid]
  );

  const handleRemove = useCallback(
    async (id) => {
      if (!user?.uid) throw new Error('Please log in to delete entries.');
      await deleteCheckIn(user.uid, id);
      setDraft((d) => (d.savedId === id ? { ...d, savedId: null, shown: false } : d));
    },
    [user?.uid]
  );

  const handleClear = useCallback(async () => {
    if (!user?.uid) throw new Error('Please log in to clear your journal.');
    await clearJournal(user.uid);
    setDraft(BLANK_DRAFT);
  }, [user?.uid]);

  const handleCompleteQuiz = useCallback(
    async (lessonId, resultPayload) => {
      if (!user?.uid) throw new Error('Please log in to save quiz progress.');
      const saved = await saveQuizResult(
        user.uid,
        lessonId,
        resultPayload,
        quizResults[lessonId]
      );
      setQuizResults((prev) => ({ ...prev, [lessonId]: saved }));

      if (resultPayload.passed && !done[lessonId]) {
        setDone((d) => ({ ...d, [lessonId]: true }));
        await markLessonDone(user.uid, lessonId, Boolean(done[lessonId]));
      }
    },
    [user?.uid, quizResults, done]
  );

  const handleQuickEmotion = useCallback(
    (eid) => {
      setDraft({ ...BLANK_DRAFT, eid });
      go('check-in');
    },
    [go]
  );

  const handleCheckInWithFeeling = useCallback(
    (eid, fname) => {
      setDraft({ ...BLANK_DRAFT, eid, fname });
      go('check-in');
    },
    [go]
  );

  const handleOpenLesson = useCallback(
    (lessonId) => {
      setSelectedLessonId(lessonId);
      go('learn');
    },
    [go]
  );

  const handleOpenCheckInWithNote = useCallback(
    (eid, noteText) => {
      setDraft({ ...BLANK_DRAFT, eid, note: (noteText || '').slice(0, 400) });
      go('check-in');
    },
    [go]
  );

  const handleRetryJournal = useCallback(() => {
    setSyncEpoch((n) => n + 1);
  }, []);

  const handleProfileUpdated = useCallback((updatedUser) => {
    if (!updatedUser) return;
    setUser({
      uid: updatedUser.uid,
      email: updatedUser.email,
      displayName: updatedUser.displayName,
    });
  }, []);

  const handleLogout = useCallback(async () => {
    if (user?.uid) clearCachedUserState(user.uid);
    if (!auth) return;
    await signOut(auth);
    go('dashboard');
  }, [user?.uid, go]);

  if (!authReady) {
    return (
      <div className="auth-shell">
        <div style={{ maxWidth: 420, width: '100%', margin: '0 auto' }}>
          <div className="card" style={{ textAlign: 'center', padding: '2rem 1.25rem' }}>
            <div className="brand-mark" style={{ margin: '0 auto 0.75rem' }}>
              <Leaf size={18} aria-hidden="true" />
            </div>
            <p className="muted" style={{ margin: 0 }}>
              Opening Emotional Awareness Learning App...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthPage
        theme={theme}
        onToggleTheme={toggleTheme}
        accessNotice={accessNotice}
        onProfileUpdated={handleProfileUpdated}
      />
    );
  }

  const displayFirstName = getFirstName(user) || 'Account';
  const userInitial = displayFirstName.charAt(0).toUpperCase();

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
              <div className="brand-text">
                <span className="brand-name">Emotional Awareness Learning App</span>
                <span className="brand-sub">Mindful check-ins &amp; journal</span>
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
                {displayFirstName}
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
            <div className="brand-text">
              <span className="brand-name">Emotional Awareness Learning App</span>
              <span className="brand-sub">{displayFirstName} · Private journal</span>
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
                error={journalError}
                done={done}
                quizResults={quizResults}
                onNavigate={go}
                onQuickEmotion={handleQuickEmotion}
                onSaveMood={handleSave}
                onOpenLesson={handleOpenLesson}
                onOpenCheckInWithNote={handleOpenCheckInWithNote}
                onRetry={handleRetryJournal}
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
            <Learn
              done={done}
              quizResults={quizResults}
              onCompleteQuiz={handleCompleteQuiz}
              selectedLessonId={selectedLessonId}
              onSelectLesson={setSelectedLessonId}
            />
          </div>

          <div
            role="tabpanel"
            id="panel-journal"
            aria-labelledby="sidebar-tab-journal"
            hidden={tab !== 'journal'}
            className="fade"
          >
            <Journal
              user={user}
              log={log}
              loading={journalLoading}
              error={journalError}
              save={handleSave}
              remove={handleRemove}
              clear={handleClear}
              goCheckIn={() => go('check-in')}
              onRequireAuth={handleLogout}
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
