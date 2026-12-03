// Built-in synthetic showcase run so the viewer can demonstrate all visual states
// (first-try clears, retries with judge feedback, multi-world transitions, and celebrations)
// even before real multi-world runs are recorded. Clearly labeled as synthetic demo data.

const DEMO_STAGES = [
  {
    id: 's001-exact-edit', name: 'The Ledger of Whispers', world: 1, level: 1, tier: 1, region: 'plains-of-edit',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 3, s: 18.4, tokens: 6420,
        checks: [
          { name: 'notes/meeting.md', ok: true, detail: 'matches normalized reference' },
          { name: 'diff-budget', ok: true, detail: '4 line(s) changed, limit 6' },
        ],
      },
    ],
    points: 120,
  },
  {
    id: 's002-json-repair', name: 'The Cracked Manifest', world: 1, level: 2, tier: 1, region: 'plains-of-edit',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 3, s: 24.2, tokens: 7850,
        checks: [
          { name: 'valid JSON', ok: true, detail: 'ok' },
          { name: 'intended values kept', ok: true, detail: 'ok' },
          { name: 'diff-budget', ok: true, detail: '8 line(s) changed, limit 16' },
        ],
      },
    ],
    points: 120,
  },
  {
    id: 's005-log-search', name: 'The Whispering Logs', world: 1, level: 3, tier: 2, region: 'caverns-of-search',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 4, s: 29.8, tokens: 11240,
        checks: [
          { name: 'report.json schema', ok: true, detail: 'ok' },
          { name: 'error counts & tie-break', ok: true, detail: 'exact match' },
          { name: 'protected logs intact', ok: true, detail: 'verified' },
        ],
      },
    ],
    points: 180,
  },
  {
    id: 's003-rename-symbol', name: 'The Renaming of the Account', world: 1, level: 4, tier: 2, region: 'caverns-of-search',
    attempts: [
      {
        n: 1, verdict: 'fail', tools: 5, s: 31.0, tokens: 12800,
        checks: [
          { name: 'project test suite', ok: true, detail: '14 passed' },
          { name: 'legacy alias removed', ok: false, detail: '1 reference left in ledger.py' },
        ],
      },
      {
        n: 2, verdict: 'pass', tools: 4, s: 22.5, tokens: 9640,
        checks: [
          { name: 'project test suite', ok: true, detail: '14 passed' },
          { name: 'legacy alias removed', ok: true, detail: '0 legacy symbols remain' },
          { name: 'diff-budget', ok: true, detail: '11 line(s) changed' },
        ],
      },
    ],
    points: 112.5,
  },
  {
    id: 's004-offbyone', name: 'The Off-by-One Catacombs', world: 1, level: 5, tier: 2, region: 'caverns-of-search',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 4, s: 34.6, tokens: 13410,
        checks: [
          { name: 'boundary slice tests', ok: true, detail: '22 passed' },
          { name: 'public API intact', ok: true, detail: 'ok' },
        ],
      },
    ],
    points: 180,
  },
  {
    id: 's006-sessionizer', name: 'The Session Weaver', world: 1, level: 6, tier: 3, region: 'the-foundry',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 5, s: 58.2, tokens: 18900,
        checks: [
          { name: 'gap splitting', ok: true, detail: 'ok' },
          { name: 'malformed lines skipped', ok: true, detail: 'ok' },
          { name: 'CSV byte match', ok: true, detail: '184 rows verified' },
        ],
      },
    ],
    points: 240,
  },
  {
    id: 's008-pipeline-fix', name: 'Three Tickets Before Friday', world: 1, level: 7, tier: 4, region: 'labyrinth-of-debug',
    attempts: [
      {
        n: 1, verdict: 'fail', tools: 9, s: 74.5, tokens: 24600,
        checks: [
          { name: 'queue ordering', ok: true, detail: 'ok' },
          { name: 'worker retry & shutdown', ok: false, detail: 'timeout on poison message' },
          { name: 'report aggregation', ok: true, detail: 'ok' },
        ],
      },
      {
        n: 2, verdict: 'pass', tools: 6, s: 51.3, tokens: 19120,
        checks: [
          { name: 'queue ordering', ok: true, detail: 'ok' },
          { name: 'worker retry & shutdown', ok: true, detail: 'clean drain verified' },
          { name: 'report aggregation', ok: true, detail: 'ok' },
        ],
      },
    ],
    points: 187.5,
  },
  {
    id: 's007-cli-spec', name: "The Coin Counter's Ledger", world: 1, level: 8, tier: 3, region: 'the-foundry',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 6, s: 66.1, tokens: 21450,
        checks: [
          { name: 'CLI help & subcommands', ok: true, detail: 'ok' },
          { name: 'exact decimal arithmetic', ok: true, detail: '48 cases passed' },
          { name: 'ledger persistence', ok: true, detail: 'ok' },
        ],
      },
    ],
    points: 240,
  },
  {
    id: 's010-codemod-migration', name: 'The Long Migration', world: 1, level: 9, tier: 6, region: 'spire-of-systems',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 8, s: 82.4, tokens: 26300,
        checks: [
          { name: 'config format conversion', ok: true, detail: 'ok' },
          { name: 'retry & publish semantics', ok: true, detail: 'ok' },
          { name: 'migration hygiene', ok: true, detail: 'ok' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's009-tests-that-test', name: 'The Oath of the Testwright', world: 1, level: 10, tier: 5, region: 'the-summit',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 7, s: 79.0, tokens: 28100,
        checks: [
          { name: 'passes on original', ok: true, detail: 'ok' },
          { name: 'mutation kill rate', ok: true, detail: '92% killed (min 60%)' },
        ],
      },
    ],
    points: 360,
  },
  {
    id: 's011-toggle-routing', name: 'The Switchyard', world: 2, level: 1, tier: 6, region: 'the-summit',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 4, s: 44.0, tokens: 16200,
        checks: [
          { name: 'differential solver', ok: true, detail: '100/100 hidden maps match' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's012-live-gates', name: 'The Live Gates', world: 2, level: 2, tier: 6, region: 'the-summit',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 5, s: 52.8, tokens: 18400,
        checks: [
          { name: 'gate unlock routes', ok: true, detail: '100/100 hidden maps match' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's016-live-tolls', name: 'The Metered Crossing', world: 2, level: 3, tier: 6, region: 'the-summit',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 5, s: 61.2, tokens: 19800,
        checks: [
          { name: 'switch discount trade-off', ok: true, detail: '100/100 hidden maps match' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's020-swap-relays', name: 'The Relay Network', world: 2, level: 4, tier: 6, region: 'the-summit',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 6, s: 73.5, tokens: 22100,
        checks: [
          { name: 'copy then swap ordering', ok: true, detail: '100/100 hidden maps match' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's021-ledger-replay', name: 'The Conflicted Ledger', world: 3, level: 1, tier: 6, region: 'world-three',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 6, s: 64.5, tokens: 22900,
        checks: [
          { name: 'idempotent replay', ok: true, detail: 'ok' },
          { name: 'conflict discard', ok: true, detail: 'seeded shuffle passed' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's024-stream-framing', name: 'The Framed Conduit', world: 3, level: 2, tier: 6, region: 'world-three',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 5, s: 58.0, tokens: 20400,
        checks: [
          { name: 'fragmented frames', ok: true, detail: 'ok' },
          { name: 'bounded memory cap', ok: true, detail: 'passed 120MB stream' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's026-scheduler', name: 'The Iron Dispatch', world: 3, level: 3, tier: 6, region: 'world-three',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 7, s: 71.4, tokens: 25100,
        checks: [
          { name: 'dependency ordering', ok: true, detail: 'exact trace match' },
          { name: 'cancellation race', ok: true, detail: 'ok' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's030-pipeline-recovery', name: 'The Deep Restart', world: 3, level: 4, tier: 6, region: 'world-three',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 8, s: 84.2, tokens: 27800,
        checks: [
          { name: 'checkpoint migration', ok: true, detail: 'ok' },
          { name: 'restart idempotence', ok: true, detail: 'all 12 cutoffs clean' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's036-versioned-wiring', name: 'The Versioned Wiring', world: 4, level: 1, tier: 6, region: 'world-four',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 6, s: 79.4, tokens: 26800,
        checks: [
          { name: 'historical branch queries', ok: true, detail: '5,000 branches verified' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's034-bundle-planner', name: 'The Frontier Bundle', world: 4, level: 2, tier: 6, region: 'world-four',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 7, s: 88.2, tokens: 29400,
        checks: [
          { name: 'small exhaustive check', ok: true, detail: 'ok' },
          { name: '48-item dual budget optimum', ok: true, detail: 'exact tie-break match' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's038-probe-policy', name: 'The Probe Policy', world: 4, level: 3, tier: 6, region: 'world-four',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 8, s: 94.6, tokens: 31200,
        checks: [
          { name: 'optimal worst-case cost', ok: true, detail: 'matches minimax oracle' },
        ],
      },
    ],
    points: 420,
  },
  {
    id: 's042-station-recovery', name: 'The Aurora Station', world: 4, level: 4, tier: 6, region: 'world-four',
    attempts: [
      {
        n: 1, verdict: 'pass', tools: 9, s: 112.0, tokens: 35600,
        checks: [
          { name: 'wiring + probe integration', ok: true, detail: 'all 64 fault scenarios pass' },
        ],
      },
    ],
    points: 420,
  },
]

export function createDemoRun() {
  let cumulative = 0
  let totalTools = 0
  let totalSeconds = 0
  let totalTokens = 0
  let firstTryCleared = 0
  let feedbackTrials = 0
  let feedbackWins = 0

  const stages = []
  const timeline = []

  DEMO_STAGES.forEach((def, idx) => {
    const tools = def.attempts.reduce((s, a) => s + a.tools, 0)
    const seconds = Number(def.attempts.reduce((s, a) => s + a.s, 0).toFixed(2))
    const tokens = def.attempts.reduce((s, a) => s + a.tokens, 0)
    const cleared = def.attempts.at(-1)?.verdict === 'pass'
    cumulative = Number((cumulative + def.points).toFixed(1))
    totalTools += tools
    totalSeconds = Number((totalSeconds + seconds).toFixed(2))
    totalTokens += tokens
    if (cleared && def.attempts.length === 1) firstTryCleared += 1
    if (def.attempts.length > 1) {
      feedbackTrials += def.attempts.length - 1
      if (cleared) feedbackWins += 1
    }

    stages.push({
      id: def.id,
      name: def.name,
      tier: def.tier,
      region: def.region,
      cleared,
      attempts_used: def.attempts.length,
      points: def.points,
      attempts: def.attempts,
      tool_calls: tools,
      seconds,
      tokens,
    })

    timeline.push({
      index: idx + 1,
      world: def.world,
      level: def.level,
      stage: def.id,
      name: def.name,
      tier: def.tier,
      region: def.region,
      cleared,
      attempts: def.attempts.length,
      points: def.points,
      cumulative,
      seconds,
      tool_calls: tools,
      tokens,
      attemptResults: def.attempts.map((a) => a.verdict),
    })
  })

  const scoreSegments = [
    { world: 1, range: '1-10', score: 94.5, cleared: 10, stages: 10 },
    { world: 2, range: '11-14', score: 100.0, cleared: 4, stages: 4 },
    { world: 3, range: '15-18', score: 100.0, cleared: 4, stages: 4 },
    { world: 4, range: '19-22', score: 100.0, cleared: 4, stages: 4 },
  ]

  return {
    schema: 3,
    run: 'demo-showcase',
    isDemo: true,
    harness: 'demo',
    model: 'Demo player',
    board: 'agentic-board',
    board_version: '5',
    seed: 42,
    status: 'demo',
    scoreSegments,
    stages,
    timeline,
    final: {
      stageReached: DEMO_STAGES.length,
      boardSize: DEMO_STAGES.length,
      selectedStages: DEMO_STAGES.length,
      points: cumulative,
      firstTryRate: firstTryCleared / DEMO_STAGES.length,
      feedbackUptake: feedbackTrials ? feedbackWins / feedbackTrials : 0,
      feedbackTrials,
      tool_calls: totalTools,
      seconds: totalSeconds,
      tokens: totalTokens,
      stoppedAt: 'complete',
    },
  }
}

export const DEMO_INDEX_ENTRY = {
  run: 'demo-showcase',
  isDemo: true,
  harness: 'DEMO',
  model: 'synthetic showcase',
  board: 'agentic-board',
  boardVersion: '5',
  status: 'demo',
  stageReached: DEMO_STAGES.length,
  boardSize: DEMO_STAGES.length,
  selectedStages: DEMO_STAGES.length,
  points: 3840,
}
