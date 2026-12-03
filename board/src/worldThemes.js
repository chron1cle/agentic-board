// Modular, swappable world themes defining each world's path geometry,
// road architecture, platform silhouette, color palette, lighting, and 3D backdrop.

function twilightPath(level) {
  const spacing = 4.6
  const x = level * spacing
  const z = Math.sin(level * 0.68) * 2.2 - level * 0.35
  const y = level * 0.22 + Math.sin(level * 0.55) * 0.25
  const dz = Math.cos(level * 0.68) * 2.2 * 0.68 - 0.35
  return { x, y, z, angle: Math.atan2(dz, spacing) }
}

/** World 2 — Sharp alternating zig-zag rail-switchyard layout. */
function zigzagPath(level) {
  const spacing = 4.85
  const x = level * spacing
  const z = level % 2 === 0 ? 2.65 : -2.65
  const y = level * 0.14
  const nextZ = (level + 1) % 2 === 0 ? 2.65 : -2.65
  return { x, y, z, angle: Math.atan2(nextZ - z, spacing) }
}

/** World 3 — Stepped ascending industrial forge terraces (3-stage tiers with vertical lifts). */
function terracePath(level) {
  const spacing = 4.75
  const tier = Math.floor(level / 3)
  const col = level % 3
  const x = level * spacing
  const z = tier % 2 === 0 ? -1.9 + col * 1.9 : 1.9 - col * 1.9
  const y = tier * 1.55 + col * 0.1
  return { x, y, z, angle: tier % 2 === 0 ? 0.32 : -0.32, isTerraceLift: level > 0 && col === 0 }
}

/** World 4 — High-altitude sweeping aurora wave ridge climbing toward the zenith. */
function auroraPath(level) {
  const spacing = 5.0
  const x = level * spacing
  const z = Math.cos(level * 0.92) * 3.35
  const y = level * 0.34 + Math.sin(level * 0.92) * 0.45
  const dz = -Math.sin(level * 0.92) * 3.35 * 0.92
  return { x, y, z, angle: Math.atan2(dz, spacing) }
}

const WORLD_1 = {
  id: 1,
  key: 'twilight',
  label: 'World 1 · Coding Foundations',
  backdrop: 'twilight',
  roadStyle: 'ribbon',
  platformStyle: 'disc',
  path: twilightPath,
  accent: '#ffd876',
  secondary: '#c4b5fd',
  deck: '#3b337a',
  surface: '#28215c',
  rock: '#241b54',
  roadBase: '#272259',
  roadCenter: '#393478',
  roadRail: '#6560ad',
  roadCleared: '#ffe68a',
  sky: ['#2a1f6e', '#593b9e'],
  horizon: '#e07a8f',
  mountains: ['#352473', '#49328f', '#6643ab'],
  valley: '#2a1d5e',
  fog: '#3d2a80',
  ambient: '#dcd2ff',
  sun: '#fff2d6',
  hemiSky: '#bfa8ff',
  hemiGround: '#2c1e66',
  particleColors: ['#ffe999', '#ffd073', '#fff7de', '#c8b6ff'],
}

export const WORLD_THEMES = {
  1: WORLD_1,
  2: {
    id: 2,
    key: 'switchyard',
    label: 'World 2 · The Switchyard',
    backdrop: 'switchyard',
    roadStyle: 'rail-zigzag',
    platformStyle: 'relay-pad',
    path: zigzagPath,
    accent: '#38e8ff',
    secondary: '#ffaa3b',
    deck: '#133152',
    surface: '#0b1e38',
    rock: '#0d2240',
    roadBase: '#0e2542',
    roadCenter: '#183c63',
    roadRail: '#2e6b9c',
    roadCleared: '#5bf0ff',
    sky: ['#07142e', '#103c66'],
    horizon: '#1ab8d6',
    mountains: ['#0b2142', '#10305c', '#18467a'],
    valley: '#081830',
    fog: '#0d2c52',
    ambient: '#a5e7ff',
    sun: '#d4f6ff',
    hemiSky: '#4bd8ff',
    hemiGround: '#0a1c38',
    particleColors: ['#38e8ff', '#7bf6ff', '#ffbb55', '#e0faff'],
  },
  3: {
    id: 3,
    key: 'deepworks',
    label: 'World 3 · The Deep Works',
    backdrop: 'deepworks',
    roadStyle: 'forge-terrace',
    platformStyle: 'forge-hex',
    path: terracePath,
    accent: '#ffae42',
    secondary: '#ff6a3d',
    deck: '#5c2c24',
    surface: '#2b151a',
    rock: '#3b191b',
    roadBase: '#361a1e',
    roadCenter: '#4f2726',
    roadRail: '#9e5334',
    roadCleared: '#ffc85c',
    sky: ['#240c18', '#6e2324'],
    horizon: '#ff7b3b',
    mountains: ['#38141c', '#541e22', '#7a2f26'],
    valley: '#260e14',
    fog: '#4d1b20',
    ambient: '#ffd2b3',
    sun: '#ffe0b2',
    hemiSky: '#ff965a',
    hemiGround: '#2e1014',
    particleColors: ['#ff9f43', '#ff6348', '#ffe082', '#ffbe76'],
  },
  4: {
    id: 4,
    key: 'aurora',
    label: 'World 4 · Aurora Observatory',
    backdrop: 'aurora',
    roadStyle: 'starbridge',
    platformStyle: 'crystal-prism',
    path: auroraPath,
    accent: '#64f7c8',
    secondary: '#b388ff',
    deck: '#1b3f63',
    surface: '#102542',
    rock: '#182b54',
    roadBase: '#122c4f',
    roadCenter: '#1e4b70',
    roadRail: '#4690a8',
    roadCleared: '#88fce0',
    sky: ['#08122e', '#114a5c'],
    horizon: '#45d9b8',
    mountains: ['#102247', '#173866', '#265c87'],
    valley: '#0b1838',
    fog: '#123854',
    ambient: '#c7f5ff',
    sun: '#e6fffb',
    hemiSky: '#75f7d4',
    hemiGround: '#111e47',
    particleColors: ['#6ef7cc', '#b8f2ff', '#c299ff', '#ffffff'],
  },
}

export function worldTheme(world) {
  return WORLD_THEMES[world] || WORLD_1
}
