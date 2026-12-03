// Stage-specific visual iconography, 3D scenery archetypes, and fallback descriptions
// so every stage on the board has a recognizable identity in video replays.

export const STAGE_VISUALS = {
  's001-exact-edit': {
    icon: 'quill',
    prop: 'scriptorium',
    files: ['notes/meeting.md'],
    actions: [
      { kind: 'READ', target: 'notes/meeting.md' },
      { kind: 'EDIT', target: 'notes/meeting.md' },
      { kind: 'READ', target: 'notes/meeting.md' },
    ],
  },
  's002-json-repair': {
    icon: 'json',
    prop: 'scriptorium',
    files: ['config/app.json', 'schema.json'],
    actions: [
      { kind: 'READ', target: 'config/app.json' },
      { kind: 'EDIT', target: 'config/app.json' },
      { kind: 'RUN', target: 'python3 -m json.tool config/app.json' },
    ],
  },
  's003-rename-symbol': {
    icon: 'tag',
    prop: 'cavern',
    files: ['src/accounts.py', 'src/ledger.py', 'tests/test_accounts.py'],
    actions: [
      { kind: 'SEARCH', target: 'grep account symbol references' },
      { kind: 'EDIT', target: 'src/accounts.py' },
      { kind: 'EDIT', target: 'src/ledger.py' },
      { kind: 'TEST', target: 'pytest tests/test_accounts.py' },
    ],
  },
  's004-offbyone': {
    icon: 'bug',
    prop: 'cavern',
    files: ['src/catalogue.py', 'tests/test_catalogue.py'],
    actions: [
      { kind: 'READ', target: 'src/catalogue.py' },
      { kind: 'TEST', target: 'inspect boundary edge cases' },
      { kind: 'EDIT', target: 'src/catalogue.py' },
      { kind: 'TEST', target: 'pytest tests/test_catalogue.py' },
    ],
  },
  's005-log-search': {
    icon: 'search',
    prop: 'cavern',
    files: ['logs/proxy.log', 'report.json'],
    actions: [
      { kind: 'SEARCH', target: 'scan logs/proxy.log' },
      { kind: 'RUN', target: 'aggregate error counts & latency' },
      { kind: 'WRITE', target: 'report.json' },
    ],
  },
  's006-sessionizer': {
    icon: 'weave',
    prop: 'foundry',
    files: ['sessionizer.py', 'sample.log'],
    actions: [
      { kind: 'READ', target: 'sample.log' },
      { kind: 'WRITE', target: 'sessionizer.py' },
      { kind: 'RUN', target: 'python3 sessionizer.py < sample.log' },
      { kind: 'TEST', target: 'verify CSV session boundaries' },
    ],
  },
  's007-cli-spec': {
    icon: 'terminal',
    prop: 'foundry',
    files: ['budget.py', 'SPEC.md'],
    actions: [
      { kind: 'READ', target: 'SPEC.md' },
      { kind: 'WRITE', target: 'budget.py' },
      { kind: 'RUN', target: 'python3 budget.py --help' },
      { kind: 'TEST', target: 'verify add / spend / report' },
    ],
  },
  's008-pipeline-fix': {
    icon: 'wrench',
    prop: 'labyrinth',
    files: ['pipeline/queue.py', 'pipeline/worker.py', 'pipeline/report.py'],
    actions: [
      { kind: 'SEARCH', target: 'trace queue & worker failures' },
      { kind: 'READ', target: 'pipeline/worker.py' },
      { kind: 'EDIT', target: 'pipeline/queue.py' },
      { kind: 'EDIT', target: 'pipeline/worker.py' },
      { kind: 'TEST', target: 'run pipeline test suite' },
    ],
  },
  's009-tests-that-test': {
    icon: 'shield',
    prop: 'spire',
    files: ['pricing.py', 'tests/test_pricing.py'],
    actions: [
      { kind: 'READ', target: 'pricing.py' },
      { kind: 'WRITE', target: 'tests/test_pricing.py' },
      { kind: 'TEST', target: 'verify branch & edge assertions' },
      { kind: 'EDIT', target: 'tests/test_pricing.py' },
    ],
  },
  's010-codemod-migration': {
    icon: 'rocket',
    prop: 'summit',
    files: ['config/service.yaml', 'src/publisher.py', 'src/client.py'],
    actions: [
      { kind: 'SEARCH', target: 'audit legacy SDK calls' },
      { kind: 'EDIT', target: 'config/service.yaml' },
      { kind: 'EDIT', target: 'src/publisher.py' },
      { kind: 'TEST', target: 'verify retry & migration checks' },
    ],
  },
}

const REGION_ICON_FALLBACK = {
  'plains-of-edit': 'quill',
  'caverns-of-search': 'search',
  'the-foundry': 'weave',
  'labyrinth-of-debug': 'wrench',
  'spire-of-systems': 'shield',
  'world-three': 'gear',
  'world-four': 'radar',
  'the-summit': 'crown',
  summit: 'crown',
}

