import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getAuroraTexture, getGlowTexture } from './glowTexture.js'

function seeded(seed) {
  let s = (seed * 9301 + 49297) % 233280
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

/** Shared silhouette mountain/crag ridge generator. */
const MountainRidge = memo(function MountainRidge({
  startX, endX, z, baseY, height, color, seed, peaks = 14, opacity = 1, jagged = false,
}) {
  const geometry = useMemo(() => {
    const rand = seeded(seed)
    const shape = new THREE.Shape()
    const span = endX - startX
    shape.moveTo(startX, baseY - 16)
    shape.lineTo(startX, baseY)
    for (let i = 0; i <= peaks; i++) {
      const t = i / peaks
      const x = startX + t * span
      const ridge = (jagged ? 0.45 + rand() * 0.72 : 0.38 + rand() * 0.62) * height * (0.72 + 0.28 * Math.sin(t * Math.PI * 3 + seed))
      shape.lineTo(x, baseY + ridge)
      if (i < peaks) {
        const midX = x + (span / peaks) * (0.42 + rand() * 0.18)
        const dip = (jagged ? 0.08 + rand() * 0.25 : 0.14 + rand() * 0.34) * height
        shape.lineTo(midX, baseY + dip)
      }
    }
    shape.lineTo(endX, baseY)
    shape.lineTo(endX, baseY - 16)
    shape.closePath()
    return new THREE.ShapeGeometry(shape)
  }, [startX, endX, baseY, height, seed, peaks, jagged])

  return (
    <mesh geometry={geometry} position={[0, 0, z]}>
      <meshBasicMaterial color={color} transparent={opacity < 1} opacity={opacity} fog={false} />
    </mesh>
  )
})

/** Soft additive radial horizon bloom. */
function HorizonGlow({ x, y, z, color, scale = 34, opacity = 0.42 }) {
  const glowMap = useMemo(() => getGlowTexture(), [])
  return (
    <sprite position={[x, y, z]} scale={[scale * 1.5, scale, 1]}>
      <spriteMaterial
        map={glowMap}
        color={color}
        transparent
        opacity={opacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        fog={false}
      />
    </sprite>
  )
}

/** Shared additive particle field parameterized by color palette and drift style. */
function AmbientParticles({ minX, maxX, minZ, maxZ, colors, riseSpeed = 0.14, size = 0.62, reducedMotion }) {
  const count = 210
  const pointsRef = useRef()
  const glowMap = useMemo(() => getGlowTexture(), [])

  const { basePositions, phases, speeds, colorArr } = useMemo(() => {
    const rand = seeded(409)
    const spanX = Math.max(48, maxX - minX + 54)
    const basePositions = new Float32Array(count * 3)
    const phases = new Float32Array(count)
    const speeds = new Float32Array(count)
    const colorArr = new Float32Array(count * 3)
    const palette = (colors || ['#ffe999']).map((hex) => new THREE.Color(hex))
    for (let i = 0; i < count; i++) {
      basePositions[i * 3] = minX - 24 + rand() * spanX
      basePositions[i * 3 + 1] = -1.5 + rand() * 19
      basePositions[i * 3 + 2] = (minZ - 14) + rand() * (maxZ - minZ + 28)
      phases[i] = rand() * Math.PI * 2
      speeds[i] = 0.25 + rand() * 0.7
      const c = palette[i % palette.length]
      colorArr[i * 3] = c.r
      colorArr[i * 3 + 1] = c.g
      colorArr[i * 3 + 2] = c.b
    }
    return { basePositions, phases, speeds, colorArr }
  }, [minX, maxX, minZ, maxZ, colors])

  const positions = useMemo(() => new Float32Array(basePositions), [basePositions])

  useFrame(({ clock }) => {
    if (!pointsRef.current || reducedMotion) return
    const t = clock.elapsedTime
    const arr = pointsRef.current.geometry.attributes.position.array
    for (let i = 0; i < count; i++) {
      const ix = i * 3
      const p = phases[i]
      const sp = speeds[i]
      arr[ix] = basePositions[ix] + Math.cos(t * sp * 0.65 + p) * 0.45
      arr[ix + 1] = basePositions[ix + 1] + Math.sin(t * sp + p) * 0.65 + ((t * riseSpeed * sp + p) % 5) - 2.5
      arr[ix + 2] = basePositions[ix + 2]
    }
    pointsRef.current.geometry.attributes.position.needsUpdate = true
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={count} array={colorArr} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        map={glowMap}
        size={size}
        vertexColors
        transparent
        opacity={0.9}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        fog={false}
      />
    </points>
  )
}

/* ============================================================================
   WORLD 1 BACKDROP — TWILIGHT ADVENTURE (Mountains, Castles, Pines, Fireflies)
   ============================================================================ */

const DistantCastle = memo(function DistantCastle({ position, scale = 1, color = '#30216b' }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 2.2, 0]}><boxGeometry args={[2.6, 4.4, 0.4]} /><meshBasicMaterial color={color} fog={false} /></mesh>
      <mesh position={[-1.4, 3.1, 0]}><boxGeometry args={[1.0, 6.2, 0.4]} /><meshBasicMaterial color={color} fog={false} /></mesh>
      <mesh position={[-1.4, 7.1, 0]}><coneGeometry args={[0.78, 2.1, 4]} /><meshBasicMaterial color={color} fog={false} /></mesh>
      <mesh position={[0.1, 4.1, 0]}><boxGeometry args={[1.25, 8.2, 0.4]} /><meshBasicMaterial color={color} fog={false} /></mesh>
      <mesh position={[0.1, 9.4, 0]}><coneGeometry args={[0.95, 2.9, 4]} /><meshBasicMaterial color={color} fog={false} /></mesh>
      <mesh position={[1.5, 2.8, 0]}><boxGeometry args={[0.95, 5.6, 0.4]} /><meshBasicMaterial color={color} fog={false} /></mesh>
      <mesh position={[1.5, 6.4, 0]}><coneGeometry args={[0.72, 1.8, 4]} /><meshBasicMaterial color={color} fog={false} /></mesh>
      {[[-1.4, 4.8], [-1.4, 3.5], [-0.22, 6.2], [0.42, 6.2], [0.1, 4.7], [0.1, 3.2], [1.5, 4.2], [1.5, 2.9]].map(([wx, wy], i) => (
        <mesh key={i} position={[wx, wy, 0.24]}>
          <planeGeometry args={[0.26, 0.46]} />
          <meshBasicMaterial color="#ffe8a3" fog={false} />
        </mesh>
      ))}
    </group>
  )
})

