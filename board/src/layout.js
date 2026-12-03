import { ACTION_META, buildAttemptFeed } from './stageVisuals.jsx'
import { worldTheme } from './worldThemes.js'

// Shared layout & deterministic replay timing so the 3D adventure board,
// broadcast HUD, judge card, scrubber, and secondary views all stay in exact sync.

export const REGIONS = {
  'plains-of-edit': { label: 'Plains of Edit', color: '#ffd479', look: 'tidy scriptorium' },
  'caverns-of-search': { label: 'Caverns of Search', color: '#8ab4ff', look: 'lantern-lit tunnels' },
  'the-foundry': { label: 'The Foundry', color: '#ff9f5a', look: 'forges and sparks' },
  'labyrinth-of-debug': { label: 'Labyrinth of Debug', color: '#f472b6', look: 'broken machinery' },
  'spire-of-systems': { label: 'Spire of Systems', color: '#6ee7b7', look: 'interlocking gears' },
  'world-three': { label: 'The Deep Works', color: '#ffc171', look: 'amber terraces' },
  'world-four': { label: 'Aurora Observatory', color: '#7bf7c8', look: 'aurora ridge' },
  'the-summit': { label: 'The Summit', color: '#c4b5fd', look: 'storm and a single beacon' },
}

export const REGION_ORDER = Object.keys(REGIONS)

export function regionOf(name, world) {
  if (world === 4) return REGIONS['world-four']
  if (world === 3 && (!name || name === 'world-three')) return REGIONS['world-three']
  if (world === 2 && (name === 'summit' || name === 'the-summit')) {
    return { label: 'The Switchyard', color: '#6be7ff', look: 'signal relays & gates' }
  }
  return REGIONS[name === 'summit' ? 'the-summit' : name] || { label: name || 'Uncharted', color: '#94a3b8', look: '' }
}

/** Lay out each played level using its world's signature path geometry.
 *  Multi-world runs chain seamlessly left-to-right so each world keeps its own
 *  silhouette (storybook curve, zig-zag switchyard, stepped forge terraces, aurora wave). */
export function layout(timeline, worlds = []) {
  let prevWorld = null
  let localIndex = 0
  let origin = [0, 0, 0]
  let lastPos = [0, 0, 0]

  return timeline.map((row, i) => {
    const location = worldLocation(row, worlds)
    const world = location?.world ?? row.world ?? 1
    const theme = worldTheme(world)

    if (prevWorld !== null && world !== prevWorld) {
      localIndex = 0
      const startPt = theme.path(0)
      origin = [lastPos[0] + 6.4 - startPt.x, lastPos[1] + 0.4 - startPt.y, lastPos[2] - startPt.z]
    }

    const pt = theme.path(localIndex)
    const position = [origin[0] + pt.x, origin[1] + pt.y, origin[2] + pt.z]
    lastPos = position
    prevWorld = world
    localIndex += 1

    return {
      ...row,
      world,
      level: location?.level ?? row.level ?? localIndex,
      localIndex: localIndex - 1,
      isTerraceLift: Boolean(pt.isTerraceLift),
      index0: i,
      position,
      angle: pt.angle || 0,
    }
  })
}

export function stageVerdict(row) {
  if (row?.cleared) return 'pass'
  return row?.status === 'incomplete' ? 'incomplete' : 'fail'
}

export const ARRIVAL = 0.22
export const RESOLUTION = 0.76
export const FINISH_HOLD = 0.35
const ATTEMPT_END = 0.74
const WORK_SHARE = 0.72

export function resolvedIndex(progress) {
  return Math.floor(progress + (1 - RESOLUTION) + Number.EPSILON)
}

/** The current stage occupies one unit, ending at its zero-based index. */
export function replayFrame(timeline, progress) {
  if (!timeline.length) {
    return { index: 0, row: null, phase: 0, arrived: false, resolved: false, attempting: false, attempts: [] }
  }
  const index = Math.max(0, Math.min(timeline.length - 1, Math.ceil(progress)))
  const row = timeline[index]
  const phase = progress - index + 1
  const attempts = row?.attemptResults || []
  const count = Math.max(1, attempts.length)
  const visible = phase >= ATTEMPT_END
    ? attempts.length
    : Math.max(0, Math.floor((phase - ARRIVAL) * count / (ATTEMPT_END - ARRIVAL)))
  return {
    index,
    row,
    phase,
    arrived: phase >= ARRIVAL,
    resolved: resolvedIndex(progress) >= index,
    attempting: phase >= ARRIVAL && visible < attempts.length,
    attempts: attempts.slice(0, visible),
  }
}

