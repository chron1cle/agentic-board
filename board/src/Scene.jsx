import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, OrbitControls, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { ARRIVAL, RESOLUTION, layout, levelLabel, pieceAt, regionOf, resolvedIndex } from './layout.js'
import { StageIconSvg, stageVisual } from './stageVisuals.jsx'
import { worldTheme } from './worldThemes.js'
import { getGlowTexture } from './glowTexture.js'
import WorldBackdrop from './WorldBackdrop.jsx'
import StageProps from './StageProps.jsx'

const GOLD = '#ffd876'
const PASS = '#6ef2b4'
const FAIL = '#ff6b6b'
const CYAN = '#6be7ff'
const UP = [-Math.PI / 2, 0, 0]

function verdictColor(verdict) {
  if (verdict === 'pass') return PASS
  if (verdict === 'budget_exhausted' || verdict === 'incomplete') return GOLD
  return verdict ? FAIL : '#4b4c80'
}

/** Build a smooth elevated 3D flat ribbon mesh along a CatmullRomCurve3. */
function buildRibbonGeometry(curve, width, segments, yOffset = 0, fraction = 1) {
  const count = Math.max(2, Math.floor(segments * Math.max(0.001, Math.min(1, fraction))))
  const positions = []
  const uvs = []
  const indices = []
  const up = new THREE.Vector3(0, 1, 0)
  const right = new THREE.Vector3()
  const half = width / 2

  for (let i = 0; i <= count; i++) {
    const t = (i / count) * Math.max(0.001, Math.min(1, fraction))
    const p = curve.getPointAt(t)
    const tangent = curve.getTangentAt(t).normalize()
    right.crossVectors(tangent, up).normalize()

    positions.push(
      p.x - right.x * half, p.y + yOffset, p.z - right.z * half,
      p.x + right.x * half, p.y + yOffset, p.z + right.z * half,
    )
    uvs.push(0, t, 1, t)
    if (i < count) {
      const a = i * 2
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Build a side rail tube offset to the left or right of the curve. */
function buildRailGeometry(curve, offset, segments, yOffset = 0.05, fraction = 1, radius = 0.055) {
  const count = Math.max(4, Math.floor(segments * Math.max(0.005, Math.min(1, fraction))))
  const pts = []
  const up = new THREE.Vector3(0, 1, 0)
  const right = new THREE.Vector3()
  for (let i = 0; i <= count; i++) {
    const t = (i / count) * Math.max(0.005, Math.min(1, fraction))
    const p = curve.getPointAt(t)
    const tangent = curve.getTangentAt(t).normalize()
    right.crossVectors(tangent, up).normalize()
    pts.push(new THREE.Vector3(p.x + right.x * offset, p.y + yOffset, p.z + right.z * offset))
  }
  const railCurve = new THREE.CatmullRomCurve3(pts)
  return new THREE.TubeGeometry(railCurve, count, radius, 6, false)
}

/* ============================================================================
   PER-WORLD ROAD ARCHITECTURES
   ============================================================================ */

/** Straight-segmented industrial rail tracks with glowing cross-ties (World 2 Zig-Zag Switchyard). */
const RailSegment = memo(function RailSegment({ from, to, lit, theme }) {
  const data = useMemo(() => {
    const a = new THREE.Vector3(from[0], from[1] - 0.14, from[2])
    const b = new THREE.Vector3(to[0], to[1] - 0.14, to[2])
    const dir = b.clone().sub(a)
    const length = dir.length()
    const mid = a.clone().add(b).multiplyScalar(0.5)
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize())
    const tieCount = Math.max(4, Math.floor(length / 0.72))
    const ties = Array.from({ length: tieCount }, (_, i) => {
      const t = (i + 0.5) / tieCount
      return a.clone().lerp(b, t)
    })
    return { length, mid, quat, ties }
  }, [from, to])

  const railColor = lit ? theme.roadCleared : theme.roadRail
  const tieColor = lit ? '#38e8ff' : '#183d66'

  return (
    <group>
      {/* Track ballast bed & twin steel rails */}
      <group position={data.mid} quaternion={data.quat}>
        <mesh position={[0, -0.04, 0]}>
          <boxGeometry args={[1.25, 0.08, data.length]} />
          <meshStandardMaterial color={theme.roadBase} roughness={0.8} metalness={0.35} />
        </mesh>
        {[-0.46, 0.46].map((x) => (
          <mesh key={x} position={[x, 0.07, 0]}>
            <boxGeometry args={[0.1, 0.12, data.length]} />
            <meshStandardMaterial color={railColor} emissive={railColor} emissiveIntensity={lit ? 1.15 : 0.3} metalness={0.7} />
          </mesh>
        ))}
        {/* Center electrified circuit conduit */}
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[0.16, 0.05, data.length]} />
          <meshBasicMaterial color={lit ? '#fff6d4' : '#1d5685'} />
        </mesh>
      </group>
      {/* Railroad cross-ties / sleepers */}
      {data.ties.map((pos, i) => (
        <mesh key={i} position={[pos.x, pos.y + 0.01, pos.z]} quaternion={data.quat}>
          <boxGeometry args={[1.48, 0.07, 0.16]} />
          <meshStandardMaterial color={tieColor} emissive={lit ? '#22d3ee' : '#0b223d'} emissiveIntensity={lit ? 0.65 : 0.15} />
        </mesh>
      ))}
    </group>
  )
})

/** Heavy industrial copper forge bridge with glowing vertical lift rails (World 3 Deep Works). */
const ForgeSegment = memo(function ForgeSegment({ from, to, lit, isLift, theme }) {
  const data = useMemo(() => {
    const a = new THREE.Vector3(from[0], from[1] - 0.16, from[2])
    const b = new THREE.Vector3(to[0], to[1] - 0.16, to[2])
    const dir = b.clone().sub(a)
    const length = dir.length()
    const mid = a.clone().add(b).multiplyScalar(0.5)
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize())
    return { length, mid, quat }
  }, [from, to])

  const glow = lit ? theme.roadCleared : theme.roadRail

  return (
    <group position={data.mid} quaternion={data.quat}>
      {/* Heavy cast-iron girder bridge deck */}
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[1.42, 0.18, data.length]} />
        <meshStandardMaterial color={theme.roadBase} metalness={0.6} roughness={0.65} />
      </mesh>
      {/* Glowing molten brass center trough */}
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.52, 0.04, data.length]} />
        <meshBasicMaterial color={lit ? '#ffe28a' : '#733126'} />
      </mesh>
      {/* Heavy copper side girders (raised higher on terrace lifts!) */}
      {[-0.72, 0.72].map((x) => (
        <mesh key={x} position={[x, isLift ? 0.18 : 0.08, 0]}>
          <boxGeometry args={[0.14, isLift ? 0.34 : 0.16, data.length]} />
          <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={lit ? 0.95 : 0.25} metalness={0.65} />
        </mesh>
      ))}
    </group>
  )
})

