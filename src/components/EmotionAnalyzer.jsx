import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  HeartHandshake,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getEmotionRecommendation } from '../data/emotionRecommendations';
import { INTENSITY } from '../data/emotions';
import { analyzeEmotionText, getActiveDevice } from '../services/emotionAiService';

function suggestIntensity(emotion, confidence) {
  if (emotion === 'neutral') return 2;
  if (confidence >= 85) return 5;
  if (confidence >= 65) return 4;
  if (confidence >= 45) return 3;
  return 2;
}

export default function EmotionAnalyzer({
  done = {},
  quizResults = {},
  onSaveMood,
  onOpenLesson,
  onOpenCheckIn,
}) {
  const [text, setText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [modelProgress, setModelProgress] = useState(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const [intensity, setIntensity] = useState(3);
  const [savingMood, setSavingMood] = useState(false);
  const [savedMood, setSavedMood] = useState(false);
  const [saveError, setSaveError] = useState('');

  const runAnalysis = async () => {
    setError('');
    setSaveError('');
    setSavedMood(false);

    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setError('Please write a sentence or a few words about how you feel.');
      return;
    }

    setAnalyzing(true);
    try {
      const data = await analyzeEmotionText(trimmed, {
        onProgress: (info) => {
          setModelProgress(info);
        },
      });
      setResult(data);
      setIntensity(suggestIntensity(data.emotion, data.confidence));
    } catch (err) {
      setError(err?.message || 'Unable to analyze emotions right now. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    await runAnalysis();
  };

  const handleSaveToMoodChart = async () => {
    if (!result || !onSaveMood) return;
    setSaveError('');
    setSavingMood(true);
    const rec = getEmotionRecommendation(result.emotion, result.isUncertain);

    try {
      await onSaveMood({
        id: `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        at: Date.now(),
        eid: result.emotion,
        fname: rec.suggestedFeeling,
        level: intensity,
        note: text.trim().slice(0, 400),
      });
      setSavedMood(true);
    } catch (err) {
      setSaveError(err?.message || 'Could not save mood to your journal.');
    } finally {
      setSavingMood(false);
    }
  };

  const rec = result ? getEmotionRecommendation(result.emotion, result.isUncertain) : null;
  const isRecLessonDone = rec
    ? Boolean(done[rec.lessonId] || quizResults[rec.lessonId]?.passed)
    : false;
  const deviceLabel = (result?.device || getActiveDevice()) === 'webgpu' ? 'WebGPU' : 'WASM';
  const isDownloadingModel =
    analyzing && modelProgress && modelProgress.status !== 'ready';

  return (
    <section className="card stack" aria-label="AI Emotion Analysis">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ marginBottom: '0.15rem' }}>AI Emotion Analysis</h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
            Describe how you feel in your own words. Analysis runs locally in your browser using
            Hugging Face Transformers.js — private, free, and without sending journal text to a
            paid API.
          </p>
        </div>
        <span className="pill-badge teal">
          <Cpu size={14} aria-hidden="true" />
          7 emotions · Browser AI ({deviceLabel})
        </span>
      </div>

      <form className="stack-sm" onSubmit={handleAnalyze}>
        <div>
          <label htmlFor="ai-feeling-input">How are you feeling today?</label>
          <textarea
            id="ai-feeling-input"
            rows="3"
            maxLength={1000}
            value={text}
            placeholder="For example: I am very anxious about my exam, or I feel excited about my new project."
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
          />
          <div className="char-hint">
            <span>
              <ShieldCheck size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              Runs locally in your browser · text never leaves your device for AI inference
            </span>
            <span>{text.length}/1000</span>
          </div>
        </div>

        {/* Model Download / Analysis Progress Indicator */}
        {analyzing && (
          <div className="ai-progress-box rise" role="status" aria-live="polite">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.35rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                {isDownloadingModel
                  ? 'Loading local AI emotion model (first-time browser download, cached afterwards)...'
                  : 'Analyzing emotional tone locally...'}
              </span>
              {typeof modelProgress?.progress === 'number' && isDownloadingModel && (
                <span className="muted" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                  {modelProgress.progress}%
                </span>
              )}
            </div>
            <div className="track" style={{ height: 7 }}>
              <i
                style={{
                  width:
                    typeof modelProgress?.progress === 'number' && isDownloadingModel
                      ? `${Math.max(8, modelProgress.progress)}%`
                      : '100%',
                  background: 'var(--sage-deep)',
                  opacity: isDownloadingModel ? 1 : 0.65,
                }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="auth-alert row" style={{ justifyContent: 'space-between' }} role="alert">
            <span style={{ flex: '1 1 14rem' }}>{error}</span>
            <button
              type="button"
              className="btn ghost sm"
              disabled={analyzing || !text.trim()}
              onClick={runAnalysis}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        <div className="row" style={{ justifyContent: 'space-between' }}>
          <button type="submit" className="btn" disabled={analyzing || !text.trim()}>
            {analyzing ? (
              <>
                <Loader2 size={16} className="spin" aria-hidden="true" />
                {isDownloadingModel ? 'Loading AI model...' : 'Analyzing locally...'}
              </>
            ) : (
              <>
                <Sparkles size={16} aria-hidden="true" />
                Analyze Emotion
              </>
            )}
          </button>

          {result && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setText('');
                setResult(null);
                setError('');
                setSaveError('');
                setSavedMood(false);
              }}
            >
              Clear analysis
            </button>
          )}
        </div>
      </form>

      {result && rec && (
        <div className={`ai-result-grid rise ${result.emotion}`} aria-live="polite">
          {/* Left: Detected Emotion Estimate + 7-Emotion Confidence Scores */}
          <div className="ai-result-panel">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span className="tag core" style={{ fontSize: '0.94rem', padding: '0.24rem 0.85rem' }}>
                AI Estimate: {result.label}
              </span>
              <span className="pill-badge" style={{ fontSize: '0.84rem' }}>
                {result.confidence}% confidence
              </span>
            </div>

            {result.isUncertain && (
              <p className="muted" style={{ fontSize: '0.84rem', margin: '0.25rem 0 0.55rem' }}>
                Confidence is modest — your reflection may carry a mix of emotions.
              </p>
            )}

            <div className="ai-scores-list" aria-label="Emotion confidence breakdown">
              {result.scores.map((item) => (
                <div key={item.emotion} className={`ai-score-row ${item.emotion}`}>
                  <span className="ai-score-name">{item.label}</span>
                  <span className="track">
                    <i
                      style={{
                        width: `${Math.max(2, item.confidence)}%`,
                        background: 'var(--tone, var(--sage))',
                      }}
                    />
                  </span>
                  <span className="ai-score-pct">{item.confidence}%</span>
                </div>
              ))}
            </div>

            <p className="muted" style={{ fontSize: '0.78rem', margin: '0.75rem 0 0' }}>
              {result.disclaimer}
            </p>
          </div>

          {/* Right: Explanation + Personalized Suggestions + Recommended Activity + Save */}
          <div className="ai-result-panel stack-sm">
            <div>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem' }}>
                What {result.label} Often Signals
              </h3>
              <p style={{ fontSize: '0.9rem', margin: '0 0 0.45rem' }}>{rec.explanation}</p>
              <p className="muted" style={{ fontSize: '0.86rem', margin: 0 }}>
                {rec.lessonReason}
              </p>
            </div>

            <div>
              <span className="muted" style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                PERSONALIZED SUGGESTIONS
              </span>
              <ul className="ai-strategies">
                {rec.strategies.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>

            <div className="ai-lesson-link-box">
              <div style={{ minWidth: 0, flex: '1 1 13rem' }}>
                <span className="muted" style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                  RECOMMENDED ACTIVITY · {rec.lessonTitle.toUpperCase()}
                </span>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                  {rec.recommendedActivity}
                </div>
                <p className="muted" style={{ fontSize: '0.82rem', margin: '0.2rem 0 0' }}>
                  {rec.activityDescription}
                </p>
              </div>
              <button
                type="button"
                className="btn soft sm"
                onClick={() => onOpenLesson(rec.lessonId)}
              >
                <BookOpen size={14} aria-hidden="true" />
                {isRecLessonDone ? 'Review Lesson & Quiz' : 'Open Lesson & Quiz'}
              </button>
            </div>

            {/* Save analyzed mood to Firestore so Weekly Mood Chart & Journal update */}
            <div className="ai-save-box">
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                  Log mood to Weekly Chart &amp; Journal
                </span>
                <span className="muted" style={{ fontSize: '0.8rem' }}>
                  Intensity: {intensity}/5 ({INTENSITY[intensity - 1]?.toLowerCase()})
                </span>
              </div>

              <div className="levels" style={{ marginBottom: '0.6rem' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={intensity === n}
                    onClick={() => {
                      setIntensity(n);
                      setSavedMood(false);
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>

              {saveError && (
                <div className="auth-alert" role="alert" style={{ marginBottom: '0.55rem' }}>
                  {saveError}
                </div>
              )}

              <div className="row">
                <button
                  type="button"
                  className="btn sm"
                  disabled={savingMood || savedMood}
                  onClick={handleSaveToMoodChart}
                >
                  {savedMood ? (
                    <>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      Saved to Weekly Chart &amp; Journal
                    </>
                  ) : savingMood ? (
                    'Saving...'
                  ) : (
                    <>
                      Save {result.label} Mood
                      <ArrowRight size={14} aria-hidden="true" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => onOpenCheckIn(rec.checkInEid, text.trim())}
                >
                  <HeartHandshake size={14} aria-hidden="true" />
                  Guided Check-In
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
