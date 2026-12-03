import { useEffect, useMemo, useRef, useState } from 'react'
import {
  formatClock, levelLabel, maxBoardPoints, regionOf, resolvedIndex, worldLocation,
} from './layout.js'
import { ACTION_META } from './stageVisuals.jsx'

const INT_FMT = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })
const SCORE_FMT = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })

/** Smoothly animates displayed score up/down toward target value with a subtle pop on increase. */
function useAnimatedScore(target, reducedMotion) {
  const [shown, setShown] = useState(target)
  const [popping, setPopping] = useState(false)
  const prevTarget = useRef(target)
  const shownRef = useRef(target)

  useEffect(() => {
    if (target > prevTarget.current && !reducedMotion) {
      setPopping(true)
      const timer = setTimeout(() => setPopping(false), 620)
      prevTarget.current = target
      return () => clearTimeout(timer)
    }
    prevTarget.current = target
  }, [target, reducedMotion])

  useEffect(() => {
    if (reducedMotion || Math.abs(target - shownRef.current) < 0.5) {
      shownRef.current = target
      setShown(target)
      return undefined
    }
    let raf
    const startVal = shownRef.current
    const startTime = performance.now()
    const duration = 420
    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const val = startVal + (target - startVal) * eased
      shownRef.current = val
      setShown(val)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, reducedMotion])

  return [shown, popping]
}

/** Circular radial countdown/elapsed clock matching broadcast sports/game HUDs. */
function RadialTimer({ elapsed, limit }) {
  const safeLimit = Math.max(1, limit || 180)
  const pct = Math.max(0, Math.min(1, (elapsed || 0) / safeLimit))
  const r = 27
  const circ = 2 * Math.PI * r
  const dashOffset = circ * (1 - pct)
  const urgent = pct > 0.8

  return (
    <div className={`radial-timer ${urgent ? 'urgent' : ''}`} aria-label={`Elapsed ${formatClock(elapsed)} of ${formatClock(safeLimit)}`}>
      <svg viewBox="0 0 66 66" className="radial-svg">
        <defs>
          <linearGradient id="timerGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={urgent ? '#ff7b6b' : '#ffe07d'} />
            <stop offset="100%" stopColor={urgent ? '#ff4d6d' : '#7bf7c8'} />
          </linearGradient>
        </defs>
        <circle cx="33" cy="33" r={r} className="radial-track" />
        <circle
          cx="33" cy="33" r={r}
          className="radial-progress"
          stroke="url(#timerGrad)"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="radial-text">
        <strong>{formatClock(elapsed)}</strong>
        <span>of {formatClock(safeLimit)}</span>
      </div>
    </div>
  )
}