/** Curved sweeping road (World 1 Storybook Golden Ribbon OR World 4 Crystalline Starbridge). */
const CurvedRoad = memo(function CurvedRoad({ points, litFraction, theme, starbridge = false, reducedMotion }) {
  const pulseRef = useRef()
  const curve = useMemo(() => {
    if (points.length < 2) return null
    const first = points[0].position
    const last = points[points.length - 1].position
    const pts = [
      new THREE.Vector3(first[0] - 4.2, first[1] - 0.28, first[2] + 0.6),
      ...points.map((p) => new THREE.Vector3(p.position[0], p.position[1] - 0.14, p.position[2])),
      new THREE.Vector3(last[0] + 4.4, last[1] + 0.18, last[2] - 0.5),
    ]
    return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45)
  }, [points])

  const segments = Math.max(56, points.length * 22)

  const baseGeos = useMemo(() => {
    if (!curve) return null
    return {
      deck: buildRibbonGeometry(curve, starbridge ? 1.24 : 1.48, segments, 0, 1),
      center: buildRibbonGeometry(curve, starbridge ? 0.72 : 0.96, segments, 0.025, 1),
      railL: buildRailGeometry(curve, starbridge ? -0.68 : -0.78, segments, 0.07, 1, starbridge ? 0.04 : 0.055),
      railR: buildRailGeometry(curve, starbridge ? 0.68 : 0.78, segments, 0.07, 1, starbridge ? 0.04 : 0.055),
    }
  }, [curve, segments, starbridge])

  const clampedLit = Math.max(0, Math.min(1, litFraction))
  const litGeos = useMemo(() => {
    if (!curve || clampedLit <= 0.005) return null
    return {
      ribbon: buildRibbonGeometry(curve, starbridge ? 0.95 : 1.12, segments, 0.042, clampedLit),
      core: buildRibbonGeometry(curve, 0.56, segments, 0.055, clampedLit),
      railL: buildRailGeometry(curve, starbridge ? -0.68 : -0.78, segments, 0.085, clampedLit, starbridge ? 0.042 : 0.055),
      railR: buildRailGeometry(curve, starbridge ? 0.68 : 0.78, segments, 0.085, clampedLit, starbridge ? 0.042 : 0.055),
    }
  }, [curve, segments, clampedLit, starbridge])

  // Floating diamond prism nodes along World 4's crystalline starbridge
  const starNodes = useMemo(() => {
    if (!starbridge || !curve) return []
    const count = Math.max(8, points.length * 3)
    return Array.from({ length: count }, (_, i) => {
      const t = (i + 0.5) / count
      const p = curve.getPointAt(t)
      return [p.x, p.y - 0.38, p.z]
    })
  }, [starbridge, curve, points.length])

  useFrame(({ clock }) => {
    if (!pulseRef.current || !curve || clampedLit <= 0.05 || reducedMotion) return
    const t = ((clock.elapsedTime * 0.24) % 1) * clampedLit
    const p = curve.getPointAt(t)
    pulseRef.current.position.set(p.x, p.y + 0.18, p.z)
  })

  if (!curve || !baseGeos) return null
  const glowColor = theme.roadCleared

  return (
    <group>
      <mesh geometry={baseGeos.deck}>
        <meshStandardMaterial
          color={theme.roadBase}
          transparent={starbridge}
          opacity={starbridge ? 0.68 : 1}
          roughness={starbridge ? 0.25 : 0.75}
          metalness={starbridge ? 0.4 : 0.25}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={baseGeos.center}>
        <meshStandardMaterial
          color={theme.roadCenter}
          transparent={starbridge}
          opacity={starbridge ? 0.75 : 1}
          roughness={0.55}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={baseGeos.railL}>
        <meshStandardMaterial color={theme.roadRail} emissive={theme.roadRail} emissiveIntensity={starbridge ? 0.9 : 0.45} />
      </mesh>
      <mesh geometry={baseGeos.railR}>
        <meshStandardMaterial color={theme.roadRail} emissive={theme.roadRail} emissiveIntensity={starbridge ? 0.9 : 0.45} />
      </mesh>

      {starNodes.map((pos, i) => (
        <mesh key={i} position={pos}>
          <octahedronGeometry args={[0.16]} />
          <meshStandardMaterial color="#88fce0" emissive="#64f7c8" emissiveIntensity={0.9} />
        </mesh>
      ))}

      {litGeos && (
        <group>
          <mesh geometry={litGeos.ribbon}>
            <meshBasicMaterial color={glowColor} transparent opacity={starbridge ? 0.72 : 0.84} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={litGeos.core}>
            <meshBasicMaterial color="#fffce8" transparent opacity={0.95} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={litGeos.railL}><meshBasicMaterial color={glowColor} /></mesh>
          <mesh geometry={litGeos.railR}><meshBasicMaterial color={glowColor} /></mesh>
          {!reducedMotion && clampedLit > 0.05 && (
            <mesh ref={pulseRef}>
              <sphereGeometry args={[0.16, 10, 10]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          )}
        </group>
      )}
    </group>
  )
})