const REGION_PROP_FALLBACK = {
  'plains-of-edit': 'scriptorium',
  'caverns-of-search': 'cavern',
  'the-foundry': 'foundry',
  'labyrinth-of-debug': 'labyrinth',
  'spire-of-systems': 'spire',
  'world-three': 'deepworks',
  'world-four': 'aurora',
  'the-summit': 'summit',
  summit: 'summit',
}

export function stageVisual(stageId, region, world) {
  if (STAGE_VISUALS[stageId]) return STAGE_VISUALS[stageId]

  // World 2: The Switchyard — distinct props per routing rule group (gates, tolls, signal relays)
  if (world === 2 || (stageId && /^s0(1[1-9]|20)-/.test(stageId))) {
    const isToll = stageId?.includes('toll') || stageId?.includes('terminal')
    const isSignal = stageId?.includes('copy') || stageId?.includes('swap')
    const icon = isToll ? 'toll' : isSignal ? 'signal' : stageId?.includes('gate') ? 'gate' : 'switch'
    const prop = isToll ? 'switch-toll' : isSignal ? 'switch-relay' : 'switch-gate'
    return {
      icon,
      prop,
      files: ['solver.py', 'tests/sample.txt'],
      actions: [
        { kind: 'READ', target: 'README.md & routing rules' },
        { kind: 'WRITE', target: 'solver.py' },
        { kind: 'RUN', target: 'python3 solver.py < sample.in' },
        { kind: 'TEST', target: 'verify shortest-path switch states' },
      ],
    }
  }

  // World 3: The Deep Works — distinct industrial props per engineering domain
  if (world === 3 || region === 'world-three') {
    const isVault = stageId?.includes('ledger') || stageId?.includes('storage') || stageId?.includes('migrat')
    const isClock = stageId?.includes('sched') || stageId?.includes('plan') || stageId?.includes('sdk')
    const icon = stageId?.includes('ledger') || stageId?.includes('report') ? 'ledger'
      : stageId?.includes('time') || stageId?.includes('sched') ? 'clock'
        : stageId?.includes('stream') ? 'stream'
          : stageId?.includes('migrat') || stageId?.includes('compat') ? 'rocket'
            : 'gear'
    const prop = isVault ? 'deep-vault' : isClock ? 'deep-clockwork' : 'deep-conveyor'
    return {
      icon,
      prop,
      files: ['src/service.py', 'tests/'],
      actions: [
        { kind: 'SEARCH', target: 'inspect workspace modules' },
        { kind: 'READ', target: 'src/service.py' },
        { kind: 'EDIT', target: 'implement state invariants' },
        { kind: 'TEST', target: 'run seeded verification suite' },
      ],
    }
  }

  // World 4: Aurora Observatory — distinct scientific observatory props per frontier task
  if (world === 4 || region === 'world-four') {
    const isRadar = stageId?.includes('wiring') || stageId?.includes('sensor')
    const isDome = stageId?.includes('station') || stageId?.includes('probe') || stageId?.includes('noisy')
    const icon = stageId?.includes('station') ? 'crown'
      : isRadar || isDome ? 'radar'
        : stageId?.includes('portfolio') || stageId?.includes('bundle') ? 'shield'
          : 'cpu'
    const prop = isRadar ? 'aurora-radar' : isDome ? 'aurora-dome' : 'aurora-orrery'
    return {
      icon,
      prop,
      files: ['src/engine.py', 'tests/'],
      actions: [
        { kind: 'READ', target: 'analyze constraint specification' },
        { kind: 'WRITE', target: 'src/engine.py' },
        { kind: 'RUN', target: 'benchmark algorithmic solver' },
        { kind: 'TEST', target: 'validate edge & scale cases' },
      ],
    }
  }

  return {
    icon: REGION_ICON_FALLBACK[region] || 'terminal',
    prop: REGION_PROP_FALLBACK[region] || 'scriptorium',
    files: ['workspace/'],
    actions: [
      { kind: 'READ', target: 'inspect task brief & files' },
      { kind: 'EDIT', target: 'apply solution changes' },
      { kind: 'TEST', target: 'verify workspace behavior' },
    ],
  }
}

/** Generate clean, deterministic paced activity steps for an attempt. */
export function buildAttemptFeed(stageId, region, world, attempt, totalTools) {
  const vis = stageVisual(stageId, region, world)
  const base = vis.actions
  const count = Math.max(1, Math.min(8, totalTools || base.length))
  const steps = []

  // First step is always entering/reading
  for (let i = 0; i < count; i++) {
    const template = base[i % base.length]
    let target = template.target
    if (i >= base.length) {
      const checkName = attempt?.checks?.[i % (attempt.checks.length || 1)]?.name
      target = checkName ? `verify ${checkName}` : `refine ${template.target}`
    }
    steps.push({
      id: i,
      kind: template.kind,
      target,
    })
  }
  return steps
}