/** Hero piece hops along a bouncy parabolic arc between platforms and settles on arrival. */
export function pieceAt(points, frame, reducedMotion) {
  if (!points.length) return [0, 1, 0]
  const b = points[frame.index].position
  const a = points[frame.index - 1]?.position || [b[0] - 4.4, b[1] - 0.3, b[2] + 1.2]
  const t = Math.max(0, Math.min(1, frame.phase / ARRIVAL))
  const eased = t * t * (3 - 2 * t)
  const hop = reducedMotion ? 0 : Math.sin(Math.PI * t) * 1.65
  return [
    a[0] + (b[0] - a[0]) * eased,
    a[1] + (b[1] - a[1]) * eased + 1.05 + hop,
    a[2] + (b[2] - a[2]) * eased,
  ]
}

export function scoreAt(timeline, progress) {
  if (!timeline.length) return 0
  const idx = resolvedIndex(progress)
  if (idx < 0) return 0
  return timeline[Math.min(timeline.length - 1, idx)]?.cumulative || 0
}

export function maxBoardPoints(timeline, catalogStages) {
  const byId = new Map((catalogStages || []).map((s) => [s.id, s]))
  if (!timeline.length) return 0
  return Math.round(timeline.reduce((sum, row) => {
    const meta = byId.get(row.stage)
    const base = meta?.basePoints ?? (100 * (1 + 0.5 * ((row.tier || 1) - 1)))
    return sum + base * 1.2
  }, 0))
}

const USAGE_FIELDS = ['tools', 'tokens', 'seconds']

function usage(attempt) {
  return {
    tools: attempt.tools_reported === false ? null : (attempt.tools ?? 0),
    tokens: attempt.tokens_reported === false ? null : (attempt.tokens ?? 0),
    seconds: attempt.s ?? 0,
  }
}

function addUsage(a, b) {
  return Object.fromEntries(USAGE_FIELDS.map((key) => [
    key, a[key] == null || b[key] == null ? null : a[key] + b[key],
  ]))
}

const ZERO_USAGE = { tools: 0, tokens: 0, seconds: 0 }

export function replayActivityRows(run) {
  let previous = ZERO_USAGE
  const recorded = new Map((run?.stages || []).map((stage) => [stage.id, stage]))
  return (run?.timeline || []).map((row) => {
    const stage = recorded.get(row.stage)
    const totals = {
      tools: stage?.attempts?.some((a) => a.tools_reported === false) ? null : stage?.tool_calls ?? row.tool_calls,
      tokens: stage?.attempts?.some((a) => a.tokens_reported === false) ? null : stage?.tokens ?? row.tokens,
      seconds: stage?.seconds ?? row.seconds,
    }
    const attempts = (row.attemptResults || []).map((verdict, i, results) => (
      stage?.attempts?.[i] || {
        n: i + 1,
        verdict,
        ...(results.length === 1 ? { ...totals, s: totals.seconds } : {}),
      }
    ))
    const entry = { previous, totals, attempts, row }
    previous = addUsage(previous, totals)
    return entry
  })
}

function recordedSeconds(attempt) {
  if (attempt.started === false) return 0
  return Number.isFinite(attempt.s) ? Math.max(0, attempt.s) : null
}