/** Renders every world's signature road style, plus luminous transition bridges between worlds. */
const WorldRoads = memo(function WorldRoads({ points, activeFloatIndex, preview, reducedMotion }) {
  const groups = useMemo(() => {
    const out = []
    for (const pt of points) {
      const last = out.at(-1)
      if (!last || last.world !== pt.world) {
        out.push({ world: pt.world, startIndex: pt.index0, points: [pt] })
      } else {
        last.points.push(pt)
      }
    }
    return out
  }, [points])

  return (
    <group>
      {groups.map((group, gIdx) => {
        const theme = worldTheme(group.world)
        const gStart = group.startIndex
        const gLen = group.points.length

        // Transition portal bridge from previous world's last stage to this world's first stage
        const prevGroup = gIdx > 0 ? groups[gIdx - 1] : null
        const prevLast = prevGroup?.points.at(-1)
        const currFirst = group.points[0]
        const bridgeLit = preview || activeFloatIndex >= gStart - 0.1

        let roadNode = null
        if (theme.roadStyle === 'rail-zigzag') {
          roadNode = (
            <group>
              {group.points.slice(1).map((pt, i) => (
                <RailSegment
                  key={pt.stage}
                  from={group.points[i].position}
                  to={pt.position}
                  lit={preview || activeFloatIndex >= pt.index0 - 0.25}
                  theme={theme}
                />
              ))}
            </group>
          )
        } else if (theme.roadStyle === 'forge-terrace') {
          roadNode = (
            <group>
              {group.points.slice(1).map((pt, i) => (
                <ForgeSegment
                  key={pt.stage}
                  from={group.points[i].position}
                  to={pt.position}
                  lit={preview || activeFloatIndex >= pt.index0 - 0.25}
                  isLift={pt.isTerraceLift}
                  theme={theme}
                />
              ))}
            </group>
          )
        } else {
          // Curved Ribbon (World 1) or Crystalline Starbridge (World 4)
          const litFrac = preview
            ? 1
            : gLen <= 1
              ? (activeFloatIndex >= gStart ? 1 : 0)
              : Math.max(0, Math.min(1, (activeFloatIndex - gStart + 1) / (gLen + 1)))
          roadNode = (
            <CurvedRoad
              points={group.points}
              litFraction={litFrac}
              theme={theme}
              starbridge={theme.roadStyle === 'starbridge'}
              reducedMotion={reducedMotion}
            />
          )
        }

        return (
          <group key={`${group.world}-${gIdx}`}>
            {prevLast && currFirst && (
              <RailSegment from={prevLast.position} to={currFirst.position} lit={bridgeLit} theme={theme} />
            )}
            {roadNode}
          </group>
        )
      })}
    </group>
  )
})

/* ============================================================================
   PER-WORLD STAGE PEDESTALS
   ============================================================================ */

function SkyBeam({ color = GOLD, reducedMotion }) {
  const outerRef = useRef()
  const innerRef = useRef()
  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (outerRef.current) outerRef.current.material.opacity = 0.13 + Math.sin(t * 2.4) * 0.035
    if (innerRef.current) innerRef.current.material.opacity = 0.24 + Math.sin(t * 3.6 + 1) * 0.05
  })
  return (
    <group position={[0, 7.2, 0]}>
      <mesh ref={outerRef}>
        <cylinderGeometry args={[0.62, 1.55, 14.5, 24, 1, true]} />
        <meshBasicMaterial color={color} transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={innerRef}>
        <cylinderGeometry args={[0.28, 0.92, 14.5, 20, 1, true]} />
        <meshBasicMaterial color="#fff6d4" transparent opacity={0.25} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  )
}

function NeonRing({ radius, width = 0.05, color, y = 0.08, sides = 48, rotY = 0, pulse = false, reducedMotion }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current || !pulse || reducedMotion) return
    const s = 1 + Math.sin(clock.elapsedTime * 3.8) * 0.045
    ref.current.scale.set(s, s, 1)
  })
  return (
    <group rotation={[0, rotY, 0]}>
      <mesh ref={ref} rotation={UP} position={[0, y, 0]}>
        <torusGeometry args={[radius, width, 6, sides]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  )
}

