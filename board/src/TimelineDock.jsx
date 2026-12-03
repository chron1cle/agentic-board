import { useCallback, useRef } from 'react'
import { formatClock, levelLabel, replaySeconds, resolvedIndex, worldLocation } from './layout.js'

const SPEEDS = [1, 2, 4, 8, 16]

export default function TimelineDock({
  timeline, worldScores, schedule, progress, frame, activity, playing, speed,
  onTogglePlay, onRestart, onSpeedChange, onSeek,
}) {
  const trackRef = useRef()
  const length = timeline.length
  const maxProgress = Math.max(0, length - 1)
  const clamped = Math.max(-1, Math.min(maxProgress, progress))
  const percent = length > 0 ? ((clamped + 1) / length) * 100 : 0
  const resolved = resolvedIndex(progress)

  const elapsedReplay = replaySeconds(schedule, clamped)
  const totalReplay = schedule.seconds

  const seekFromClientX = useCallback((clientX) => {
    if (!trackRef.current || !length) return
    const rect = trackRef.current.getBoundingClientRect()
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)))
    onSeek(-1 + frac * length)
  }, [length, onSeek])

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    seekFromClientX(e.clientX)
  }

  const onPointerMove = (e) => {
    if (e.buttons !== 1) return
    seekFromClientX(e.clientX)
  }

  const current = frame.row
  const stageTag = current
    ? `${levelLabel(current, worldScores)} ${frame.resolved ? (current.cleared ? 'cleared' : 'stopped') : activity.checking ? 'judging' : `attempt ${activity.attemptNumber}`}`
    : 'ready'

  return (
    <div className="timeline-dock glass-card" role="region" aria-label="Replay controls">
      <div className="dock-left">
        <button
          type="button"
          className={`dock-play-btn ${playing ? 'playing' : ''}`}
          onClick={onTogglePlay}
          disabled={!length}
          aria-label={playing ? 'Pause replay' : 'Play replay'}
          title="Play / Pause (Space)"
        >
          {playing ? '❚❚' : progress >= maxProgress - 0.01 ? '↻' : '▶'}
        </button>

        <button
          type="button"
          className="dock-restart-btn"
          onClick={onRestart}
          disabled={!length}
          aria-label="Restart replay"
          title="Restart from beginning"
        >
          ⏮
        </button>

        <div className="dock-speeds" role="group" aria-label="Playback speed">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              className={`speed-pill ${speed === s ? 'active' : ''}`}
              onClick={() => onSpeedChange(s)}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {/* Segmented glowing visual timeline scrubber */}
      <div
        ref={trackRef}
        className="dock-scrubber"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        role="slider"
        aria-label="Replay timeline"
        aria-valuemin={0}
        aria-valuemax={length}
        aria-valuenow={Math.round((clamped + 1) * 10) / 10}
        tabIndex={0}
      >
        <div className="scrubber-rail">
          <div className="scrubber-fill" style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
        </div>

        {/* Stage verdict tick notches along the timeline */}
        <div className="scrubber-ticks" aria-hidden="true">
          {timeline.map((row, i) => {
            const left = ((i + 0.78) / Math.max(1, length)) * 100
            const loc = worldLocation(row, worldScores)
            const prevLoc = i > 0 ? worldLocation(timeline[i - 1], worldScores) : null
            const isWorldBoundary = i > 0 && (loc?.world ?? row.world) !== (prevLoc?.world ?? timeline[i - 1]?.world)
            const reached = i <= resolved
            const hadRetry = (row.attemptResults?.length || 0) > 1
            const cls = !row.cleared
              ? 'fail'
              : hadRetry
                ? 'retry-pass'
                : 'pass'
            return (
              <span
                key={row.stage}
                className={`scrubber-tick ${cls} ${reached ? 'reached' : ''} ${isWorldBoundary ? 'world-break' : ''}`}
                style={{ left: `${left}%` }}
                title={`${levelLabel(row, worldScores)} · ${row.name || row.stage}`}
              />
            )
          })}
        </div>

        {/* Glowing circular playhead orb */}
        <div
          className="scrubber-thumb"
          style={{ left: `${Math.max(0, Math.min(100, percent))}%` }}
        />
      </div>

      <div className="dock-readout">
        <span className="dock-stage-tag">{stageTag}</span>
        <span className="dock-sep">·</span>
        <span className="dock-clock">{formatClock(elapsedReplay)} / {formatClock(totalReplay)}</span>
      </div>
    </div>
  )
}