const PineSilhouettes = memo(function PineSilhouettes({ startX, endX, baseY, seed }) {
  const trees = useMemo(() => {
    const rand = seeded(seed)
    const list = []
    const count = Math.max(24, Math.floor((endX - startX) / 1.8))
    for (let i = 0; i < count; i++) {
      const x = startX + rand() * (endX - startX)
      const z = -7.5 - rand() * 9.5
      const h = 1.6 + rand() * 2.5
      const r = 0.42 + rand() * 0.42
      const y = baseY - 0.8 + (x - startX) * 0.04 + rand() * 0.6
      list.push({ x, y, z, h, r })
    }
    return list
  }, [startX, endX, baseY, seed])

  return (
    <group>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, t.y, t.z]}>
          <mesh position={[0, t.h * 0.5, 0]}><coneGeometry args={[t.r, t.h, 5]} /><meshBasicMaterial color={t.z < -12 ? '#291c63' : '#1b1247'} fog={false} /></mesh>
          <mesh position={[0, t.h * 0.86, 0]}><coneGeometry args={[t.r * 0.72, t.h * 0.62, 5]} /><meshBasicMaterial color={t.z < -12 ? '#302170' : '#221757'} fog={false} /></mesh>
        </group>
      ))}
    </group>
  )
})

function TwilightBackdrop({ minX, maxX, minZ, maxZ, theme, reducedMotion }) {
  const padStart = minX - 42
  const padEnd = maxX + 56
  const midX = (minX + maxX) / 2
  const backZ = Math.min(-14, minZ - 14)
  const [mNear, mMid, mFar] = theme.mountains

  const castles = useMemo(() => {
    const out = []
    for (let x = minX + 14; x <= maxX + 20; x += 22) {
      out.push({ x, y: (x - minX) * 0.045 - 0.6, z: backZ - 4.5, scale: 0.85 + ((Math.abs(Math.floor(x)) % 3) * 0.16) })
    }
    return out
  }, [minX, maxX, backZ])

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[midX, -2.15, (minZ + maxZ) / 2 - 4]}>
        <planeGeometry args={[Math.max(150, padEnd - padStart + 60), 110]} />
        <meshStandardMaterial color={theme.valley} roughness={0.92} metalness={0.05} />
      </mesh>
      <HorizonGlow x={midX + 4} y={6.5} z={backZ - 22} color={theme.horizon} scale={36} />
      <HorizonGlow x={minX + 12} y={5.5} z={backZ - 21} color="#c579c9" scale={28} />
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 18} baseY={-0.8} height={16.5} color={mFar} seed={11} peaks={15} opacity={0.92} />
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 10} baseY={-1.4} height={11.8} color={mMid} seed={29} peaks={18} opacity={0.96} />
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 2} baseY={-1.8} height={6.8} color={mNear} seed={53} peaks={22} />
      {castles.map((c, i) => <DistantCastle key={i} position={[c.x, c.y, c.z]} scale={c.scale} />)}
      <PineSilhouettes startX={padStart + 8} endX={padEnd - 8} baseY={-0.4} seed={71} />
      <AmbientParticles minX={minX} maxX={maxX} minZ={minZ} maxZ={maxZ} colors={theme.particleColors} riseSpeed={0.14} reducedMotion={reducedMotion} />
    </group>
  )
}

