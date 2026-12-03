import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { loadCatalog, loadIndex, loadRun } from './api.js'
import { createDemoRun, DEMO_INDEX_ENTRY } from './demoShowcase.js'
import {
  replayActivity, replayActivityRows, replayFrame, replayProgress,
  replaySchedule, replaySeconds, worldLocation,
} from './layout.js'
import Scene from './Scene.jsx'
import BroadcastHud from './BroadcastHud.jsx'
import TimelineDock from './TimelineDock.jsx'
import Results from './Results.jsx'
import WorldViewer from './WorldViewer.jsx'
import ScoreReplay from './ScoreReplay.jsx'
import { HowToGuide, TestsGuide } from './Guide.jsx'
import { worldTheme } from './worldThemes.js'

const VIEWS = ['board', 'replay', 'results', 'worlds', 'tests', 'how-to']

function useReplayClock(schedule, playing, speed, onFinish) {
  const [progress, setProgress] = useState(-1)
  const head = useRef(-1)
  const secondsRef = useRef(0)
  const speedRef = useRef(speed)
  speedRef.current = speed
  const scheduleRef = useRef(schedule)
  scheduleRef.current = schedule

  const seek = useCallback((position) => {
    head.current = position
    secondsRef.current = replaySeconds(scheduleRef.current, position)
    setProgress(position)
  }, [])

  useEffect(() => {
    if (!playing || !schedule.segments.length) return undefined
    let raf
    let previous = performance.now()
    secondsRef.current = replaySeconds(schedule, head.current)
    const step = (now) => {
      const dt = Math.max(0, Math.min(0.25, (now - previous) / 1000))
      secondsRef.current += dt * speedRef.current
      previous = now
      const nextProgress = replayProgress(schedule, secondsRef.current)
      head.current = nextProgress
      setProgress(nextProgress)
      if (secondsRef.current < schedule.seconds) raf = requestAnimationFrame(step)
      else onFinish()
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [schedule, playing, onFinish])

  return [progress, seek]
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = (event) => setReduced(event.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return reduced
}

function viewFromHash() {
  const hash = (window.location.hash || '').replace(/^#\/?/, '')
  return VIEWS.includes(hash) ? hash : 'board'
}

function urlParam(name) {
  try {
    return new URLSearchParams(window.location.search).get(name)
  } catch {
    return null
  }
}

export default function App() {
  const [index, setIndex] = useState(null)
  const [error, setError] = useState('')
  const [catalog, setCatalog] = useState(null)
  const [catalogError, setCatalogError] = useState('')
  const [entry, setEntry] = useState(null)
  const [run, setRun] = useState(null)
  const [loadingRun, setLoadingRun] = useState(null)
  const [runError, setRunError] = useState('')
  const requestId = useRef(0)

  const [view, setView] = useState(viewFromHash)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [overview, setOverview] = useState(false)
  const [cleanMode, setCleanMode] = useState(false)
  const reducedMotion = useReducedMotion()

  const timeline = run?.timeline || []
  const length = timeline.length
  const pause = useCallback(() => setPlaying(false), [])
  const activityRows = useMemo(() => replayActivityRows(run), [run])
  const schedule = useMemo(() => replaySchedule(activityRows, 1), [activityRows])
  const [progress, seek] = useReplayClock(schedule, playing, speed, pause)
  const frame = replayFrame(timeline, progress)
  const activity = replayActivity(activityRows, frame)

  const selectStage = useCallback((position) => {
    pause()
    seek(position)
  }, [pause, seek])

  const refresh = useCallback(() => {
    loadIndex().then((data) => {
      setIndex(data)
      setError('')
      setRunError('')
    }).catch((e) => {
      // Even if no saved runs index is reachable, allow demo showcase mode gracefully
      setIndex({ runs: [] })
      setError('')
      setRunError(String(e.message || e))
    })
  }, [])

  const refreshCatalog = useCallback(() => {
    loadCatalog().then((data) => {
      setCatalog(data)
      setCatalogError('')
    }).catch((e) => setCatalogError(String(e.message || e)))
  }, [])

  useEffect(refresh, [refresh])
  useEffect(refreshCatalog, [refreshCatalog])

  const go = useCallback((next) => {
    setView(next)
    window.location.hash = `#/${next}`
  }, [])

  useEffect(() => {
    const onHash = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const openDemo = useCallback((autoplay = true, initialPos = null) => {
    requestId.current += 1
    setRunError('')
    setLoadingRun(null)
    const demo = createDemoRun()
    setEntry(DEMO_INDEX_ENTRY)
    setRun(demo)
    seek(initialPos != null ? initialPos : -1)
    setPlaying(autoplay)
  }, [seek])

  const openRun = useCallback(async (next, autoplay = true, initialPos = null) => {
    if (next?.isDemo || next?.run === 'demo-showcase') {
      openDemo(autoplay, initialPos)
      return
    }
    const request = ++requestId.current
    pause()
    setRunError('')
    setLoadingRun(next.run)
    try {
      const data = await loadRun(next)
      if (request !== requestId.current) return
      setEntry(next)
      setRun(data)
      seek(initialPos != null ? initialPos : (autoplay ? -1 : Math.max(0, (data.timeline?.length || 1) - 1)))
      setPlaying(autoplay && Boolean(data.timeline?.length))
    } catch {
      if (request === requestId.current) {
        setRunError(`Could not open “${next.run}”. Choose another run or watch the Demo Showcase.`)
      }
    } finally {
      if (request === requestId.current) setLoadingRun(null)
    }
  }, [pause, seek, openDemo])

  // Initial load: honor ?run=<id> (including ?run=demo-showcase) and optional ?at=<progress>
  useEffect(() => {
    if (!index || entry || loadingRun) return
    const requested = urlParam('run')
    const atRaw = urlParam('at')
    const atPos = atRaw != null && Number.isFinite(Number(atRaw)) ? Number(atRaw) : null
    const autoplay = atPos == null
    if (requested === 'demo-showcase') {
      openDemo(autoplay, atPos)
      return
    }
    if (requested) {
      const found = index.runs?.find((r) => r.run === requested)
      if (found) {
        openRun(found, autoplay, atPos)
        return
      }
    }
    if (index.runs?.length) {
      openRun(index.runs[0], autoplay, atPos)
    } else {
      openDemo(autoplay, atPos)
    }
  }, [index, entry, loadingRun, openRun, openDemo])

  const restart = useCallback(() => {
    seek(-1)
    setPlaying(true)
  }, [seek])

  const togglePlay = useCallback(() => {
    if (!length) return
    if (playing) pause()
    else if (progress >= length - 1 - 0.01) restart()
    else setPlaying(true)
  }, [length, playing, pause, progress, restart])

  const chooseFromResults = (picked, replay) => {
    go('board')
    openRun(picked, replay)
  }

  // Broadcast keyboard shortcuts for smooth YouTube recording & presenting
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      if (e.key === 'Escape' && view !== 'board') {
        go('board')
        return
      }
      if (view !== 'board') return

      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
      } else if (e.key === 'o' || e.key === 'O') {
        setOverview((v) => !v)
      } else if (e.key === 'c' || e.key === 'C') {
        setCleanMode((v) => !v)
      } else if (e.key === 'r' || e.key === 'R') {
        go('results')
      } else if (e.key === 'w' || e.key === 'W') {
        go('worlds')
      } else if (e.key === 's' || e.key === 'S') {
        go('replay')
      } else if (e.key === 'h' || e.key === 'H') {
        go('tests')
      } else if (['1', '2', '4', '8'].includes(e.key)) {
        setSpeed(Number(e.key))
      } else if (e.key === 'ArrowRight' && length) {
        selectStage(Math.min(length - 1, frame.index + 1))
      } else if (e.key === 'ArrowLeft' && length) {
        selectStage(Math.max(-1, frame.index - 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, go, togglePlay, length, frame.index, selectStage])

  const worldScores = entry?.scoreSegments ?? run?.scoreSegments
  const current = frame.row
  const location = current && worldLocation(current, worldScores)
  const theme = worldTheme(location?.world ?? current?.world ?? 1)
  const playerName = run?.isDemo
    ? 'Demo player'
    : run ? (run.model || run.harness || run.run) : ''

  // Main immersive full-viewport 3D broadcast board view
  if (view === 'board') {
    return (
      <div
        className="board-stage"
        style={{
          '--sky-top': theme.sky[0],
          '--sky-bottom': theme.sky[1],
          '--sky-horizon': theme.horizon || '#b85c87',
          '--sky-valley': theme.valley || '#352473',
        }}
      >
        <div className="board-canvas-full">
          {run ? (
            <Canvas camera={{ position: [2, 5.5, 12], fov: 46 }} dpr={[1, 2]}>
              <Scene
                timeline={timeline}
                worlds={worldScores}
                progress={progress}
                frame={frame}
                activity={activity}
                playing={playing}
                reducedMotion={reducedMotion}
                onSelect={selectStage}
                playerName={playerName}
                overview={overview}
              />
            </Canvas>
          ) : (
            <div className="board-loading">Loading adventure board…</div>
          )}
        </div>

        <BroadcastHud
          run={run}
          runs={index?.runs || []}
          loadingRun={loadingRun}
          catalog={catalog}
          timeline={timeline}
          worldScores={worldScores}
          progress={progress}
          frame={frame}
          activity={activity}
          overview={overview}
          cleanMode={cleanMode}
          reducedMotion={reducedMotion}
          onToggleOverview={() => setOverview((v) => !v)}
          onToggleClean={() => setCleanMode((v) => !v)}
          onOpenView={go}
          onSelectRun={(picked) => openRun(picked, true)}
          onSelectDemo={() => openDemo(true)}
        />

        {run && (
          <TimelineDock
            timeline={timeline}
            worldScores={worldScores}
            schedule={schedule}
            progress={progress}
            frame={frame}
            activity={activity}
            playing={playing}
            speed={speed}
            onTogglePlay={togglePlay}
            onRestart={restart}
            onSpeedChange={setSpeed}
            onSeek={(pos) => { pause(); seek(pos) }}
          />
        )}
      </div>
    )
  }

  // Secondary views share the cohesive twilight-indigo glass shell
  const catalogView = ['worlds', 'tests', 'how-to'].includes(view)

  return (
    <div className="app secondary-shell">
      <header className="secondary-header">
        <button type="button" className="brand-lockup brand-btn" onClick={() => go('board')}>
          <div className="brand-bars" aria-hidden="true">
            <span style={{ height: '42%' }} />
            <span style={{ height: '72%' }} />
            <span style={{ height: '100%' }} />
          </div>
          <div>
            <div className="brand-title">AGENTIC BOARD</div>
            <div className="brand-sub">
              {run ? `${run.harness} · ${run.model}` : 'a coding-agent benchmark'}
            </div>
          </div>
        </button>

        <nav className="secondary-nav">
          <button type="button" className="glass-btn" onClick={() => go('board')}>← Back to Board</button>
          <button type="button" className={`glass-btn ${view === 'replay' ? 'active' : ''}`} onClick={() => go('replay')}>Score Chart</button>
          <button type="button" className={`glass-btn ${view === 'results' ? 'active' : ''}`} onClick={() => go('results')}>
            Results {index ? `(${index.runs.length})` : ''}
          </button>
          <button type="button" className={`glass-btn ${view === 'worlds' ? 'active' : ''}`} onClick={() => go('worlds')}>Worlds</button>
          <button type="button" className={`glass-btn ${view === 'tests' ? 'active' : ''}`} onClick={() => go('tests')}>Tests</button>
          <button type="button" className={`glass-btn ${view === 'how-to' ? 'active' : ''}`} onClick={() => go('how-to')}>How to Run</button>
          <button type="button" className="glass-btn" onClick={catalogView ? refreshCatalog : refresh}>Reload</button>
        </nav>
      </header>

      {catalogView ? (
        catalogError ? (
          <div className="error" role="alert"><b>Guide unavailable.</b><p>{catalogError}</p></div>
        ) : catalog ? (
          view === 'worlds' ? <WorldViewer board={catalog.board} reducedMotion={reducedMotion} />
            : view === 'tests' ? <TestsGuide board={catalog.board} />
              : <HowToGuide connectors={catalog.connectors} />
        ) : <div className="loading">Loading guide…</div>
      ) : error ? (
        <div className="error"><b>No data to show.</b><p>{error}</p></div>
      ) : view === 'results' ? (
        <Results
          index={index}
          current={entry}
          onOpen={(picked) => chooseFromResults(picked, false)}
          onReplay={(picked) => chooseFromResults(picked, true)}
        />
      ) : (
        <div className="score-replay-shell">
          <ScoreReplay timeline={timeline} worlds={worldScores} progress={Math.min(Math.max(0, length - 1), progress)} />
          {run && (
            <TimelineDock
              timeline={timeline}
              worldScores={worldScores}
              schedule={schedule}
              progress={progress}
              frame={frame}
              activity={activity}
              playing={playing}
              speed={speed}
              onTogglePlay={togglePlay}
              onRestart={restart}
              onSpeedChange={setSpeed}
              onSeek={(pos) => { pause(); seek(pos) }}
            />
          )}
        </div>
      )}
    </div>
  )
}