/** Swappable pedestal mesh tailored to each world's visual archetype. */
function PedestalGeometry({ style, theme, active, resolved, cleared, ringColor, reducedMotion }) {
  if (style === 'relay-pad') {
    // World 2: Square/Diamond industrial cyber relay junction pad with corner beacons
    return (
      <group>
        <mesh position={[0, -0.2, 0]} rotation={[0, Math.PI / 4, 0]}>
          <cylinderGeometry args={[1.66, 1.82, 0.36, 4]} />
          <meshStandardMaterial color={theme.deck} roughness={0.45} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 4, 0]}>
          <cylinderGeometry args={[1.44, 1.5, 0.12, 4]} />
          <meshStandardMaterial
            color={active ? '#164675' : theme.surface}
            emissive={active ? '#1e88b5' : resolved && cleared ? '#124d4a' : '#0b2547'}
            emissiveIntensity={active ? 0.95 : 0.45}
            roughness={0.3}
            metalness={0.5}
          />
        </mesh>
        {/* Crisp glowing square circuit rims */}
        <NeonRing radius={1.58} width={active ? 0.065 : 0.042} sides={4} rotY={Math.PI / 4} color={ringColor} y={0.08} pulse={active} reducedMotion={reducedMotion} />
        <NeonRing radius={1.12} width={0.025} sides={4} rotY={Math.PI / 4} color={active ? '#fff7d6' : theme.accent} y={0.095} reducedMotion={reducedMotion} />
        {/* 4 corner signal bollards */}
        {[[-1.08, -1.08], [1.08, -1.08], [-1.08, 1.08], [1.08, 1.08]].map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 0.18, cz]}>
            <cylinderGeometry args={[0.07, 0.09, 0.24, 6]} />
            <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={active ? 1.4 : 0.6} />
          </mesh>
        ))}
      </group>
    )
  }

  if (style === 'forge-hex') {
    // World 3: Heavy hexagonal cast-iron & copper anvil deck with glowing molten under-slit
    return (
      <group>
        <mesh position={[0, -0.34, 0]}>
          <cylinderGeometry args={[1.55, 1.25, 0.42, 6]} />
          <meshStandardMaterial color={theme.rock} roughness={0.8} metalness={0.45} />
        </mesh>
        {/* Glowing molten lava slit */}
        <mesh position={[0, -0.14, 0]}>
          <cylinderGeometry args={[1.64, 1.62, 0.1, 6]} />
          <meshBasicMaterial color={active ? '#ffe082' : '#ff7b3b'} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[1.48, 1.56, 0.22, 6]} />
          <meshStandardMaterial
            color={active ? '#612d28' : theme.surface}
            emissive={active ? '#9e4727' : resolved && cleared ? '#405434' : '#331518'}
            emissiveIntensity={active ? 0.85 : 0.42}
            roughness={0.48}
            metalness={0.55}
          />
        </mesh>
        <NeonRing radius={1.52} width={active ? 0.07 : 0.048} sides={6} color={ringColor} y={0.14} pulse={active} reducedMotion={reducedMotion} />
        <NeonRing radius={1.08} width={0.028} sides={6} color={active ? '#fff5cf' : theme.secondary} y={0.15} reducedMotion={reducedMotion} />
      </group>
    )
  }

  if (style === 'crystal-prism') {
    // World 4: Floating pentagonal ice-crystal observatory prism with tapered crystal spike underside
    return (
      <group>
        {/* Tapered crystalline ice spike underside */}
        <mesh position={[0, -0.78, 0]}>
          <cylinderGeometry args={[1.42, 0.16, 1.35, 5]} />
          <meshStandardMaterial
            color={theme.rock}
            emissive="#1e6378"
            emissiveIntensity={active ? 0.65 : 0.28}
            roughness={0.22}
            metalness={0.35}
          />
        </mesh>
        {/* Frosted glass pentagonal top deck */}
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[1.46, 1.5, 0.16, 5]} />
          <meshStandardMaterial
            color={active ? '#246685' : theme.surface}
            emissive={active ? '#45e6c4' : resolved && cleared ? '#1e6e5c' : '#12395c'}
            emissiveIntensity={active ? 0.78 : 0.36}
            roughness={0.18}
            metalness={0.28}
          />
        </mesh>
        <NeonRing radius={1.52} width={active ? 0.062 : 0.04} sides={5} color={ringColor} y={0.11} pulse={active} reducedMotion={reducedMotion} />
        <NeonRing radius={1.12} width={0.025} sides={5} color={active ? '#ffffff' : theme.secondary} y={0.12} reducedMotion={reducedMotion} />
      </group>
    )
  }

  // World 1: Classic circular storybook stone pedestal
  return (
    <group>
      <mesh rotation={UP} position={[0, -0.34, 0]}>
        <circleGeometry args={[1.95, 32]} />
        <meshBasicMaterial color={active ? theme.accent : '#120d30'} transparent opacity={active ? 0.24 : 0.45} depthWrite={false} />
      </mesh>
      <mesh position={[0, -0.18, 0]}>
        <cylinderGeometry args={[1.52, 1.68, 0.34, 32]} />
        <meshStandardMaterial color={theme.deck} roughness={0.55} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[1.38, 1.44, 0.12, 32]} />
        <meshStandardMaterial
          color={active ? '#372d78' : theme.surface}
          emissive={active ? '#5844b0' : resolved && cleared ? '#1e4d45' : '#1b1642'}
          emissiveIntensity={active ? 0.85 : 0.45}
          roughness={0.35}
          metalness={0.25}
        />
      </mesh>
      <NeonRing radius={1.48} width={active ? 0.065 : 0.042} color={ringColor} y={0.07} pulse={active} reducedMotion={reducedMotion} />
      <NeonRing radius={1.08} width={0.026} color={active ? '#fff5cf' : ringColor} y={0.09} reducedMotion={reducedMotion} />
      {active && <NeonRing radius={1.82} width={0.032} color={theme.accent} y={0.03} pulse reducedMotion={reducedMotion} />}
    </group>
  )
}