/* ============================================================================
   WORLD 2 BACKDROP — THE SWITCHYARD (Cyber Circuit Grid, Signal Pylons, Viaducts)
   ============================================================================ */

function SignalPylon({ position, scale = 1, phase = 0, reducedMotion }) {
  const beaconRef = useRef()
  const glowMap = useMemo(() => getGlowTexture(), [])
  useFrame(({ clock }) => {
    if (!beaconRef.current || reducedMotion) return
    const blink = 0.65 + 0.55 * Math.sin(clock.elapsedTime * 3.8 + phase)
    beaconRef.current.scale.set(blink * 1.4, blink * 1.4, 1)
  })
  return (
    <group position={position} scale={scale}>
      {/* Tapered lattice transmission tower silhouette */}
      <mesh position={[0, 4.8, 0]}>
        <cylinderGeometry args={[0.16, 0.72, 9.6, 4]} />
        <meshBasicMaterial color="#0b203d" fog={false} />
      </mesh>
      {/* Crossbar arms */}
      {[5.2, 7.2, 8.6].map((y, i) => (
        <mesh key={i} position={[0, y, 0]}>
          <boxGeometry args={[3.4 - i * 0.7, 0.22, 0.22]} />
          <meshBasicMaterial color="#123059" fog={false} />
        </mesh>
      ))}
      {/* Glowing cyan/amber signal nodes on arms */}
      {[-1.4, 1.4].map((x) => (
        <mesh key={x} position={[x, 5.2, 0.16]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshBasicMaterial color="#38e8ff" fog={false} />
        </mesh>
      ))}
      {/* Top blinking aviation / relay beacon */}
      <mesh position={[0, 9.8, 0]}>
        <sphereGeometry args={[0.2, 10, 10]} />
        <meshBasicMaterial color="#ffbb55" fog={false} />
      </mesh>
      <sprite ref={beaconRef} position={[0, 9.8, 0.1]} scale={[1.4, 1.4, 1]}>
        <spriteMaterial map={glowMap} color="#ffaa3b" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </sprite>
    </group>
  )
}

function RacingLightPacket({ startX, endX, y, z, speed = 12, phase = 0, color = '#38e8ff', reducedMotion }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current || reducedMotion) return
    const span = Math.max(20, endX - startX)
    const t = ((clock.elapsedTime * speed + phase) % span)
    ref.current.position.x = startX + t
  })
  return (
    <mesh ref={ref} position={[startX, y, z]}>
      <boxGeometry args={[2.6, 0.16, 0.16]} />
      <meshBasicMaterial color={color} fog={false} />
    </mesh>
  )
}