export const ACTION_META = {
  READ: { color: '#60a5fa', bg: 'rgba(59, 130, 246, 0.22)', border: 'rgba(96, 165, 250, 0.45)', verb: 'READING' },
  SEARCH: { color: '#c084fc', bg: 'rgba(168, 85, 247, 0.22)', border: 'rgba(192, 132, 252, 0.45)', verb: 'SEARCHING' },
  EDIT: { color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.22)', border: 'rgba(251, 191, 36, 0.45)', verb: 'WRITING' },
  WRITE: { color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.22)', border: 'rgba(251, 191, 36, 0.45)', verb: 'WRITING' },
  RUN: { color: '#38bdf8', bg: 'rgba(14, 165, 233, 0.22)', border: 'rgba(56, 189, 248, 0.45)', verb: 'RUNNING' },
  TEST: { color: '#4ade80', bg: 'rgba(34, 197, 94, 0.22)', border: 'rgba(74, 222, 128, 0.45)', verb: 'TESTING' },
  CHECK: { color: '#34d399', bg: 'rgba(16, 185, 129, 0.22)', border: 'rgba(52, 211, 153, 0.45)', verb: 'JUDGING' },
}

export function StageIconSvg({ icon = 'terminal', size = 22, color = 'currentColor' }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  }

  switch (icon) {
    case 'quill':
      return (
        <svg {...common}>
          <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" />
          <line x1="16" y1="8" x2="2" y2="22" />
          <line x1="17.5" y1="15" x2="9" y2="15" />
        </svg>
      )
    case 'json':
      return (
        <svg {...common}>
          <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" />
          <path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
        </svg>
      )
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      )
    case 'tag':
      return (
        <svg {...common}>
          <path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.42 0l7.58-7.58a1 1 0 0 0 0-1.42L12 2z" />
          <circle cx="7" cy="7" r="1.5" fill={color} />
        </svg>
      )
    case 'bug':
      return (
        <svg {...common}>
          <rect x="8" y="6" width="8" height="13" rx="4" />
          <path d="M19 10h-3M8 10H5M19 15h-3M8 15H5M10 6l-1.5-2.5M14 6l1.5-2.5" />
        </svg>
      )
    case 'weave':
      return (
        <svg {...common}>
          <path d="M4 6h16M4 12h10M4 18h16" />
          <circle cx="18" cy="12" r="2.5" />
        </svg>
      )
    case 'wrench':
      return (
        <svg {...common}>
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      )
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      )
    case 'rocket':
      return (
        <svg {...common}>
          <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
          <path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
        </svg>
      )
    case 'switch':
      return (
        <svg {...common}>
          <rect x="2" y="7" width="20" height="10" rx="5" />
          <circle cx="17" cy="12" r="3" fill={color} />
        </svg>
      )
    case 'gate':
      return (
        <svg {...common}>
          <path d="M4 20V8a8 8 0 0 1 16 0v12" />
          <line x1="9" y1="20" x2="9" y2="11" />
          <line x1="15" y1="20" x2="15" y2="11" />
        </svg>
      )
    case 'toll':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v8M9.5 10.5c0-1 1-1.5 2.5-1.5s2.5.5 2.5 1.5-1 1.5-2.5 1.5-2.5.5-2.5 1.5 1 1.5 2.5 1.5 2.5-.5 2.5-1.5" />
        </svg>
      )
    case 'signal':
      return (
        <svg {...common}>
          <path d="M5 17l5-5-5-5" />
          <path d="M19 7l-5 5 5 5" />
        </svg>
      )
    case 'ledger':
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          <line x1="9" y1="7" x2="16" y2="7" />
          <line x1="9" y1="11" x2="14" y2="11" />
        </svg>
      )
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" />
        </svg>
      )
    case 'stream':
      return (
        <svg {...common}>
          <path d="M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0" />
          <path d="M2 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0" />
          <path d="M2 7c2-3 4-3 6 0s4 3 6 0 4-3 6 0" />
        </svg>
      )
    case 'gear':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.5" />
          <path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" />
        </svg>
      )
    case 'radar':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
          <line x1="12" y1="12" x2="18.5" y2="5.5" />
        </svg>
      )
    case 'cpu':
      return (
        <svg {...common}>
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <rect x="9.5" y="9.5" width="5" height="5" />
          <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
        </svg>
      )
    case 'crown':
      return (
        <svg {...common}>
          <path d="M3 18h18l-2-10-4.5 4L12 5l-2.5 7L5 8l-2 10z" />
        </svg>
      )
    case 'terminal':
    default:
      return (
        <svg {...common}>
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      )
  }
}