const StagePedestal = memo(function StagePedestal({
  row, active, resolved, cleared, failed, showDetail, isRegionStart,
  worlds, overview, onSelect, reducedMotion,
}) {
  const theme = worldTheme(row.world)
  const region = regionOf(row.region, row.world)
  const vis = stageVisual(row.stage, row.region, row.world)
  const ringColor = active ? theme.accent : resolved ? (cleared ? PASS : FAIL) : theme.roadRail
  const label = levelLabel(row, worlds)

  return (
    <group position={row.position}>
      {/* Regional / Test-specific architectural 3D prop directly behind platform */}
      <StageProps
        prop={vis.prop}
        active={active}
        cleared={resolved && cleared}
        index={row.index0}
        reducedMotion={reducedMotion}
      />

      {/* Floating Region Banner above the first stage of each zone */}
      {isRegionStart && showDetail && (
        <Html center position={[0, 4.25, -1.6]} style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
          <div className="region-banner" style={{ '--banner-accent': region.color }}>
            {region.label}
          </div>
        </Html>
      )}

      {/* Clickable world-themed pedestal */}
      <group
        onClick={(event) => { event.stopPropagation(); onSelect(row.index0) }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = 'auto' }}
      >
        <PedestalGeometry
          style={theme.platformStyle}
          theme={theme}
          active={active}
          resolved={resolved}
          cleared={cleared}
          ringColor={ringColor}
          reducedMotion={reducedMotion}
        />
      </group>

      {/* Active stage soaring sky spotlight beam */}
      {active && <SkyBeam color={cleared && resolved ? PASS : failed && resolved ? FAIL : theme.accent} reducedMotion={reducedMotion} />}
      {active && <pointLight color={ringColor} position={[0, 1.2, 0]} intensity={4.5} distance={9} />}

      {/* Floating Stage Emblem Badge (sits neatly below the hovering hero) */}
      {(showDetail || overview) && (
        <Html center position={[0, 0.85, 0.25]} style={{ pointerEvents: 'none' }} zIndexRange={[18, 0]}>
          <div className={`stage-emblem ${active ? 'active' : ''} ${resolved ? (cleared ? 'cleared' : 'failed') : 'upcoming'}`}>
            <StageIconSvg
              icon={vis.icon}
              size={overview ? 16 : 20}
              color={active ? '#fff7d6' : resolved ? (cleared ? '#a7f3d0' : '#fca5a5') : '#d4d6ff'}
            />
            {resolved && cleared && <span className="emblem-badge pass">✓</span>}
            {resolved && failed && <span className="emblem-badge fail">×</span>}
          </div>
        </Html>
      )}

      {/* Stage Level & Name Label cleanly beneath pedestal front rim */}
      {showDetail && (
        <Html center position={[0, -0.95, 2.18]} style={{ pointerEvents: 'none' }} zIndexRange={[14, 0]}>
          <div className={`stage-caption ${active ? 'active' : ''} ${resolved ? (cleared ? 'cleared' : 'failed') : ''}`}>
            <span className="stage-caption-num">{label}</span>
            <span className="stage-caption-name">{row.name || row.stage}</span>
          </div>
        </Html>
      )}
    </group>
  )
})

/* ============================================================================
   HERO AVATAR, WORK FX, CELEBRATIONS, AND CINEMATIC CAMERA
   ============================================================================ */