function SwitchyardBackdrop({ minX, maxX, minZ, maxZ, theme, reducedMotion }) {
  const padStart = minX - 42
  const padEnd = maxX + 56
  const midX = (minX + maxX) / 2
  const span = Math.max(140, padEnd - padStart + 40)
  const backZ = Math.min(-14, minZ - 12)
  const [mNear, mMid, mFar] = theme.mountains

  const pylons = useMemo(() => {
    const out = []
    for (let x = minX - 8; x <= maxX + 24; x += 11.5) {
      out.push({ x, z: backZ - 3.5 - ((Math.abs(Math.floor(x)) % 3) * 3.2), scale: 0.85 + ((Math.abs(Math.floor(x)) % 3) * 0.2) })
    }
    return out
  }, [minX, maxX, backZ])

  const viaductPillars = useMemo(() => {
    const out = []
    for (let x = padStart + 6; x <= padEnd - 6; x += 7.5) out.push(x)
    return out
  }, [padStart, padEnd])

  return (
    <group>
      {/* Midnight sapphire base + glowing cybernetic circuit grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[midX, -2.15, (minZ + maxZ) / 2 - 4]}>
        <planeGeometry args={[span + 40, 110]} />
        <meshStandardMaterial color={theme.valley} roughness={0.85} metalness={0.2} />
      </mesh>
      <gridHelper args={[span + 30, Math.floor((span + 30) / 3), '#1d6f9e', '#103659']} position={[midX, -2.08, (minZ + maxZ) / 2 - 4]} />

      {/* Electric cyan horizon glow */}
      <HorizonGlow x={midX} y={5.2} z={backZ - 22} color="#24d2f2" scale={38} opacity={0.4} />
      <HorizonGlow x={minX + 10} y={4.8} z={backZ - 21} color="#3b82f6" scale={30} opacity={0.34} />

      {/* Distant dark industrial hills */}
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 18} baseY={-1.5} height={11.5} color={mFar} seed={19} peaks={12} opacity={0.85} />
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 11} baseY={-1.8} height={7.2} color={mMid} seed={41} peaks={16} opacity={0.92} />

      {/* Elevated distant monorail viaduct with racing light-packets */}
      <group position={[0, 1.8, backZ - 6]}>
        <mesh position={[midX, 0, 0]}>
          <boxGeometry args={[span, 0.45, 0.5]} />
          <meshBasicMaterial color={mNear} fog={false} />
        </mesh>
        <mesh position={[midX, 0.28, 0.2]}>
          <boxGeometry args={[span, 0.08, 0.08]} />
          <meshBasicMaterial color="#2580b3" fog={false} />
        </mesh>
        {viaductPillars.map((x, i) => (
          <mesh key={i} position={[x, -2.4, 0]}>
            <boxGeometry args={[0.55, 4.8, 0.5]} />
            <meshBasicMaterial color={mNear} fog={false} />
          </mesh>
        ))}
        <RacingLightPacket startX={padStart} endX={padEnd} y={0.38} z={0.3} speed={14} phase={0} color="#5bf0ff" reducedMotion={reducedMotion} />
        <RacingLightPacket startX={padStart} endX={padEnd} y={0.38} z={0.3} speed={14} phase={38} color="#ffbb55" reducedMotion={reducedMotion} />
        <RacingLightPacket startX={padStart} endX={padEnd} y={0.38} z={0.3} speed={14} phase={74} color="#5bf0ff" reducedMotion={reducedMotion} />
      </group>

      {/* Towering transmission & signal pylons */}
      {pylons.map((p, i) => (
        <SignalPylon key={i} position={[p.x, -1.9, p.z]} scale={p.scale} phase={i * 1.3} reducedMotion={reducedMotion} />
      ))}

      {/* Drifting electric cyan & amber data sparks */}
      <AmbientParticles minX={minX} maxX={maxX} minZ={minZ} maxZ={maxZ} colors={theme.particleColors} riseSpeed={0.22} size={0.55} reducedMotion={reducedMotion} />
    </group>
  )
}

/* ============================================================================
   WORLD 3 BACKDROP — THE DEEP WORKS (Molten Cavern, Mega-Gears, Smokestacks, Embers)
   ============================================================================ */

