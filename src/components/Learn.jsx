import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check } from 'lucide-react';
import { BODY } from '../data/emotions';

function Quiz({ q, options, answer, why, done, onDone }) {
  const [pick, setPick] = useState(done ? answer : null);

  useEffect(() => {
    setPick(done ? answer : null);
  }, [done, answer, q]);

  return (
    <div className="quiz">
      <h4>Quick check: {q}</h4>
      {options.map((o, i) => (
        <button
          key={i}
          type="button"
          className={`opt${pick === i ? (i === answer ? ' right' : ' wrong') : ''}`}
          aria-pressed={pick === i}
          onClick={() => {
            setPick(i);
            if (i === answer) onDone();
          }}
        >
          {o}
        </button>
      ))}
      <p aria-live="polite" className="feedback muted">
        {pick === null
          ? ''
          : pick === answer
            ? `Yes. ${why}`
            : 'Not quite. Have another look and try again.'}
      </p>
    </div>
  );
}

function Naming() {
  const [pick, setPick] = useState(null);
  const words = {
    Nervous: 'Now you might prepare, breathe, or ask a question.',
    Embarrassed: 'Now you might remind yourself that mistakes are common.',
    'Left out': 'Now you might reach out to one person.',
  };

  return (
    <>
      <p>
        When you put a feeling into words, it often becomes easier to handle. Psychiatrist Dan
        Siegel calls this “name it to tame it”, and brain imaging studies suggest that labelling
        feelings can calm the brain&apos;s alarm response.
      </p>
      <p>
        <b>Try it.</b> “I feel bad about tomorrow&apos;s group presentation.” Which more precise
        word might fit?
      </p>
      <div className="chips">
        {Object.keys(words).map((w) => (
          <button
            key={w}
            type="button"
            aria-pressed={pick === w}
            onClick={() => setPick(w)}
          >
            {w}
          </button>
        ))}
      </div>
      <p className="hint" aria-live="polite">
        {pick ? words[pick] : 'Each word points to a different kind of help.'}
      </p>
    </>
  );
}