function HeroAvatar({ position, playerName, state, hopping, accentColor = GOLD, reducedMotion }) {
  const rootRef = useRef()
  const bodyRef = useRef()
  const leftWingRef = useRef()
  const rightWingRef = useRef()
  const antennaRef = useRef()
  const ringsRef = useRef()
  const eyeLeftRef = useRef()
  const eyeRightRef = useRef()
  const glowMap = useMemo(() => getGlowTexture(), [])

  const eyeColor = state === 'pass' ? '#7ef7c0'
    : state === 'fail' ? '#ff7070'
      : state === 'judging' ? '#6be7ff'
        : accentColor

  const auraColor = state === 'pass' ? PASS
    : state === 'fail' ? FAIL
      : state === 'judging' ? CYAN
        : accentColor

  useFrame(({ clock }, delta) => {
    if (!rootRef.current) return
    const t = clock.elapsedTime

    let bobY = 0
    let spinY = 0
    let tiltZ = 0
    let shakeX = 0

    if (!reducedMotion) {
      if (state === 'pass') {
        bobY = Math.abs(Math.sin(t * 7.5)) * 0.45
        spinY = t * 5.2
      } else if (state === 'fail') {
        shakeX = Math.sin(t * 36) * 0.08
        tiltZ = -0.18
      } else if (hopping) {
        tiltZ = -0.22
        bobY = 0.08
      } else if (state === 'working') {
        bobY = Math.sin(t * 5.4) * 0.14
        tiltZ = Math.sin(t * 3.1) * 0.12
        spinY = Math.sin(t * 2.2) * 0.35
      } else {
        bobY = Math.sin(t * 2.8) * 0.11
        spinY = Math.sin(t * 1.1) * 0.18
      }
    }

    rootRef.current.position.set(position[0] + shakeX, position[1] + 1.48 + bobY, position[2])
    if (bodyRef.current) {
      bodyRef.current.rotation.y = spinY
      bodyRef.current.rotation.z = tiltZ
    }
    if (ringsRef.current && !reducedMotion) {
      ringsRef.current.rotation.y += delta * (state === 'working' ? 3.2 : state === 'pass' ? 4.5 : 1.4)
      ringsRef.current.rotation.x = Math.sin(t * 1.6) * 0.25
    }
    if (leftWingRef.current && rightWingRef.current && !reducedMotion) {
      const flap = hopping ? 0.55 : state === 'pass' ? 0.48 + Math.sin(t * 14) * 0.2 : 0.15 + Math.sin(t * 4.5) * 0.08
      leftWingRef.current.rotation.z = flap
      rightWingRef.current.rotation.z = -flap
    }
    if (antennaRef.current && !reducedMotion) {
      const pulse = state === 'working' ? 1.1 + Math.sin(t * 16) * 0.35 : 1 + Math.sin(t * 4) * 0.12
      antennaRef.current.scale.setScalar(pulse)
    }
    if (eyeLeftRef.current && eyeRightRef.current && !reducedMotion) {
      const blinkCycle = t % 4.2
      const eyeScaleY = blinkCycle > 4.05 ? 0.12 : (state === 'pass' ? 1.25 : 1)
      eyeLeftRef.current.scale.y = eyeScaleY
      eyeRightRef.current.scale.y = eyeScaleY
    }
  })

  return (
    <group ref={rootRef} position={[position[0], position[1] + 1.48, position[2]]}>
      <sprite position={[0, 0.22, -0.25]} scale={[2.6, 2.6, 1]}>
        <spriteMaterial map={glowMap} color={auraColor} transparent opacity={0.72} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <group ref={bodyRef}>
        <mesh position={[0, 0.34, 0]}>
          <sphereGeometry args={[0.38, 22, 18]} />
          <meshStandardMaterial color="#fff7e6" emissive="#ffdf94" emissiveIntensity={0.42} roughness={0.22} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.35, 0.26]} scale={[1.05, 0.62, 0.55]}>
          <sphereGeometry args={[0.28, 18, 14]} />
          <meshStandardMaterial color="#12102b" roughness={0.1} metalness={0.85} />
        </mesh>
        <mesh ref={eyeLeftRef} position={[-0.11, 0.36, 0.41]}>
          <sphereGeometry args={[0.058, 12, 12]} />
          <meshBasicMaterial color={eyeColor} />
        </mesh>
        <mesh ref={eyeRightRef} position={[0.11, 0.36, 0.41]}>
          <sphereGeometry args={[0.058, 12, 12]} />
          <meshBasicMaterial color={eyeColor} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <cylinderGeometry args={[0.025, 0.03, 0.24, 8]} />
          <meshStandardMaterial color="#ffd876" metalness={0.7} />
        </mesh>
        <mesh ref={antennaRef} position={[0, 0.94, 0]}>
          <sphereGeometry args={[0.09, 12, 12]} />
          <meshBasicMaterial color={auraColor} />
        </mesh>
        <mesh position={[0, -0.1, 0]}>
          <capsuleGeometry args={[0.22, 0.18, 8, 16]} />
          <meshStandardMaterial color="#4b3fa0" emissive="#6d5ce7" emissiveIntensity={0.35} roughness={0.3} metalness={0.35} />
        </mesh>
        <mesh position={[0, -0.06, 0.21]}>
          <octahedronGeometry args={[0.09]} />
          <meshBasicMaterial color={auraColor} />
        </mesh>
        <group ref={leftWingRef} position={[-0.36, -0.02, -0.05]}>
          <mesh rotation={[0, 0, 0.35]}>
            <boxGeometry args={[0.28, 0.1, 0.16]} />
            <meshStandardMaterial color="#ffd876" emissive="#ffb74d" emissiveIntensity={0.9} />
          </mesh>
        </group>
        <group ref={rightWingRef} position={[0.36, -0.02, -0.05]}>
          <mesh rotation={[0, 0, -0.35]}>
            <boxGeometry args={[0.28, 0.1, 0.16]} />
            <meshStandardMaterial color="#ffd876" emissive="#ffb74d" emissiveIntensity={0.9} />
          </mesh>
        </group>
      </group>
      <group ref={ringsRef} position={[0, 0.1, 0]}>
        <mesh rotation={[1.15, 0.2, 0]}>
          <torusGeometry args={[0.72, 0.024, 6, 40]} />
          <meshBasicMaterial color={auraColor} transparent opacity={0.85} />
        </mesh>
        <mesh rotation={[-0.55, 0.7, 0]}>
          <torusGeometry args={[0.58, 0.018, 6, 36]} />
          <meshBasicMaterial color="#fff4cf" transparent opacity={0.7} />
        </mesh>
      </group>
      <pointLight color={auraColor} intensity={5.5} distance={7.5} />
      {playerName && (
        <Html center position={[0, 1.32, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[24, 0]}>
          <div className="hero-nametag">{playerName}</div>
        </Html>
      )}
    </group>
  )
}

function ActiveWorkEffects({ position, checking, fraction, accentColor = GOLD, reducedMotion }) {
  const scanRef = useRef()
  const sparksRef = useRef()

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (scanRef.current) {
      scanRef.current.position.y = 0.25 + ((t * 1.4) % 1) * 2.2
      const s = 1.05 + Math.sin(t * 6) * 0.08
      scanRef.current.scale.set(s, s, 1)
    }
    if (sparksRef.current) sparksRef.current.rotation.y = t * 1.3
  })

  if (reducedMotion) return null

  return (
    <group position={position}>
      {checking ? (
        <mesh ref={scanRef} rotation={UP} position={[0, 1.0, 0]}>
          <torusGeometry args={[1.38, 0.045, 8, 44]} />
          <meshBasicMaterial color={PASS} transparent opacity={0.88} />
        </mesh>
      ) : (
        <group ref={sparksRef}>
          {Array.from({ length: 10 }, (_, i) => {
            const p = (fraction * 3.4 + i / 10) % 1
            const angle = i * ((Math.PI * 2) / 10) + p * 3.2
            const r = 1.25 - p * 0.55
            const y = 0.15 + p * 2.2
            const scale = Math.sin(Math.PI * p) * 0.14
            return (
              <mesh key={i} position={[Math.cos(angle) * r, y, Math.sin(angle) * r]} scale={Math.max(0.01, scale)}>
                <octahedronGeometry args={[1]} />
                <meshBasicMaterial color={i % 2 === 0 ? accentColor : '#fff6d4'} />
              </mesh>
            )
          })}
        </group>
      )}
    </group>
  )
}