function BackgroundMegaGear({ position, radius, speed, color = '#4d1f24', rim = '#ff8c42', reducedMotion }) {
  const ref = useRef()
  useFrame((_, delta) => {
    if (!reducedMotion && ref.current) ref.current.rotation.z += delta * speed
  })
  return (
    <group ref={ref} position={position}>
      <mesh>
        <torusGeometry args={[radius, radius * 0.16, 6, 24]} />
        <meshBasicMaterial color={color} fog={false} />
      </mesh>
      <mesh position={[0, 0, 0.1]}>
        <torusGeometry args={[radius * 0.85, radius * 0.035, 6, 24]} />
        <meshBasicMaterial color={rim} transparent opacity={0.45} fog={false} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} rotation={[0, 0, (i * Math.PI) / 4]}>
          <boxGeometry args={[radius * 1.9, radius * 0.16, 0.2]} />
          <meshBasicMaterial color={color} fog={false} />
        </mesh>
      ))}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        return (
          <mesh key={i} position={[Math.cos(a) * radius * 1.15, Math.sin(a) * radius * 1.15, 0]} rotation={[0, 0, a]}>
            <boxGeometry args={[radius * 0.28, radius * 0.22, 0.2]} />
            <meshBasicMaterial color={color} fog={false} />
          </mesh>
        )
      })}
    </group>
  )
}

function SmokestackCluster({ position, scale = 1 }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 2.6, 0]}><boxGeometry args={[3.4, 5.2, 0.6]} /><meshBasicMaterial color="#36141b" fog={false} /></mesh>
      <mesh position={[-1.0, 6.8, 0]}><cylinderGeometry args={[0.38, 0.56, 4.4, 8]} /><meshBasicMaterial color="#36141b" fog={false} /></mesh>
      <mesh position={[0.7, 7.6, 0]}><cylinderGeometry args={[0.42, 0.62, 5.8, 8]} /><meshBasicMaterial color="#2b1017" fog={false} /></mesh>
      {/* Glowing molten furnace slits */}
      {[-0.9, 0, 0.9].map((x, i) => (
        <mesh key={i} position={[x, 2.2, 0.34]}>
          <planeGeometry args={[0.48, 1.35]} />
          <meshBasicMaterial color="#ff9d47" fog={false} />
        </mesh>
      ))}
    </group>
  )
}

function DeepWorksBackdrop({ minX, maxX, minZ, maxZ, focusY, theme, reducedMotion }) {
  const padStart = minX - 42
  const padEnd = maxX + 56
  const midX = (minX + maxX) / 2
  const backZ = Math.min(-14, minZ - 14)
  const floorY = focusY - 2.15
  const [mNear, mMid, mFar] = theme.mountains

  const gears = useMemo(() => {
    const out = []
    for (let x = minX + 4; x <= maxX + 24; x += 18) {
      out.push({ x, y: floorY + 6.4, r: 3.6 + ((Math.abs(Math.floor(x)) % 2) * 1.4), dir: out.length % 2 === 0 ? 0.18 : -0.24 })
    }
    return out
  }, [minX, maxX, floorY])

  const foundries = useMemo(() => {
    const out = []
    for (let x = minX + 10; x <= maxX + 22; x += 21) {
      out.push({ x, y: floorY - 0.2 })
    }
    return out
  }, [minX, maxX, floorY])

  return (
    <group>
      {/* Dark obsidian floor with glowing molten magma channels */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[midX, floorY, (minZ + maxZ) / 2 - 4]}>
        <planeGeometry args={[Math.max(150, padEnd - padStart + 60), 110]} />
        <meshStandardMaterial color={theme.valley} roughness={0.9} metalness={0.2} />
      </mesh>
      {[-6, 0.5, 6.5].map((zOff, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[midX, floorY + 0.08, zOff]}>
          <planeGeometry args={[Math.max(140, padEnd - padStart + 40), 0.55]} />
          <meshBasicMaterial color={i === 1 ? '#ff933b' : '#c94326'} transparent opacity={0.45} />
        </mesh>
      ))}

      {/* Fierce glowing molten forge furnace sky bloom */}
      <HorizonGlow x={midX} y={floorY + 6.2} z={backZ - 20} color="#ff6e30" scale={42} opacity={0.5} />
      <HorizonGlow x={minX + 10} y={floorY + 5.6} z={backZ - 19} color="#ffae42" scale={32} opacity={0.42} />

      {/* Jagged volcanic basalt crags */}
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 17} baseY={floorY + 0.8} height={16.0} color={mFar} seed={17} peaks={16} jagged opacity={0.92} />
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 10} baseY={floorY + 0.4} height={11.0} color={mMid} seed={37} peaks={19} jagged opacity={0.96} />
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 3} baseY={floorY} height={6.2} color={mNear} seed={61} peaks={22} jagged />

      {/* Towering rotating mega-gears in the cavern haze */}
      {gears.map((g, i) => (
        <group key={i}>
          <BackgroundMegaGear position={[g.x, g.y, backZ - 7.5]} radius={g.r} speed={g.dir} reducedMotion={reducedMotion} />
          <BackgroundMegaGear position={[g.x + g.r * 1.45, g.y - 1.4, backZ - 7.8]} radius={g.r * 0.62} speed={-g.dir * 1.6} color="#5e2629" reducedMotion={reducedMotion} />
        </group>
      ))}

      {/* Grounded smokestack foundry silhouettes */}
      {foundries.map((f, i) => (
        <SmokestackCluster key={i} position={[f.x, f.y, backZ - 4.2]} />
      ))}

      {/* Fast-rising glowing orange-gold forge embers */}
      <AmbientParticles minX={minX} maxX={maxX} minZ={minZ} maxZ={maxZ} colors={theme.particleColors} riseSpeed={0.55} size={0.58} reducedMotion={reducedMotion} />
    </group>
  )
}