function BodyMap() {
  const [sel, setSel] = useState('anger');
  const b = BODY.find((x) => x.id === sel);
  const z = (n) => (b.zones.includes(n) ? 'zone on' : 'zone');

  return (
    <>
      <p>
        Your body often notices a feeling before your mind names it. Signals differ from person to
        person, so treat these as clues and learn your own.
      </p>
      <div className="chips">
        {BODY.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={sel === x.id}
            onClick={() => setSel(x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className={`bodymap ${sel}`}>
        <svg
          viewBox="0 0 160 260"
          role="img"
          aria-label={`Body areas often linked with ${b.label}: ${b.zones.join(', ')}`}
        >
          <g className="figure">
            <circle cx="80" cy="34" r="24" />
            <path d="M70 56h20v12c22 2 32 12 34 34l8 54-15 3-13-47v36l4 100H90l-8-76h-4l-8 76H52l4-100v-36l-13 47-15-3 8-54c2-22 12-32 34-34z" />
          </g>
          <ellipse className={z('head')} cx="80" cy="26" rx="17" ry="11" />
          <ellipse className={z('jaw')} cx="80" cy="46" rx="13" ry="7" />
          <ellipse className={z('throat')} cx="80" cy="64" rx="9" ry="8" />
          <ellipse className={z('chest')} cx="80" cy="95" rx="22" ry="18" />
          <ellipse className={z('stomach')} cx="80" cy="132" rx="18" ry="16" />
          <g className={z('arms')}>
            <ellipse cx="45" cy="112" rx="7" ry="22" />
            <ellipse cx="115" cy="112" rx="7" ry="22" />
          </g>
          <g className={z('hands')}>
            <circle cx="36" cy="160" r="10" />
            <circle cx="124" cy="160" r="10" />
          </g>
          <g className={z('legs')}>
            <ellipse cx="65" cy="202" rx="8" ry="30" />
            <ellipse cx="95" cy="202" rx="8" ry="30" />
          </g>
        </svg>
        <p aria-live="polite">
          <b>{b.label}</b>
          <br />
          {b.text}
        </p>
      </div>
    </>
  );
}

function Pause() {
  const [mode, setMode] = useState(null);

  return (
    <>
      <p>
        A <b>reaction</b> is fast and automatic. A <b>response</b> includes a short pause, so you
        can choose what fits your values. One way to practise is STOP: <b>S</b>top, <b>T</b>ake a
        breath, <b>O</b>bserve what you feel, <b>P</b>roceed on purpose.
      </p>
      <p>
        <b>Try it.</b> A friend cancels your plans at the last minute. What happens next?
      </p>
      <div className="chips">
        <button type="button" aria-pressed={mode === 'a'} onClick={() => setMode('a')}>
          Send “Fine. Whatever.”
        </button>
        <button type="button" aria-pressed={mode === 'b'} onClick={() => setMode('b')}>
          Pause, then reply
        </button>
      </div>
      <p className="hint" aria-live="polite">
        {mode === 'a'
          ? 'Quick relief, but your friend may not learn that you were looking forward to it.'
          : mode === 'b'
            ? "“I'm disappointed, I was looking forward to it. Is everything okay? Can we pick another day?”"
            : 'Choose one to see where it leads.'}
      </p>
    </>
  );
}

const LESSONS = [
  {
    id: 'l1',
    title: 'Naming Emotions',
    sub: 'Name It to Tame It',
    Body: Naming,
    quiz: {
      q: 'Why can naming a feeling help?',
      options: [
        'It makes the feeling disappear for good',
        'It can lower the intensity and show what you might need',
        'It proves who caused the feeling',
      ],
      answer: 1,
      why: 'A clear name gives you some distance and a place to start.',
    },
  },
  {
    id: 'l2',
    title: 'Body Signals',
    sub: 'Physical clues',
    Body: BodyMap,
    quiz: {
      q: 'You notice a tight jaw and a warm face. What is a helpful next step?',
      options: [
        'Ignore it until it passes',
        'Assume it must be anger and act on it',
        'Pause and ask what you might be feeling',
      ],
      answer: 2,
      why: 'Body signals are clues. Checking in comes before deciding what they mean.',
    },
  },
  {
    id: 'l3',
    title: 'Responding vs. Reacting',
    sub: 'The space in between',
    Body: Pause,
    quiz: {
      q: 'Which one is a response?',
      options: [
        'Taking a breath, then saying what you need',
        'Slamming the laptop shut',
        'Replying instantly while furious',
      ],
      answer: 0,
      why: 'The pause lets you choose. The feeling is still allowed to be there.',
    },
  },
];

export default function Learn({ done, markDone }) {
  const [activeId, setActiveId] = useState('l1');
  const detailRef = useRef(null);

  const count = LESSONS.filter((l) => done[l.id]).length;
  const activeIndex = LESSONS.findIndex((l) => l.id === activeId);
  const activeLesson = LESSONS[activeIndex] || LESSONS[0];

  const selectLesson = (id) => {
    setActiveId(id);
    if (window.innerWidth < 920 && detailRef.current) {
      setTimeout(() => {
        detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 40);
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2>Small lessons, a few minutes each</h2>
          <p className="muted">
            {count === 3
              ? 'All three complete. Lovely work.'
              : `${count} of 3 completed — pick a lesson to practise`}
          </p>
        </div>
        <span className="pill-badge">
          <BookOpen size={14} aria-hidden="true" />
          {count}/3 done
        </span>
      </div>

      {/* Progress Bar Card */}
      <section className="card card-compact learn-progress-card">
        <div className="learn-progress-bar">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Learning progress</span>
            <span className="muted" style={{ fontSize: '0.84rem' }}>
              {Math.round((count / 3) * 100)}%
            </span>
          </div>
          <div className="track" role="progressbar" aria-valuemin="0" aria-valuemax="3" aria-valuenow={count}>
            <i style={{ width: `${(count / 3) * 100}%`, background: 'var(--sage-deep)' }} />
          </div>
        </div>
      </section>

      <div className="learn-grid">
        {/* Left: Lesson List */}
        <div className="lesson-list" role="tablist" aria-label="Lessons">
          {LESSONS.map((l, i) => {
            const isDone = Boolean(done[l.id]);
            const isSelected = activeLesson.id === l.id;
            return (
              <button
                key={l.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className="lesson-nav-btn"
                onClick={() => selectLesson(l.id)}
              >
                <span className={`num-dot${isDone ? ' done' : ''}`}>
                  {isDone ? <Check size={16} aria-hidden="true" /> : i + 1}
                </span>
                <span>
                  <span className="ltitle">{l.title}</span>
                  <span className="muted" style={{ fontSize: '0.86rem' }}>
                    {l.sub}
                  </span>
                </span>
                {isDone && (
                  <span className="pill-badge" style={{ fontSize: '0.72rem' }}>
                    Done
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Active Lesson Content + Quiz */}
        <section ref={detailRef} key={activeLesson.id} className="card rise" role="tabpanel">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <div>
              <span className="muted" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                LESSON {activeIndex + 1} OF 3 · {activeLesson.sub.toUpperCase()}
              </span>
              <h3 style={{ fontSize: '1.35rem', margin: '0.15rem 0 0' }}>
                {activeLesson.title}
              </h3>
            </div>
            {done[activeLesson.id] && (
              <span className="pill-badge">
                <Check size={14} aria-hidden="true" />
                Completed
              </span>
            )}
          </div>

          <div className="lbody">
            <activeLesson.Body />
            <Quiz
              {...activeLesson.quiz}
              done={Boolean(done[activeLesson.id])}
              onDone={() => markDone(activeLesson.id)}
            />
            {activeIndex < 2 && done[activeLesson.id] && (
              <button
                type="button"
                className="btn soft"
                onClick={() => selectLesson(LESSONS[activeIndex + 1].id)}
              >
                Next lesson
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