/** Run selector pill with floating glass dropdown. */
function RunSelectorPill({ run, runs, loading, onSelectRun, onSelectDemo }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef()

  useEffect(() => {
    if (!open) return undefined
    const close = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open])

  const badge = run?.isDemo ? 'DEMO' : 'REPLAY'
  const summary = run?.isDemo
    ? `synthetic showcase · ${run.timeline?.length || 22} stages`
    : run
      ? `${run.harness} · ${run.model}`
      : loading ? `Opening ${loading}…` : 'Select run'

  return (
    <div className="run-pill-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`run-pill ${run?.isDemo ? 'is-demo' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className="run-pill-dot" />
        <span className="run-pill-badge">{badge}</span>
        <span className="run-pill-sep">·</span>
        <span className="run-pill-name">{summary}</span>
        <span className="run-pill-caret">{open ? '▴' : '▾'}</span>
      </button>

      {open && (
        <div className="run-dropdown" role="menu">
          <div className="run-dropdown-group">SHOWCASE</div>
          <button
            type="button"
            className={`run-dropdown-item ${run?.isDemo ? 'active' : ''}`}
            onClick={() => { setOpen(false); onSelectDemo() }}
          >
            <div>
              <strong>Demo Showcase (synthetic data)</strong>
              <span>22 stages across all 4 worlds · clears, retries & distinct themes</span>
            </div>
            <span className="run-dropdown-tag demo">DEMO</span>
          </button>

          {runs.length > 0 && <div className="run-dropdown-group">SAVED BENCHMARK RUNS</div>}
          {runs.map((entry) => (
            <button
              key={entry.run}
              type="button"
              className={`run-dropdown-item ${!run?.isDemo && run?.run === entry.run ? 'active' : ''}`}
              onClick={() => { setOpen(false); onSelectRun(entry) }}
            >
              <div>
                <strong>{entry.run}</strong>
                <span>{entry.harness} · {entry.model} · {entry.stageReached}/{entry.selectedStages || entry.boardSize} cleared</span>
              </div>
              <span className="run-dropdown-tag">{INT_FMT.format(entry.points)} pts</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function BroadcastHud({
  run, runs, loadingRun, catalog, timeline, worldScores, progress, frame, activity,
  overview, cleanMode, reducedMotion,
  onToggleOverview, onToggleClean, onOpenView, onSelectRun, onSelectDemo,
}) {
  const resolved = resolvedIndex(progress)
  const current = frame.row
  const location = current && worldLocation(current, worldScores)
  const region = current ? regionOf(current.region, location?.world ?? current.world) : null

  const catalogById = useMemo(
    () => new Map((catalog?.board?.stages || []).map((s) => [s.id, s])),
    [catalog],
  )
  const stageMeta = current ? catalogById.get(current.stage) : null

  // Live scoreboard metrics computed strictly up to `resolved` so numbers rise authentically!
  const liveStats = useMemo(() => {
    let points = 0
    let cleared = 0
    let firstTry = 0
    let retryTrials = 0
    let retryWins = 0
    const byWorld = new Map()

    timeline.forEach((row, i) => {
      const loc = worldLocation(row, worldScores)
      const w = loc?.world ?? row.world ?? 1
      if (!byWorld.has(w)) byWorld.set(w, { world: w, total: 0, cleared: 0, points: 0 })
      const wb = byWorld.get(w)
      wb.total += 1

      if (i <= resolved) {
        const res = row.attemptResults || []
        if (row.cleared) {
          cleared += 1
          points += row.points || 0
          wb.cleared += 1
          wb.points += row.points || 0
          if (row.attempts === 1) firstTry += 1
        }
        if (res.length > 1) {
          retryTrials += res.length - 1
          if (row.cleared) retryWins += 1
        }
      }
    })

    const maxPts = Math.max(run?.final?.points || 0, maxBoardPoints(timeline, catalog?.board?.stages))
    const worlds = [...byWorld.values()].sort((a, b) => a.world - b.world)
    return {
      points: Math.round(points * 10) / 10,
      maxPts,
      cleared,
      totalStages: run?.final?.selectedStages || timeline.length,
      firstTryRate: cleared ? Math.round((firstTry / cleared) * 100) : null,
      feedbackRate: retryTrials ? Math.round((retryWins / retryTrials) * 100) : null,
      worlds,
    }
  }, [timeline, worldScores, resolved, run, catalog])

  const [displayScore, scorePopping] = useAnimatedScore(liveStats.points, reducedMotion)

  const judgeListRef = useRef()
  const feedListRef = useRef()

  useEffect(() => {
    const el = judgeListRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [activity.visibleChecks.length, current?.stage, activity.attemptNumber])

  useEffect(() => {
    const el = feedListRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [activity.feed.length, activity.checking, current?.stage, activity.attemptNumber])

  // Determine whether to show the Judge Card and Hero Celebration Stamp
  const showJudge = !cleanMode && frame.arrived && (activity.checking || frame.resolved) && activity.visibleChecks.length > 0
  const showClearedStamp = frame.resolved && current?.cleared && !overview
  const showFailedStamp = frame.resolved && current && !current.cleared && !overview
  const showRetryStamp = !frame.resolved && activity.justRetrying && !overview

  const toolBudget = stageMeta?.toolBudget ?? 10
  const stageClockLimit = stageMeta?.seconds ?? 180
  const firstTryWorth = Math.round((stageMeta?.basePoints ?? (100 * (1 + 0.5 * ((current?.tier || 1) - 1)))) * 1.2)
  const currentTools = activity.currentTry?.tools ?? 0
  const toolRatio = Math.min(1, currentTools / Math.max(1, toolBudget))
  const overBudget = currentTools > toolBudget

  return (
    <div className={`broadcast-hud ${cleanMode ? 'clean-mode' : ''}`}>
      {/* TOP BAR: Brand + Run Selector on left, Compact Navigation Pills on right */}
      <div className="hud-top">
        <div className="hud-top-left">
          <div className="brand-lockup">
            <div className="brand-bars" aria-hidden="true">
              <span style={{ height: '42%' }} />
              <span style={{ height: '72%' }} />
              <span style={{ height: '100%' }} />
            </div>
            <div>
              <div className="brand-title">AGENTIC BOARD</div>
              <div className="brand-sub">a coding-agent benchmark</div>
            </div>
          </div>
          <RunSelectorPill
            run={run}
            runs={runs}
            loading={loadingRun}
            onSelectRun={onSelectRun}
            onSelectDemo={onSelectDemo}
          />
        </div>

        <div className="hud-top-right">
          <button type="button" className="glass-btn" onClick={() => onOpenView('results')}>
            Results <kbd>R</kbd>
          </button>
          <button type="button" className="glass-btn" onClick={() => onOpenView('worlds')}>
            Worlds <kbd>W</kbd>
          </button>
          <button type="button" className="glass-btn" onClick={() => onOpenView('replay')}>
            Chart <kbd>S</kbd>
          </button>
          <button type="button" className="glass-btn" onClick={() => onOpenView('tests')}>
            How it works <kbd>H</kbd>
          </button>
          <button type="button" className={`glass-btn ${overview ? 'active' : ''}`} onClick={onToggleOverview}>
            Overview <kbd>O</kbd>
          </button>
          <button type="button" className={`glass-btn ${cleanMode ? 'active' : ''}`} onClick={onToggleClean} title="Toggle Clean Cinema HUD">
            Clean <kbd>C</kbd>
          </button>
        </div>
      </div>

      {/* UPPER-LEFT: Compact Live Agent Activity Status Pill */}
      {current && !overview && (
        <div className={`status-pill glass-card status-${activity.statusKind}`}>
          <div className="status-orb" aria-hidden="true">
            <span className="status-orb-core" />
            <span className="status-orb-ring" />
          </div>
          <div className="status-copy">
            <strong>{activity.statusVerb}</strong>
            <span>{activity.statusSub}</span>
          </div>
        </div>
      )}

      {/* TOP-CENTER: Judge Verification Card ("THE JUDGE CHECKS THE WORK") */}
      {showJudge && (
        <div className="judge-card glass-card" key={`${current?.stage}-${activity.attemptNumber}`}>
          <div className="judge-header">
            <span>THE JUDGE CHECKS THE WORK</span>
            <span className="judge-tally">
              {activity.visibleChecks.filter((c) => c.ok).length}/{activity.allChecks.length} passed
            </span>
          </div>
          <ul className="judge-list" ref={judgeListRef}>
            {activity.visibleChecks.map((check, i) => (
              <li key={`${check.name}-${i}`} className={check.ok ? 'ok' : 'fail'}>
                <span className="judge-mark">{check.ok ? '✓' : '×'}</span>
                <span className="judge-name">{check.name}</span>
                <span className="judge-detail">{check.detail || (check.ok ? 'ok' : 'failed')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* CENTER HERO VERDICT STAMP ("CLEARED", "RETRY", "FAILED") */}
      {showClearedStamp && (
        <div className="hero-stamp cleared" key={`cleared-${current.stage}`}>
          <div className="hero-stamp-inner">
            <div className="hero-stamp-title">CLEARED</div>
            <div className="hero-stamp-sub">
              {current.attempts === 1 ? 'first try' : `attempt ${current.attempts}`}
              {current.timedOut ? ' · deadline verified' : ''}
              {' · '}+{SCORE_FMT.format(current.points)} pts
            </div>
          </div>
        </div>
      )}

      {showRetryStamp && (
        <div className="hero-stamp retry" key={`retry-${current.stage}-${activity.attemptNumber}`}>
          <div className="hero-stamp-inner">
            <div className="hero-stamp-title">TRY {activity.attemptNumber}</div>
            <div className="hero-stamp-sub">learning from judge feedback</div>
          </div>
        </div>
      )}

      {showFailedStamp && (
        <div className="hero-stamp failed" key={`failed-${current.stage}`}>
          <div className="hero-stamp-inner">
            <div className="hero-stamp-title">{current.status === 'incomplete' ? 'TIME UP' : 'RUN ENDED'}</div>
            <div className="hero-stamp-sub">
              {current.status === 'incomplete' ? 'stage clock expired' : `stopped after ${current.attempts} attempts`}
            </div>
          </div>
        </div>
      )}

      {/* LOWER-LEFT: "WHAT THE AI IS DOING" Live Paced Action Feed */}
      {!cleanMode && current && !overview && (
        <section className="feed-card glass-card" aria-label="What the AI is doing">
          <div className="feed-header">
            <span className="card-kicker">WHAT THE AI IS DOING</span>
            <span className="feed-meta">
              Attempt {activity.attemptNumber} of {stageMeta?.attempts ?? 3} · {activity.currentTry?.tools ?? 0} tools
            </span>
          </div>
          <ul className="feed-list" ref={feedListRef}>
            <li className="feed-row intro">
              <span className="feed-icon-start">▸</span>
              <span className="feed-target">
                {frame.arrived ? 'The AI gets to work.' : `Advancing to ${current.name || current.stage}…`}
              </span>
            </li>
            {activity.feed.map((step) => {
              const meta = ACTION_META[step.kind] || ACTION_META.READ
              return (
                <li key={step.id} className="feed-row step-enter">
                  <span
                    className="feed-badge"
                    style={{ color: meta.color, background: meta.bg, borderColor: meta.border }}
                  >
                    {step.kind}
                  </span>
                  <span className="feed-target">{step.target}</span>
                </li>
              )
            })}
            {activity.checking && (
              <li className="feed-row step-enter">
                <span
                  className="feed-badge"
                  style={{ color: ACTION_META.CHECK.color, background: ACTION_META.CHECK.bg, borderColor: ACTION_META.CHECK.border }}
                >
                  JUDGE
                </span>
                <span className="feed-target">Running hidden verification oracle…</span>
              </li>
            )}
          </ul>
        </section>
      )}

      {/* RIGHT COLUMN: Scoreboard Card + Stage Detail Card */}
      {!cleanMode && (
        <aside className="hud-right-stack">
          {/* UPPER-RIGHT SCOREBOARD */}
          <section className="score-card glass-card" aria-label="Scoreboard">
            <div className={`score-headline ${scorePopping ? 'pop' : ''}`}>
              <span className="score-value">{SCORE_FMT.format(displayScore)}</span>
              <span className="score-max">/ {INT_FMT.format(liveStats.maxPts)} pts</span>
            </div>

            <div className="score-kpis">
              <div className="kpi">
                <strong>{liveStats.cleared}<span>/{liveStats.totalStages}</span></strong>
                <label>STAGES CLEARED</label>
              </div>
              <div className="kpi">
                <strong>{liveStats.firstTryRate == null ? '—' : `${liveStats.firstTryRate}%`}</strong>
                <label>FIRST-TRY RATE</label>
              </div>
              <div className="kpi">
                <strong>{liveStats.feedbackRate == null ? '—' : `${liveStats.feedbackRate}%`}</strong>
                <label>LEARNS FROM FEEDBACK</label>
              </div>
            </div>

            <div className="world-bars">
              {liveStats.worlds.map((w) => {
                const pct = w.total ? Math.round((w.cleared / w.total) * 100) : 0
                return (
                  <div key={w.world} className="world-bar-item">
                    <div className="world-bar-top">
                      <span>WORLD {w.world}</span>
                      <strong>{w.cleared}/{w.total}</strong>
                    </div>
                    <div className="world-bar-track">
                      <div className="world-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* MIDDLE-RIGHT STAGE BRIEF CARD */}
          {current && !overview && (
            <section className="stage-card glass-card" aria-label="Current stage details">
              <div className="stage-card-kicker">
                WORLD {location?.world ?? current.world ?? 1} · LEVEL {location?.level ?? current.level ?? current.index}
              </div>
              <h2 className="stage-card-title">{current.name || current.stage}</h2>
              {region && (
                <div className="stage-region-pill" style={{ '--pill-color': region.color }}>
                  {region.label}
                </div>
              )}

              <div className="stage-section">
                <div className="stage-section-label">THE TASK</div>
                <p>{stageMeta?.description || `Complete stage ${levelLabel(current, worldScores)} within the workspace constraints.`}</p>
              </div>

              <div className="stage-section">
                <div className="stage-section-label">HOW THE JUDGE CHECKS IT</div>
                <p>{stageMeta?.measurement || 'Runs deterministic automated oracle checks against the submitted workspace.'}</p>
              </div>

              <div className="stage-card-footer">
                <RadialTimer
                  elapsed={activity.stage?.seconds ?? 0}
                  limit={stageClockLimit}
                />

                <div className="stage-budget-col">
                  <div className="budget-label-row">
                    <span className="stage-section-label">TOOL BUDGET</span>
                    <span className={`budget-count ${overBudget ? 'over' : ''}`}>
                      {currentTools} of {toolBudget} tools
                    </span>
                  </div>
                  <div className="budget-bar-track">
                    <div
                      className={`budget-bar-fill ${overBudget ? 'over' : ''}`}
                      style={{ width: `${Math.round(toolRatio * 100)}%` }}
                    />
                  </div>

                  <div className="attempts-block">
                    <span className="stage-section-label">ATTEMPTS</span>
                    <div className="attempt-diamonds" aria-label="Attempt diamonds">
                      {[0, 1, 2].map((i) => {
                        const res = frame.attempts[i]
                        const isActive = frame.attempting && i === frame.attempts.length
                        const cls = res === 'pass' ? 'pass'
                          : res ? 'fail'
                            : isActive ? 'active' : 'unused'
                        return <span key={i} className={`diamond ${cls}`} title={`Attempt ${i + 1}: ${cls}`} />
                      })}
                    </div>
                    <div className="worth-line">worth {INT_FMT.format(firstTryWorth)} pts on the first try</div>
                  </div>
                </div>
              </div>
            </section>
          )}
        </aside>
      )}
    </div>
  )
}