/* ============================================================================
   WORLD 4 BACKDROP — AURORA OBSERVATORY (Glacial Peaks, Rippling Northern Lights, Domes)
   ============================================================================ */

function AnimatedAuroraRibbons({ centerX, centerY, centerZ, span, reducedMotion }) {
  const ribbon1 = useRef()
  const ribbon2 = useRef()
  const ribbon3 = useRef()
  const auroraMap = useMemo(() => getAuroraTexture(), [])
  const geo = useMemo(() => new THREE.PlaneGeometry(Math.max(96, span + 54), 12.5, 40, 3), [span])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (ribbon1.current) {
      ribbon1.current.position.y = centerY + 12.2 + Math.sin(t * 0.55) * 0.7
      ribbon1.current.rotation.z = Math.sin(t * 0.25) * 0.04
    }
    if (ribbon2.current) {
      ribbon2.current.position.y = centerY + 14.5 + Math.cos(t * 0.45 + 1.2) * 0.8
      ribbon2.current.rotation.z = -Math.sin(t * 0.22 + 0.8) * 0.035
    }
    if (ribbon3.current) {
      ribbon3.current.position.y = centerY + 10.6 + Math.sin(t * 0.65 + 2.4) * 0.6
    }
  })

  return (
    <group position={[centerX, 0, centerZ - 26]}>
      <mesh ref={ribbon1} geometry={geo} position={[0, centerY + 12.2, 0]}>
        <meshBasicMaterial map={auroraMap} color="#5ef7cc" transparent opacity={0.62} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={ribbon2} geometry={geo} position={[6, centerY + 14.5, -2.5]}>
        <meshBasicMaterial map={auroraMap} color="#b58cff" transparent opacity={0.52} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={ribbon3} geometry={geo} position={[-7, centerY + 10.6, 1.5]}>
        <meshBasicMaterial map={auroraMap} color="#3be0ff" transparent opacity={0.44} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
    </group>
  )
}

