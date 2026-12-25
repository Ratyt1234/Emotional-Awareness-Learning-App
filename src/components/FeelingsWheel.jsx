import React, { useRef, useState } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import { EMOTIONS, byId } from '../data/emotions';
import Glyph from './Glyph';

const CX = 240;
const CY = 240;

function polar(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeRingSegment(cx, cy, rInner, rOuter, startAngle, endAngle) {
  const outerStart = polar(cx, cy, rOuter, startAngle);
  const outerEnd = polar(cx, cy, rOuter, endAngle);
  const innerEnd = polar(cx, cy, rInner, endAngle);
  const innerStart = polar(cx, cy, rInner, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export default function FeelingsWheel({ onCheckInWithFeeling }) {
  const [selectedEid, setSelectedEid] = useState('joy');
  const [selectedFname, setSelectedFname] = useState('Content');
  const [hovered, setHovered] = useState(null);
  const [focusedSlice, setFocusedSlice] = useState(null);
  const pointerDownRef = useRef(false);

  const activeEid = hovered?.eid || selectedEid;
  const activeFname = hovered?.fname || selectedFname;

  const emotion = byId(activeEid) || EMOTIONS[0];
  const feeling =
    emotion.feelings.find((f) => f.n === activeFname) || emotion.feelings[0];

  const handleSelectCore = (e) => {
    setSelectedEid(e.id);
    setSelectedFname(e.feelings[0].n);
  };

  const handleSelectFeeling = (eid, fname) => {
    setSelectedEid(eid);
    setSelectedFname(fname);
  };

  // Compute exact curved geometry for the active & keyboard-focused highlight overlays
  const activeCoreIndex = EMOTIONS.findIndex((e) => e.id === activeEid);
  const activeFeelingIndex = emotion.feelings.findIndex((f) => f.n === feeling.n);

  const activeCorePath =
    activeCoreIndex >= 0
      ? describeRingSegment(CX, CY, 52, 120, activeCoreIndex * 60, activeCoreIndex * 60 + 60)
      : null;

  const activeFeelingPath =
    activeCoreIndex >= 0 && activeFeelingIndex >= 0
      ? describeRingSegment(
          CX,
          CY,
          122,
          226,
          activeCoreIndex * 60 + activeFeelingIndex * 12,
          activeCoreIndex * 60 + activeFeelingIndex * 12 + 12
        )
      : null;

  const handleSliceFocus = (sliceInfo, ev) => {
    // Only display keyboard focus ring when focused via keyboard (not mouse/touch click)
    const isKeyboardFocus =
      !pointerDownRef.current &&
      (typeof ev.target.matches !== 'function' || ev.target.matches(':focus-visible'));
    if (isKeyboardFocus) {
      setFocusedSlice(sliceInfo);
    }
    pointerDownRef.current = false;
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h2>Feelings Wheel</h2>
          <p className="muted">
            Tap or hover any slice to explore subtle emotions and start a check-in from that word.
          </p>
        </div>
        <span className="pill-badge">
          <Compass size={14} aria-hidden="true" />
          6 core · 30 nuanced feelings
        </span>
      </div>

      <div className="wheel-layout">
        {/* Interactive SVG Wheel */}
        <section className="card wheel-card" aria-label="Interactive feelings wheel">
          <svg
            viewBox="0 0 480 480"
            className="wheel-svg"
            role="img"
            aria-label="Interactive feelings wheel with 6 core emotions and 30 specific feelings"
          >
            {EMOTIONS.map((e, eIdx) => {
              const coreStart = eIdx * 60;
              const coreEnd = coreStart + 60;
              const coreMid = coreStart + 30;
              const corePos = polar(CX, CY, 86, coreMid);
              const isCoreActive = activeEid === e.id;
              const corePathD = describeRingSegment(CX, CY, 52, 120, coreStart, coreEnd);

              return (
                <g key={e.id} className={e.tone}>
                  {/* Inner core wedge */}
                  <path
                    d={corePathD}
                    className={`wheel-slice${isCoreActive ? ' active' : ''}`}
                    fill={
                      isCoreActive
                        ? 'color-mix(in srgb, var(--tone) 32%, var(--card))'
                        : 'color-mix(in srgb, var(--tone) 17%, var(--card))'
                    }
                    onPointerDown={() => {
                      pointerDownRef.current = true;
                    }}
                    onMouseEnter={() => setHovered({ eid: e.id, fname: e.feelings[0].n })}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={(ev) =>
                      handleSliceFocus({ d: corePathD, tone: e.tone }, ev)
                    }
                    onBlur={() => setFocusedSlice(null)}
                    onClick={() => handleSelectCore(e)}
                    role="button"
                    tabIndex={0}
                    aria-pressed={selectedEid === e.id}
                    aria-label={`${e.name}: ${e.blurb}`}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter' || ev.key === ' ') {
                        ev.preventDefault();
                        handleSelectCore(e);
                      }
                    }}
                  />
                  <text
                    x={corePos.x}
                    y={corePos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="13"
                    className="wheel-core-label"
                  >
                    {e.name}
                  </text>

                  {/* Outer 5 nuanced feeling wedges */}
                  {e.feelings.map((f, fIdx) => {
                    const segStart = coreStart + fIdx * 12;
                    const segEnd = segStart + 12;
                    const segMid = segStart + 6;
                    const textPos = polar(CX, CY, 174, segMid);
                    const flip = segMid > 180;
                    const rotation = flip ? segMid + 90 : segMid - 90;
                    const isFeelingActive = activeEid === e.id && activeFname === f.n;
                    const shortLabel =
                      f.n === 'Disappointed in myself' ? 'Self-regret' : f.n;
                    const segPathD = describeRingSegment(CX, CY, 122, 226, segStart, segEnd);

                    return (
                      <g key={f.n}>
                        <path
                          d={segPathD}
                          className={`wheel-slice${isFeelingActive ? ' active' : ''}`}
                          fill={
                            isFeelingActive
                              ? 'color-mix(in srgb, var(--tone) 36%, var(--card))'
                              : isCoreActive
                                ? 'color-mix(in srgb, var(--tone) 22%, var(--card))'
                                : 'color-mix(in srgb, var(--tone) 12%, var(--card))'
                          }
                          onPointerDown={() => {
                            pointerDownRef.current = true;
                          }}
                          onMouseEnter={() => setHovered({ eid: e.id, fname: f.n })}
                          onMouseLeave={() => setHovered(null)}
                          onFocus={(ev) =>
                            handleSliceFocus({ d: segPathD, tone: e.tone }, ev)
                          }
                          onBlur={() => setFocusedSlice(null)}
                          onClick={() => handleSelectFeeling(e.id, f.n)}
                          role="button"
                          tabIndex={0}
                          aria-pressed={selectedEid === e.id && selectedFname === f.n}
                          aria-label={`${e.name} — ${f.n}: ${f.d}`}
                          onKeyDown={(ev) => {
                            if (ev.key === 'Enter' || ev.key === ' ') {
                              ev.preventDefault();
                              handleSelectFeeling(e.id, f.n);
                            }
                          }}
                        />
                        <text
                          x={textPos.x}
                          y={textPos.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="9.6"
                          transform={`rotate(${rotation} ${textPos.x} ${textPos.y})`}
                          className="wheel-label"
                        >
                          {shortLabel}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Smooth curved highlight rings rendered above slices (never rectangular) */}
            <g className={emotion.tone} style={{ pointerEvents: 'none' }} aria-hidden="true">
              {activeCorePath && (
                <path d={activeCorePath} className="wheel-active-ring core" />
              )}
              {activeFeelingPath && (
                <path d={activeFeelingPath} className="wheel-active-ring feeling" />
              )}
            </g>

            {/* Curved keyboard-only focus indicator following exact segment arc */}
            {focusedSlice && (
              <g className={focusedSlice.tone} style={{ pointerEvents: 'none' }} aria-hidden="true">
                <path d={focusedSlice.d} className="wheel-focus-ring" />
              </g>
            )}

            {/* Center hub */}
            <circle
              cx={CX}
              cy={CY}
              r="50"
              fill="var(--card)"
              stroke="var(--line)"
              strokeWidth="1.5"
            />
            <text
              x={CX}
              y={CY - 7}
              textAnchor="middle"
              fontSize="12"
              className="wheel-core-label"
            >
              {emotion.name}
            </text>
            <text
              x={CX}
              y={CY + 10}
              textAnchor="middle"
              fontSize="9.5"
              fill="var(--muted)"
              style={{ pointerEvents: 'none', fontWeight: 700 }}
            >
              {feeling.n === 'Disappointed in myself' ? 'Self-regret' : feeling.n}
            </text>
          </svg>

          {/* Accessible quick-tap emotion & word pills for mobile/touch */}
          <div className="stack-sm" style={{ width: '100%' }}>
            <div className="wheel-chips-bar" role="group" aria-label="Core emotions">
              {EMOTIONS.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`wheel-chip ${e.tone}`}
                  aria-pressed={activeEid === e.id}
                  onClick={() => handleSelectCore(e)}
                >
                  {e.name}
                </button>
              ))}
            </div>
            <div className="wheel-chips-bar" role="group" aria-label={`${emotion.name} words`}>
              {emotion.feelings.map((f) => (
                <button
                  key={f.n}
                  type="button"
                  className="btn ghost sm"
                  style={
                    activeFname === f.n
                      ? {
                          borderColor: `var(--${emotion.tone})`,
                          background: `color-mix(in srgb, var(--${emotion.tone}) 16%, var(--card))`,
                        }
                      : undefined
                  }
                  aria-pressed={activeFname === f.n}
                  onClick={() => handleSelectFeeling(emotion.id, f.n)}
                >
                  {f.n}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right Panel: Selected Emotion & Feeling Detail */}
        <section
          key={`${emotion.id}-${feeling.n}`}
          className={`card stack fade ${emotion.tone}`}
          aria-live="polite"
        >
          <div className="row" style={{ gap: '0.85rem' }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                display: 'grid',
                placeItems: 'center',
                background: 'color-mix(in srgb, var(--tone) 15%, var(--card))',
                border: '1px solid color-mix(in srgb, var(--tone) 35%, var(--line))',
                flex: 'none',
              }}
            >
              <Glyph id={emotion.id} />
            </div>
            <div style={{ minWidth: 0 }}>
              <span className="tag core" style={{ display: 'inline-block', marginBottom: '0.25rem' }}>
                {emotion.name}
              </span>
              <h3 style={{ margin: 0, fontSize: '1.35rem' }}>{feeling.n}</h3>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: '1rem' }}>{feeling.d}</p>

          <div
            className="card-compact"
            style={{
              background: 'var(--bg)',
              border: '1px solid var(--line)',
            }}
          >
            <h4 style={{ marginBottom: '0.25rem' }}>Why {emotion.name.toLowerCase()} shows up</h4>
            <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
              {emotion.about}
            </p>
          </div>

          <div
            className="card-compact"
            style={{
              background: 'color-mix(in srgb, var(--tone) 8%, var(--card))',
              border: '1px solid color-mix(in srgb, var(--tone) 28%, var(--line))',
            }}
          >
            <h4 style={{ marginBottom: '0.25rem' }}>Reflection question</h4>
            <p className="prompt" style={{ margin: '0.15rem 0 0', fontSize: '1.08rem' }}>
              {feeling.q}
            </p>
          </div>

          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '0.86rem' }}>
              Paired exercise: <b>{feeling.t}</b>
            </span>
            <button
              type="button"
              className="btn"
              onClick={() => onCheckInWithFeeling(emotion.id, feeling.n)}
            >
              Check in with {feeling.n}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