function CelebrationBurst({ position, age, cleared, points, isFinal }) {
  const clamped = Math.max(0, Math.min(1, age))
  const opacity = Math.max(0, 1 - clamped)
  const ringScale = 0.7 + clamped * (isFinal ? 4.8 : 3.2)
  const mainColor = cleared ? (isFinal ? GOLD : PASS) : FAIL
  const shardColors = cleared ? [PASS, GOLD, '#fff6d4', '#6be7ff', '#c4b5fd'] : [FAIL, '#ff9f5a', '#ffd876']

  return (
    <group position={position}>
      <mesh rotation={UP} position={[0, 0.25, 0]} scale={ringScale}>
        <torusGeometry args={[1, 0.055, 8, 48]} />
        <meshBasicMaterial color={mainColor} transparent opacity={opacity * 0.9} depthWrite={false} />
      </mesh>
      {clamped > 0.15 && (
        <mesh rotation={UP} position={[0, 0.45, 0]} scale={(clamped - 0.15) * 3.6 + 0.5}>
          <torusGeometry args={[1, 0.035, 8, 44]} />
          <meshBasicMaterial color={GOLD} transparent opacity={Math.max(0, 1 - (clamped - 0.15) * 1.2)} depthWrite={false} />
        </mesh>
      )}
      {Array.from({ length: isFinal ? 24 : 16 }, (_, i) => {
        const angle = (i * Math.PI * 2) / (isFinal ? 24 : 16) + (i % 2) * 0.2
        const speed = 1.4 + (i % 4) * 0.55
        const r = clamped * speed * 2.2
        const peak = 1.8 + (i % 3) * 0.85
        const y = 0.4 + Math.sin(Math.PI * Math.min(1, clamped * 1.08)) * peak
        const s = opacity * (0.14 + (i % 2) * 0.06)
        return (
          <mesh
            key={i}
            position={[Math.cos(angle) * r, y, Math.sin(angle) * r]}
            rotation={[clamped * 6 + i, angle, clamped * 4]}
            scale={Math.max(0.001, s)}
          >
            <octahedronGeometry args={[1]} />
            <meshBasicMaterial color={shardColors[i % shardColors.length]} />
          </mesh>
        )
      })}
      {cleared && points > 0 && clamped < 0.88 && (
        <Html center position={[0, 2.2 + clamped * 1.4, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[35, 0]}>
          <div className="points-pop" style={{ opacity: Math.min(1, (1 - clamped) * 2.2) }}>
            +{points} pts
          </div>
        </Html>
      )}
    </group>
  )
}

function AttemptCrystals({ position, results, active, reducedMotion }) {
  return (
    <group position={[position[0], position[1] + 0.45, position[2] - 0.9]}>
      {[0, 1, 2].map((i) => (
        <CrystalPip key={i} index={i} verdict={results[i]} active={active && i === results.length} reducedMotion={reducedMotion} />
      ))}
    </group>
  )
}

function CrystalPip({ index, verdict, active, reducedMotion }) {
  const ref = useRef()
  const color = active ? CYAN : verdictColor(verdict)
  useFrame(({ clock }, delta) => {
    if (!ref.current) return
    if (reducedMotion) {
      ref.current.scale.setScalar(1)
      return
    }
    const scale = active ? 1.15 + Math.sin(clock.elapsedTime * 7) * 0.2 : 1
    ref.current.scale.setScalar(scale)
    ref.current.rotation.y += delta * (verdict || active ? 2.1 : 0.6)
  })
  return (
    <mesh ref={ref} position={[(index - 1) * 0.56, 0, 0]}>
      <octahedronGeometry args={[0.14]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={verdict || active ? 1.6 : 0.2} />
    </mesh>
  )
}

function FollowCamera({ targetPos, controls, reducedMotion, overview, bounds }) {
  const target = useRef(new THREE.Vector3())
  const desiredTarget = useMemo(() => new THREE.Vector3(), [])
  const desiredCam = useMemo(() => new THREE.Vector3(), [])
  const { camera, size } = useThree()

  const aspect = Math.max(0.6, size.width / Math.max(size.height, 1))
  const overviewDist = Math.max(16, (bounds.span * 0.58) / Math.min(1.5, aspect))

  useLayoutEffect(() => {
    if (overview) {
      target.current.set(bounds.center[0], bounds.center[1] + 0.5, bounds.center[2])
      camera.position.set(bounds.center[0], bounds.center[1] + overviewDist * 0.44, bounds.center[2] + overviewDist * 0.94)
    } else {
      target.current.set(targetPos[0] + 3.6, targetPos[1] + 1.5, targetPos[2] - 1.0)
      camera.position.set(targetPos[0] + 2.8, targetPos[1] + 4.8, targetPos[2] + 14.5)
    }
    if (controls.current) {
      controls.current.target.copy(target.current)
      controls.current.update()
    }
  }, [overview, camera, controls, bounds, overviewDist])

  useFrame(({ clock }, delta) => {
    if (!controls.current) return
    const ease = reducedMotion ? 1 : 1 - Math.exp(-4.8 * delta)

    if (overview) {
      desiredTarget.set(bounds.center[0], bounds.center[1] + 0.5, bounds.center[2])
      desiredCam.set(bounds.center[0], bounds.center[1] + overviewDist * 0.44, bounds.center[2] + overviewDist * 0.94)
      target.current.lerp(desiredTarget, ease)
      controls.current.target.copy(target.current)
      camera.position.lerp(desiredCam, ease * 0.7)
      controls.current.update()
      return
    }

    const breathX = reducedMotion ? 0 : Math.sin(clock.elapsedTime * 0.45) * 0.22
    const breathY = reducedMotion ? 0 : Math.cos(clock.elapsedTime * 0.65) * 0.12
    desiredTarget.set(targetPos[0] + 3.6 + breathX, targetPos[1] + 1.5 + breathY, targetPos[2] - 1.0)

    const deltaMove = desiredTarget.clone().sub(target.current).multiplyScalar(ease)
    target.current.add(deltaMove)
    controls.current.target.copy(target.current)
    camera.position.add(deltaMove)
    controls.current.update()
  }, -2)

  return null
}

export default function Scene({
  timeline, worlds, progress = -1, frame, activity, playing, reducedMotion, onSelect,
  playerName, preview = false, overview = false,
}) {
  const points = useMemo(() => layout(timeline, worlds), [timeline, worlds])
  const controls = useRef()
  const position = pieceAt(points, frame, reducedMotion)
  const current = points[frame.index]
  const resolved = Math.min(points.length - 1, resolvedIndex(progress))
  const currentTheme = worldTheme(current?.world || points[0]?.world || 1)

  const bounds = useMemo(() => {
    if (!points.length) return { minX: 0, maxX: 20, minZ: -5, maxZ: 5, center: [10, 0, 0], span: 20 }
    const xs = points.map((p) => p.position[0])
    const ys = points.map((p) => p.position[1])
    const zs = points.map((p) => p.position[2])
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minZ = Math.min(...zs)
    const maxZ = Math.max(...zs)
    const center = [(minX + maxX) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, (minZ + maxZ) / 2]
    return { minX, maxX, minZ, maxZ, center, span: Math.max(16, maxX - minX + 10) }
  }, [points])

  const activeFloatIndex = preview
    ? points.length
    : Math.max(0, Math.min(points.length - 1, frame.index - 1 + Math.min(1, frame.phase / ARRIVAL)))

  const heroState = preview
    ? 'idle'
    : frame.resolved
      ? (current?.cleared ? 'pass' : 'fail')
      : activity?.justRetrying
        ? 'fail'
        : activity?.checking
          ? 'judging'
          : frame.attempting
            ? 'working'
            : 'idle'

  const hopping = !preview && !frame.arrived && frame.phase > 0.01

  const lastResolved = points[resolved]
  const burstAge = lastResolved ? Math.max(0, progress - resolved + 1 - RESOLUTION) / 0.42 : 2
  const showBurst = !preview && !reducedMotion && lastResolved && burstAge >= 0 && burstAge < 1

  return (
    <>
      <fog attach="fog" args={[currentTheme.fog, 44, 122]} />
      <ambientLight intensity={0.92} color={currentTheme.ambient} />
      <directionalLight position={[14, 24, 18]} intensity={2.0} color={currentTheme.sun} />
      <hemisphereLight args={[currentTheme.hemiSky, currentTheme.hemiGround, 1.25]} />
      <Stars radius={95} depth={45} count={2400} factor={3.2} saturation={0.35} fade speed={reducedMotion ? 0 : 0.3} />

      {/* Swappable per-world 3D environment backdrop */}
      <WorldBackdrop
        minX={bounds.minX}
        maxX={bounds.maxX}
        minZ={bounds.minZ}
        maxZ={bounds.maxZ}
        focusY={current?.position?.[1] ?? 0}
        theme={currentTheme}
        reducedMotion={reducedMotion}
      />

      {/* Per-world signature road architecture (storybook ribbon, zig-zag rails, forge terraces, crystal starbridge) */}
      <WorldRoads
        points={points}
        activeFloatIndex={activeFloatIndex}
        preview={preview}
        reducedMotion={reducedMotion}
      />

      {/* World-themed pedestals, test-specific props, floating icons, and region banners */}
      {points.map((row, i) => {
        const isRegionStart = i === 0 || points[i - 1].region !== row.region || points[i - 1].world !== row.world
        const rel = i - frame.index
        const showDetail = overview ? Math.abs(rel) <= 12 : (rel >= -1 && rel <= 3)
        const isResolved = preview ? false : resolved >= row.index0
        return (
          <StagePedestal
            key={row.stage}
            row={row}
            active={!overview && row === current}
            resolved={isResolved}
            cleared={Boolean(row.cleared)}
            failed={!row.cleared}
            showDetail={showDetail}
            isRegionStart={isRegionStart}
            worlds={worlds}
            overview={overview}
            onSelect={onSelect}
            reducedMotion={reducedMotion}
          />
        )
      })}

      {!preview && current && frame.arrived && (
        <AttemptCrystals position={current.position} results={frame.attempts} active={frame.attempting} reducedMotion={reducedMotion} />
      )}

      {!preview && current && frame.attempting && (
        <ActiveWorkEffects
          position={current.position}
          checking={Boolean(activity?.checking)}
          fraction={activity?.fraction ?? 0}
          accentColor={currentTheme.accent}
          reducedMotion={reducedMotion}
        />
      )}

      {showBurst && (
        <CelebrationBurst
          position={lastResolved.position}
          age={burstAge}
          cleared={Boolean(lastResolved.cleared)}
          points={lastResolved.points}
          isFinal={lastResolved.index0 === points.length - 1}
        />
      )}

      {!overview && (
        <HeroAvatar
          position={position}
          playerName={preview ? '' : playerName}
          state={heroState}
          hopping={hopping}
          accentColor={currentTheme.accent}
          reducedMotion={reducedMotion}
        />
      )}

      <OrbitControls
        ref={controls}
        enablePan={overview}
        minDistance={6}
        maxDistance={overview ? Math.max(45, bounds.span * 1.4) : 34}
        maxPolarAngle={Math.PI * 0.49}
        minPolarAngle={0.22}
      />

      <FollowCamera
        targetPos={position}
        controls={controls}
        reducedMotion={reducedMotion}
        overview={overview}
        bounds={bounds}
      />
    </>
  )
}
