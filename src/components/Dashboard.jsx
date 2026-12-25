import React, { memo, useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  Check,
  Clock,
  Compass,
  HeartHandshake,
  Sparkles,
  Sun,
} from 'lucide-react';
import { EMOTIONS, WELLNESS_QUOTES, getEmotionMeta } from '../data/emotions';
import { LESSONS } from './Learn';
import { getFirstName } from '../utils/userName';
import Glyph from './Glyph';
import EmotionAnalyzer from './EmotionAnalyzer';
import WeeklyMoodChart from './WeeklyMoodChart';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getDailyQuote() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now - start) / 86400000);
  return WELLNESS_QUOTES[dayOfYear % WELLNESS_QUOTES.length];
}

function formatShortTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatActivityTime(ts) {
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const Dashboard = memo(function Dashboard({
  user,
  log,
  loading,
  error,
  done,
  quizResults = {},
  onNavigate,
  onQuickEmotion,
  onSaveMood,
  onOpenLesson,
  onOpenCheckInWithNote,
  onRetry,
}) {
  const quote = getDailyQuote();
  const firstName = getFirstName(user);

  const { todayEntries, latestToday, latestTodayEmotion, cores, topEmotion, avgIntensity } =
    useMemo(() => {
      const todayStr = new Date().toDateString();
      const todayList = log.filter((x) => new Date(x.at).toDateString() === todayStr);
      const latest = todayList[0] || null;
      const latestMeta = latest ? getEmotionMeta(latest.eid) : null;

      const coreCounts = Object.entries(
        log.reduce((acc, item) => {
          acc[item.eid] = (acc[item.eid] || 0) + 1;
          return acc;
        }, {})
      ).sort((a, b) => b[1] - a[1]);

      const top = coreCounts.length ? getEmotionMeta(coreCounts[0][0]) : null;
      const avg = log.length
        ? (log.reduce((sum, x) => sum + x.level, 0) / log.length).toFixed(1)
        : '—';

      return {
        todayEntries: todayList,
        latestToday: latest,
        latestTodayEmotion: latestMeta,
        cores: coreCounts,
        topEmotion: top,
        avgIntensity: avg,
      };
    }, [log]);

  const totalLessons = LESSONS.length;
  const completedIds = useMemo(
    () =>
      new Set(
        LESSONS.filter((l) => Boolean(done[l.id] || quizResults?.[l.id]?.passed)).map((l) => l.id)
      ),
    [done, quizResults]
  );
  const completedLessons = completedIds.size;
  const remainingLessons = Math.max(0, totalLessons - completedLessons);
  const progressRawPct = totalLessons ? (completedLessons / totalLessons) * 100 : 0;
  const progressLabel = Number.isInteger(progressRawPct)
    ? String(progressRawPct)
    : progressRawPct.toFixed(1);

  const nextLesson = LESSONS.find((l) => !completedIds.has(l.id)) || LESSONS[0];

  // Build real recent learning & emotional awareness activities from Firestore
  const recentActivities = useMemo(() => {
    const items = [];

    LESSONS.forEach((lesson) => {
      const q = quizResults?.[lesson.id];
      if (q && q.updatedAt) {
        items.push({
          id: `quiz-${lesson.id}`,
          type: 'quiz',
          title: `${lesson.title} Quiz`,
          detail: `${q.score}/${q.totalQuestions} (${q.percentage}%) · ${
            q.passed ? 'Passed' : 'Attempted'
          }`,
          at: q.updatedAt,
          action: () => onOpenLesson(lesson.id),
        });
      }
    });

    log.slice(0, 4).forEach((entry) => {
      const meta = getEmotionMeta(entry.eid);
      items.push({
        id: `checkin-${entry.id}`,
        type: 'checkin',
        title: `${meta?.name || entry.eid} · ${entry.fname}`,
        detail: `Intensity ${entry.level}/5${entry.note ? ' · Journal note saved' : ''}`,
        at: entry.at,
        action: () => onNavigate('journal'),
      });
    });

    return items.sort((a, b) => b.at - a.at).slice(0, 4);
  }, [quizResults, log, onOpenLesson, onNavigate]);

  return (
    <div className="stack">
      {/* Welcome Banner + Daily Quote */}
      <section className="card dashboard-hero">
        <div style={{ flex: '1 1 18rem', minWidth: 0 }}>
          <span className="pill-badge teal" style={{ marginBottom: '0.6rem' }}>
            <Sun size={14} aria-hidden="true" />
            Emotional Awareness Learning App
          </span>
          <h1>
            {getGreeting()}
            {firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="muted" style={{ marginBottom: 0 }}>
            Take a calm moment to notice what you feel, build emotional literacy, and reflect in
            your private journal.
          </p>
        </div>

        <aside className="quote-box" aria-label="Daily emotional awareness quote">
          <p className="quote-text">“{quote.text}”</p>
          <span className="quote-author">— {quote.author}</span>
        </aside>
      </section>

      {/* Row 1: Today's Check-In & Quick Access + Learning Progress & Mood Summary */}
      <div className="dashboard-grid">
        <div className="stack">
          {/* Today's Mood Check-In */}
          <section
            className={`card ${latestTodayEmotion ? `today-checkin-card ${latestTodayEmotion.tone}` : ''}`}
          >
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.45rem' }}>
              <h2 style={{ marginBottom: 0 }}>Today&apos;s Mood Check-In</h2>
              {latestToday && (
                <span className="muted" style={{ fontSize: '0.84rem' }}>
                  {todayEntries.length} logged today · {formatShortTime(latestToday.at)}
                </span>
              )}
            </div>

            {loading ? (
              <div style={{ paddingTop: '0.35rem' }}>
                <div className="skeleton skel-line lg" />
                <div className="skeleton skel-line" />
                <div className="skeleton skel-line sm" />
              </div>
            ) : error && !log.length ? (
              <div className="stack-sm">
                <div className="auth-alert" role="alert">
                  {error}
                </div>
                <div className="row">
                  {onRetry && (
                    <button type="button" className="btn soft sm" onClick={onRetry}>
                      Retry loading
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => onNavigate('check-in')}
                  >
                    Start check-in
                  </button>
                </div>
              </div>
            ) : latestToday && latestTodayEmotion ? (
              <div className="stack-sm">
                <div className="tags" style={{ marginTop: '0.2rem' }}>
                  <span className="tag core">{latestTodayEmotion.name}</span>
                  <span className="tag">{latestToday.fname}</span>
                  <span
                    className="dots"
                    role="img"
                    aria-label={`Intensity ${latestToday.level} of 5`}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i key={n} className={n <= latestToday.level ? 'on' : ''} />
                    ))}
                    <em>{latestToday.level}/5</em>
                  </span>
                </div>
                {latestToday.note && <p className="note">{latestToday.note}</p>}
                <div className="row" style={{ marginTop: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => onNavigate('check-in')}
                  >
                    Log another check-in
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => onNavigate('journal')}
                  >
                    Open Private Journal
                  </button>
                </div>
              </div>
            ) : (
              <div className="stack-sm">
                <p className="muted" style={{ marginBottom: '0.2rem' }}>
                  You haven&apos;t checked in yet today. Pick a feeling below or start a full
                  guided check-in.
                </p>
                <div className="wheel-chips-bar" style={{ justifyContent: 'flex-start' }}>
                  {EMOTIONS.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className={`wheel-chip ${e.tone}`}
                      onClick={() => onQuickEmotion(e.id)}
                    >
                      {e.name}
                    </button>
                  ))}
                </div>
                <div>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onNavigate('check-in')}
                  >
                    Start today&apos;s check-in
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Quick Access Cards */}
          <section aria-label="Quick actions">
            <div className="quick-actions">
              <button
                type="button"
                className="quick-card"
                onClick={() => onNavigate('check-in')}
              >
                <span className="quick-icon">
                  <HeartHandshake size={18} aria-hidden="true" />
                </span>
                <span className="quick-title">Mood Check-In</span>
                <span className="quick-sub">Name your feeling, rate intensity &amp; ground.</span>
              </button>

              <button
                type="button"
                className="quick-card"
                onClick={() => onNavigate('journal')}
              >
                <span className="quick-icon">
                  <BookMarked size={18} aria-hidden="true" />
                </span>
                <span className="quick-title">Quick Journal Access</span>
                <span className="quick-sub">
                  {log.length
                    ? `${log.length} private check-in${log.length === 1 ? '' : 's'} saved`
                    : 'Private entries protected by auth'}
                </span>
              </button>

              <button
                type="button"
                className="quick-card"
                onClick={() => onNavigate('wheel')}
              >
                <span className="quick-icon">
                  <Compass size={18} aria-hidden="true" />
                </span>
                <span className="quick-title">Feelings Wheel</span>
                <span className="quick-sub">Explore 30 nuanced feelings across 6 core states.</span>
              </button>

              <button
                type="button"
                className="quick-card"
                onClick={() => onNavigate('learn')}
              >
                <span className="quick-icon">
                  <BookOpen size={18} aria-hidden="true" />
                </span>
                <span className="quick-title">Lessons &amp; Quizzes</span>
                <span className="quick-sub">
                  {completedLessons === totalLessons
                    ? `All ${totalLessons} lessons completed`
                    : `${completedLessons} of ${totalLessons} lessons completed`}
                </span>
              </button>
            </div>
          </section>
        </div>

        <div className="stack">
          {/* Learning Progress Card */}
          <section className="card" aria-label="Learning progress summary">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.4rem' }}>
              <h2 style={{ marginBottom: 0 }}>Learning Progress</h2>
              <span className="pill-badge teal">Progress: {progressLabel}%</span>
            </div>
            <p className="muted" style={{ fontSize: '0.9rem', marginBottom: '0.65rem' }}>
              {completedLessons} / {totalLessons} lessons completed · {remainingLessons} remaining
            </p>
            <div
              className="track"
              style={{ height: 10, marginBottom: '0.85rem' }}
              role="progressbar"
              aria-valuemin="0"
              aria-valuemax={totalLessons}
              aria-valuenow={completedLessons}
            >
              <i style={{ width: `${progressRawPct}%`, background: 'var(--sage-deep)' }} />
            </div>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="muted" style={{ fontSize: '0.84rem' }}>
                {completedLessons === totalLessons
                  ? 'All quizzes passed with 70%+'
                  : `Up next: ${nextLesson.title}`}
              </span>
              <button
                type="button"
                className="btn soft sm"
                onClick={() => onOpenLesson(nextLesson.id)}
              >
                {completedLessons === totalLessons ? 'Review lessons' : 'Continue learning'}
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* Mood Summary Card */}
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <h2 style={{ marginBottom: 0 }}>Mood Summary</h2>
              <span className="muted" style={{ fontSize: '0.84rem' }}>
                All-time overview
              </span>
            </div>

            {loading ? (
              <div style={{ paddingTop: '0.5rem' }}>
                <div className="skeleton skel-line lg" />
                <div className="skeleton skel-line" />
                <div className="skeleton skel-line sm" />
              </div>
            ) : error && !log.length ? (
              <div className="stack-sm" style={{ paddingTop: '0.35rem' }}>
                <p className="muted">{error}</p>
                {onRetry && (
                  <div>
                    <button type="button" className="btn soft sm" onClick={onRetry}>
                      Retry
                    </button>
                  </div>
                )}
              </div>
            ) : !log.length ? (
              <div className="stack-sm" style={{ paddingTop: '0.35rem' }}>
                <p className="muted">
                  As you log check-ins, your personal patterns, most frequent emotions, and average
                  intensity will appear here.
                </p>
                <div
                  className="emotions"
                  style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(5.75rem, 1fr))' }}
                >
                  {EMOTIONS.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className={`emotion ${e.tone}`}
                      style={{ padding: '0.75rem 0.4rem' }}
                      onClick={() => onQuickEmotion(e.id)}
                    >
                      <Glyph id={e.id} />
                      <span className="ename" style={{ fontSize: '0.96rem' }}>
                        {e.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="stack-sm">
                <div className="stats-row">
                  <div className="stat-tile">
                    <span className="stat-val">{log.length}</span>
                    <span className="stat-lbl">Check-ins</span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-val">{avgIntensity}</span>
                    <span className="stat-lbl">Avg intensity</span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-val" style={{ fontSize: '1.08rem' }}>
                      {topEmotion ? topEmotion.name : '—'}
                    </span>
                    <span className="stat-lbl">Most common</span>
                  </div>
                </div>

                <div className="counts" style={{ margin: '0.2rem 0 0.35rem' }}>
                  {cores.slice(0, 4).map(([id, count]) => {
                    const emotion = getEmotionMeta(id);
                    if (!emotion) return null;
                    return (
                      <div key={id} className={`count ${emotion.tone}`}>
                        <span>{emotion.name}</span>
                        <span className="track">
                          <i style={{ width: `${(count / cores[0][1]) * 100}%` }} />
                        </span>
                        <span className="n">{count}</span>
                      </div>
                    );
                  })}
                </div>

                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    paddingTop: '0.55rem',
                    borderTop: '1px solid var(--line)',
                  }}
                >
                  <span className="muted" style={{ fontSize: '0.84rem' }}>
                    <Sparkles size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {completedLessons}/{totalLessons} lessons done
                  </span>
                  <button
                    type="button"
                    className="link"
                    onClick={() => onNavigate('journal')}
                  >
                    View full history
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Row 2: Lessons Section & Recent Learning Activities */}
      <div className="dashboard-grid">
        <section className="card stack-sm" aria-label="Lessons section">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div>
              <h2 style={{ marginBottom: '0.1rem' }}>Lessons &amp; Quizzes</h2>
              <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                Build emotional literacy and take each 5-question quiz
              </p>
            </div>
            <button type="button" className="link" onClick={() => onNavigate('learn')}>
              All lessons
            </button>
          </div>

          <div className="stack-sm">
            {LESSONS.map((lesson, idx) => {
              const isDone = completedIds.has(lesson.id);
              const qRes = quizResults?.[lesson.id];
              return (
                <button
                  key={lesson.id}
                  type="button"
                  className="dash-lesson-row"
                  onClick={() => onOpenLesson(lesson.id)}
                >
                  <div className="row" style={{ gap: '0.75rem', flex: 1, minWidth: 0 }}>
                    <span className={`num-dot${isDone ? ' done' : ''}`}>
                      {isDone ? <Check size={15} aria-hidden="true" /> : idx + 1}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: 'block', fontSize: '0.96rem' }}>
                        {lesson.title}
                      </strong>
                      <span className="muted" style={{ fontSize: '0.82rem' }}>
                        {lesson.sub}
                        {qRes ? ` · Quiz best: ${qRes.bestPercentage ?? qRes.percentage}%` : ''}
                      </span>
                    </div>
                  </div>
                  <span className={`pill-badge ${isDone ? 'teal' : 'blue'}`}>
                    {isDone ? 'Completed' : 'Start'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="card stack-sm" aria-label="Recent learning activities">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div>
              <h2 style={{ marginBottom: '0.1rem' }}>Recent Activity</h2>
              <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                Your latest quizzes and emotional check-ins
              </p>
            </div>
            <span className="pill-badge">
              <Clock size={13} aria-hidden="true" />
              Live sync
            </span>
          </div>

          {loading ? (
            <div className="stack-sm">
              <div className="skeleton skel-line lg" />
              <div className="skeleton skel-line" />
              <div className="skeleton skel-line sm" />
            </div>
          ) : !recentActivities.length ? (
            <div className="empty" style={{ padding: '1.35rem 0.75rem' }}>
              <p className="muted" style={{ marginBottom: '0.75rem' }}>
                Your recent quiz attempts and mood check-ins will show here once you get started.
              </p>
              <button
                type="button"
                className="btn soft sm"
                onClick={() => onOpenLesson('l1')}
              >
                Start Lesson 1
              </button>
            </div>
          ) : (
            <ul className="activity-list">
              {recentActivities.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="dash-lesson-row"
                    onClick={item.action}
                  >
                    <div className="row" style={{ gap: '0.75rem', flex: 1, minWidth: 0 }}>
                      <span className="activity-icon" aria-hidden="true">
                        {item.type === 'quiz' ? <Award size={16} /> : <HeartHandshake size={16} />}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: '0.92rem' }}>
                          {item.title}
                        </strong>
                        <span className="muted" style={{ fontSize: '0.81rem' }}>
                          {item.detail}
                        </span>
                      </div>
                    </div>
                    <span className="muted" style={{ fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
                      {formatActivityTime(item.at)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Row 3: Weekly Mood Chart */}
      <WeeklyMoodChart
        log={log}
        loading={loading}
        onCheckIn={() => onNavigate('check-in')}
      />

      {/* Row 4: AI Emotion Analysis */}
      <EmotionAnalyzer
        done={done}
        quizResults={quizResults}
        onSaveMood={onSaveMood}
        onOpenLesson={onOpenLesson}
        onOpenCheckIn={onOpenCheckInWithNote}
      />
    </div>
  );
});

export default Dashboard;