/** Map the visual playhead to true 1x recorded attempt seconds plus short visual beats. */
export function replaySchedule(rows, speed = 1) {
  const segments = []
  let progress = -1
  let seconds = 0
  const rate = Math.max(0.25, speed)

  function add(end, duration) {
    const d = Math.max(0.01, duration)
    segments.push({ from: progress, to: end, start: seconds, end: seconds + d })
    progress = end
    seconds += d
  }

  rows.forEach(({ attempts, totals }, i) => {
    const start = i - 1
    const count = Math.max(1, attempts.length)
    const slot = (ATTEMPT_END - ARRIVAL) / count
    const known = attempts.reduce((sum, attempt) => sum + (recordedSeconds(attempt) ?? 0), 0)
    const missing = attempts.filter((attempt) => recordedSeconds(attempt) == null).length
    const fallback = Number.isFinite(totals.seconds) ? Math.max(0, totals.seconds - known) / Math.max(1, missing) : 15

    // 1. Hero hops along road to platform
    add(start + ARRIVAL, 0.85 / rate)

    // 2. Each attempt: true recorded work seconds + judge verification beat
    attempts.forEach((attempt, n) => {
      const begin = start + ARRIVAL + n * slot
      const workDur = (recordedSeconds(attempt) ?? fallback) / rate
      const judgeDur = (attempt.checks?.length ? 1.5 : 0.9) / rate
      add(begin + slot * WORK_SHARE, workDur)
      add(begin + slot, judgeDur)
    })

    // 3. Snap to resolution + hold for CLEARED / FAILED celebration
    add(start + RESOLUTION, 0.06 / rate)
    add(i, 1.6 / rate)
  })

  if (rows.length) add(rows.length - 1 + FINISH_HOLD, 0.65 / rate)
  return { segments, seconds, end: progress }
}

export function replaySeconds(schedule, progress) {
  if (!schedule.segments.length) return 0
  const segment = schedule.segments.find(({ to }) => progress <= to)
  if (!segment) return schedule.seconds
  const span = segment.to - segment.from
  const fraction = span > 0 ? Math.max(0, (progress - segment.from) / span) : 0
  return segment.start + fraction * (segment.end - segment.start)
}