function SummitObservatorySilhouette({ position, scale = 1 }) {
  return (
    <group position={position} scale={scale}>
      {/* Tall grounded tower base so it anchors solidly into the mountain ridge */}
      <mesh position={[0, -1.8, 0]}><cylinderGeometry args={[1.55, 2.2, 5.2, 12]} /><meshBasicMaterial color="#102247" fog={false} /></mesh>
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[1.4, 1.6, 2.4, 12]} /><meshBasicMaterial color="#12274d" fog={false} /></mesh>
      <mesh position={[0, 2.4, 0]}><sphereGeometry args={[1.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#1a3a6b" fog={false} /></mesh>
      {/* Vertical telescope starlight beam */}
      <mesh position={[0.3, 10.5, 0]} rotation={[0, 0, -0.14]}>
        <cylinderGeometry args={[0.08, 0.24, 16, 8, 1, true]} />
        <meshBasicMaterial color="#7bf7dc" transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
      <mesh position={[0, 1.5, 1.45]}>
        <planeGeometry args={[0.9, 0.26]} />
        <meshBasicMaterial color="#9efce4" fog={false} />
      </mesh>
    </group>
  )
}

function AuroraBackdrop({ minX, maxX, minZ, maxZ, focusY, theme, reducedMotion }) {
  const padStart = minX - 42
  const padEnd = maxX + 56
  const midX = (minX + maxX) / 2
  const backZ = Math.min(-15, minZ - 14)
  const floorY = focusY - 2.35
  const [mNear, mMid, mFar] = theme.mountains

  const domes = useMemo(() => {
    const out = []
    for (let x = minX + 12; x <= maxX + 20; x += 24) {
      out.push({ x, y: floorY + 2.6 })
    }
    return out
  }, [minX, maxX, floorY])

  return (
    <group>
      {/* Frosted arctic ice-mirror valley floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[midX, floorY, (minZ + maxZ) / 2 - 4]}>
        <planeGeometry args={[Math.max(150, padEnd - padStart + 60), 110]} />
        <meshStandardMaterial color={theme.valley} roughness={0.35} metalness={0.45} />
      </mesh>

      {/* Luminous emerald-teal aurora sky glow */}
      <HorizonGlow x={midX} y={floorY + 9.5} z={backZ - 24} color="#45e6c4" scale={40} opacity={0.42} />
      <HorizonGlow x={minX + 14} y={floorY + 11.5} z={backZ - 23} color="#9d7bff" scale={32} opacity={0.36} />

      {/* Sweeping feathered Northern Lights curtains */}
      <AnimatedAuroraRibbons centerX={midX} centerY={floorY} centerZ={minZ} span={maxX - minX} reducedMotion={reducedMotion} />

      {/* Razor-sharp alpine snow-capped glacial ridges */}
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 18} baseY={floorY + 1.2} height={18.0} color={mFar} seed={23} peaks={13} jagged opacity={0.92} />
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 11} baseY={floorY + 0.6} height={12.8} color={mMid} seed={47} peaks={16} jagged opacity={0.96} />
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 10.6} baseY={floorY + 7.2} height={5.2} color="#63c7db" seed={47} peaks={16} jagged opacity={0.22} />
      <MountainRidge startX={padStart} endX={padEnd} z={backZ - 3} baseY={floorY} height={7.0} color={mNear} seed={67} peaks={20} jagged />

      {/* Grounded arctic summit observatory domes with starlight laser beams */}
      {domes.map((d, i) => (
        <SummitObservatorySilhouette key={i} position={[d.x, d.y, backZ - 5.5]} scale={0.9} />
      ))}

      {/* Crystalline ice-star sparkles */}
      <AmbientParticles minX={minX} maxX={maxX} minZ={minZ} maxZ={maxZ} colors={theme.particleColors} riseSpeed={0.09} size={0.54} reducedMotion={reducedMotion} />
    </group>
  )
}

/* ============================================================================
   SWAPPABLE BACKDROP ROUTER
   ============================================================================ */

export default memo(function WorldBackdrop({ minX, maxX, minZ, maxZ, focusY = 0, theme, reducedMotion }) {
  switch (theme?.backdrop) {
    case 'switchyard':
      return <SwitchyardBackdrop minX={minX} maxX={maxX} minZ={minZ} maxZ={maxZ} theme={theme} reducedMotion={reducedMotion} />
    case 'deepworks':
      return <DeepWorksBackdrop minX={minX} maxX={maxX} minZ={minZ} maxZ={maxZ} focusY={focusY} theme={theme} reducedMotion={reducedMotion} />
    case 'aurora':
      return <AuroraBackdrop minX={minX} maxX={maxX} minZ={minZ} maxZ={maxZ} focusY={focusY} theme={theme} reducedMotion={reducedMotion} />
    case 'twilight':
    default:
      return <TwilightBackdrop minX={minX} maxX={maxX} minZ={minZ} maxZ={maxZ} theme={theme} reducedMotion={reducedMotion} />
  }
})