export function replayProgress(schedule, seconds) {
  if (!schedule.segments.length) return -1
  const segment = schedule.segments.find(({ end }) => seconds < end)
  if (!segment) return schedule.end
  const span = segment.end - segment.start
  const fraction = span > 0 ? Math.max(0, (seconds - segment.start) / span) : 0
  return segment.from + fraction * (segment.to - segment.from)
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

export function formatTokens(n) {
  if (n == null) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(Math.round(n))
}

export function replayActivity(rows, frame) {
  const entry = rows[frame.index] || { previous: ZERO_USAGE, totals: ZERO_USAGE, attempts: [], row: null }
  const { previous, totals, attempts, row } = entry
  const count = Math.max(1, attempts.length)
  const shown = frame.attempts.length
  const activeIdx = Math.min(count - 1, shown)
  const attempt = attempts[activeIdx] || null

  const unit = (frame.phase - ARRIVAL) * count / (ATTEMPT_END - ARRIVAL)
  const attemptPhase = frame.arrived ? Math.max(0, Math.min(1, unit - activeIdx)) : 0
  const checking = frame.attempting && attempt?.started !== false && attemptPhase >= WORK_SHARE
  const judgeFraction = checking ? Math.min(1, (attemptPhase - WORK_SHARE) / (1 - WORK_SHARE)) : (frame.resolved ? 1 : 0)
  const fraction = !frame.arrived ? 0 : (frame.resolved ? 1 : (attempt?.started === false ? 0 : Math.min(1, attemptPhase / WORK_SHARE)))

  let stage = attempts.slice(0, shown).reduce((sum, record) => addUsage(sum, usage(record)), ZERO_USAGE)
  let currentTry = ZERO_USAGE
  if (frame.resolved) {
    stage = totals
    currentTry = attempt ? usage(attempt) : totals
  } else if (frame.attempting && attempt && attempt.started !== false) {
    const raw = usage(attempt)
    currentTry = {
      tools: raw.tools == null ? null : Math.max(0, Math.round(raw.tools * fraction)),
      tokens: raw.tokens == null ? null : Math.round(raw.tokens * fraction),
      seconds: Math.round((raw.seconds || 0) * fraction * 10) / 10,
    }
    stage = addUsage(stage, currentTry)
  }

  // Build paced action log for the current attempt
  const allSteps = row ? buildAttemptFeed(row.stage, row.region, row.world, attempt, attempt?.tools ?? totals.tools) : []
  const visibleStepCount = !frame.arrived
    ? 0
    : frame.resolved || checking
      ? allSteps.length
      : Math.min(allSteps.length, Math.max(0, Math.floor(fraction * (allSteps.length + 0.35))))
  const visibleSteps = allSteps.slice(0, visibleStepCount)
  const latestStep = visibleSteps.at(-1) || null

  // Judge checks for display
  const rawChecks = (frame.resolved ? attempts.at(-1)?.checks : attempt?.checks) || []
  const visibleChecksCount = checking
    ? Math.max(1, Math.ceil(judgeFraction * rawChecks.length))
    : frame.resolved
      ? rawChecks.length
      : 0
  const visibleChecks = rawChecks.slice(0, visibleChecksCount)

  // Detect recent attempt failure (while retrying on attempt 2 or 3)
  const justRetrying = frame.attempting && shown > 0 && attemptPhase < 0.16 && frame.attempts[shown - 1] !== 'pass'

  // Determine crisp broadcast status badge
  let statusVerb = 'READY'
  let statusKind = 'idle'
  let statusSub = ''

  if (!row) {
    statusVerb = 'READY'
  } else if (!frame.arrived) {
    statusVerb = 'ADVANCING'
    statusKind = 'moving'
    statusSub = `heading to ${row.name || row.stage}`
  } else if (frame.resolved) {
    if (row.cleared) {
      statusVerb = 'CLEARED'
      statusKind = 'pass'
      statusSub = `+${row.points} pts earned`
    } else if (row.status === 'incomplete') {
      statusVerb = 'TIME UP'
      statusKind = 'warn'
      statusSub = 'stage clock expired'
    } else {
      statusVerb = 'FAILED'
      statusKind = 'fail'
      statusSub = 'run ended here'
    }
  } else if (justRetrying) {
    statusVerb = 'RETRYING'
    statusKind = 'warn'
    statusSub = `feedback received · try ${activeIdx + 1}`
  } else if (checking) {
    statusVerb = 'WAITING'
    statusKind = 'judging'
    statusSub = 'for the judge'
  } else {
    const meta = latestStep ? ACTION_META[latestStep.kind] : null
    statusVerb = meta ? meta.verb : 'THINKING'
    statusKind = latestStep ? latestStep.kind.toLowerCase() : 'thinking'
    const tokText = currentTry.tokens != null ? `${formatTokens(currentTry.tokens)} tokens this try` : 'working on stage'
    const toolText = currentTry.tools != null ? `${currentTry.tools} tool ${currentTry.tools === 1 ? 'call' : 'calls'}` : ''
    statusSub = [tokText, toolText].filter(Boolean).join(' · ')
  }

  const resolvedChecks = attempts[shown - 1]?.checks
  return {
    attempt,
    attemptIndex: activeIdx,
    attemptNumber: activeIdx + 1,
    attemptPhase,
    fraction,
    checking,
    judgeFraction,
    justRetrying,
    stage,
    currentTry,
    total: addUsage(previous, stage),
    feed: visibleSteps,
    latestStep,
    visibleChecks,
    allChecks: rawChecks,
    statusVerb,
    statusKind,
    statusSub,
    checks: resolvedChecks?.length ? { total: resolvedChecks.length, passed: resolvedChecks.filter((c) => c.ok).length } : null,
  }
}

export function worldLocation(row, worlds = []) {
  if (row?.world != null) return { world: row.world, level: row.level }
  for (const world of worlds || []) {
    const [first, last] = world.range.split('-').map(Number)
    if (world.world != null && first <= row.index && row.index <= last) {
      return { world: world.world, level: row.index - first + 1 }
    }
  }
  return null
}

export function levelLabel(row, worlds) {
  const location = worldLocation(row, worlds)
  return location ? `${location.world}-${location.level}` : String(row?.index ?? '')
}

export function worldSelection(selection, worlds) {
  if (!selection) return ''
  const world = worlds?.find((entry) => entry.range === selection)?.world
  return world == null ? `Stages ${selection}` : `World ${world}`
}
