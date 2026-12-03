import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getGlowTexture } from './glowTexture.js'

/** Warm flickering storybook lantern with soft additive radial halo (no hard edges!). */
function Lantern({ position, color = '#ffbe5c', phase = 0, reducedMotion }) {
  const orbRef = useRef()
  const glowRef = useRef()
  const glowMap = useMemo(() => getGlowTexture(), [])
  useFrame(({ clock }) => {
    if (!orbRef.current || reducedMotion) return
    const flicker = 0.9 + Math.sin(clock.elapsedTime * 5.2 + phase) * 0.1 + Math.sin(clock.elapsedTime * 11.7 + phase) * 0.04
    orbRef.current.scale.setScalar(flicker)
    if (glowRef.current) {
      const s = 1.25 + flicker * 0.35
      glowRef.current.scale.set(s, s, 1)
    }
  })
  return (
    <group position={position}>
      <mesh ref={orbRef}>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshBasicMaterial color="#fff8dd" />
      </mesh>
      <sprite ref={glowRef} scale={[1.55, 1.55, 1]}>
        <spriteMaterial
          map={glowMap}
          color={color}
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      <mesh position={[0, -0.24, 0]}>
        <cylinderGeometry args={[0.06, 0.09, 0.22, 6]} />
        <meshStandardMaterial color="#382c61" metalness={0.5} />
      </mesh>
    </group>
  )
}

/** Plains of Edit: Scriptorium parchment arch with warm lamps & flanking pines. */
function ScriptoriumProp({ active, cleared, index, reducedMotion }) {
  return (
    <group position={[0, 0.05, -2.05]}>
      {/* Dark arch pillars */}
      {[-1.18, 1.18].map((x) => (
        <mesh key={x} position={[x, 0.9, 0]}>
          <boxGeometry args={[0.28, 1.8, 0.34]} />
          <meshStandardMaterial color="#271e52" roughness={0.75} />
        </mesh>
      ))}
      {/* Glowing parchment scroll lintel */}
      <mesh position={[0, 1.82, 0]}>
        <boxGeometry args={[2.7, 0.42, 0.22]} />
        <meshStandardMaterial
          color="#fff4d2"
          emissive="#ffd67b"
          emissiveIntensity={active ? 1.1 : cleared ? 0.75 : 0.45}
          roughness={0.4}
        />
      </mesh>
      {/* Scroll end caps */}
      {[-1.36, 1.36].map((x) => (
        <mesh key={x} position={[x, 1.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.32, 12]} />
          <meshStandardMaterial color="#d49c54" metalness={0.4} roughness={0.4} />
        </mesh>
      ))}
      <Lantern position={[-1.18, 1.32, 0.22]} phase={index * 1.1} reducedMotion={reducedMotion} />
      <Lantern position={[1.18, 1.32, 0.22]} phase={index * 1.1 + 1.8} reducedMotion={reducedMotion} />
      {/* Tiny pine accent */}
      <mesh position={[-2.0, 0.75, -0.6]}>
        <coneGeometry args={[0.55, 1.9, 5]} />
        <meshStandardMaterial color="#1d144a" />
      </mesh>
      <mesh position={[2.0, 0.65, -0.5]}>
        <coneGeometry args={[0.48, 1.6, 5]} />
        <meshStandardMaterial color="#211752" />
      </mesh>
    </group>
  )
}

/** Caverns of Search: Iconic dark semicircular cave archway with twin flickering warm lanterns. */
function CavernProp({ active, cleared, index, reducedMotion }) {
  const glowColor = cleared ? '#7df2b8' : active ? '#ffd876' : '#ffae52'
  return (
    <group position={[0, 0, -2.1]}>
      {/* Smooth outer rocky stone arch dome */}
      <mesh position={[0, 0.15, -0.14]}>
        <torusGeometry args={[1.68, 0.34, 10, 28, Math.PI]} />
        <meshStandardMaterial color="#271d59" roughness={0.9} />
      </mesh>
      {/* Semicircular dark tunnel silhouette */}
      <mesh position={[0, 0.15, -0.02]}>
        <circleGeometry args={[1.62, 28, 0, Math.PI]} />
        <meshBasicMaterial color="#0b0820" side={THREE.DoubleSide} />
      </mesh>
      {/* Inner beveled stone arch rim */}
      <mesh position={[0, 0.15, 0.06]}>
        <torusGeometry args={[1.6, 0.14, 8, 28, Math.PI]} />
        <meshStandardMaterial
          color="#3b2f78"
          emissive={active ? '#5e49b8' : '#261b54'}
          emissiveIntensity={active ? 0.85 : 0.32}
          roughness={0.8}
        />
      </mesh>
      {/* Glowing twin amber cave lanterns */}
      <Lantern position={[-1.25, 0.92, 0.25]} color={glowColor} phase={index * 1.4} reducedMotion={reducedMotion} />
      <Lantern position={[1.25, 0.92, 0.25]} color={glowColor} phase={index * 1.4 + 2.3} reducedMotion={reducedMotion} />
      {/* Glowing crystal accent beside cave */}
      <mesh position={[2.02, 0.45, -0.15]} rotation={[0, 0, -0.22]}>
        <octahedronGeometry args={[0.32]} />
        <meshStandardMaterial color="#8ab4ff" emissive="#638eff" emissiveIntensity={active ? 1.1 : 0.45} />
      </mesh>
    </group>
  )
}

function SpinningGear({ position, radius, speed, color = '#d6895e', glow = '#ff984f', reducedMotion }) {
  const ref = useRef()
  useFrame((_, delta) => {
    if (!reducedMotion && ref.current) ref.current.rotation.z += delta * speed
  })
  return (
    <group ref={ref} position={position}>
      <mesh>
        <torusGeometry args={[radius * 0.74, radius * 0.17, 6, 18]} />
        <meshStandardMaterial color={color} emissive={glow} emissiveIntensity={0.35} metalness={0.6} roughness={0.35} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[0, 0, (i * Math.PI) / 3]}>
          <boxGeometry args={[radius * 1.38, radius * 0.14, radius * 0.14]} />
          <meshStandardMaterial color={color} metalness={0.6} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4
        return (
          <mesh key={i} position={[Math.cos(a) * radius * 0.94, Math.sin(a) * radius * 0.94, 0]} rotation={[0, 0, a]}>
            <boxGeometry args={[radius * 0.28, radius * 0.22, radius * 0.18]} />
            <meshStandardMaterial color={color} metalness={0.55} />
          </mesh>
        )
      })}
    </group>
  )
}

/** The Foundry: Glowing furnace arch + interlocking animated brass gears + molten core. */
function FoundryProp({ active, index, reducedMotion }) {
  return (
    <group position={[0, 0, -2.15]}>
      {/* Furnace frame */}
      <mesh position={[0, 1.05, -0.2]}>
        <boxGeometry args={[2.5, 2.1, 0.5]} />
        <meshStandardMaterial color="#382349" metalness={0.45} roughness={0.7} />
      </mesh>
      {/* Chimney */}
      <mesh position={[-0.85, 2.55, -0.25]}>
        <cylinderGeometry args={[0.26, 0.36, 1.3, 8]} />
        <meshStandardMaterial color="#2b1a3b" metalness={0.5} />
      </mesh>
      {/* Molten hearth glow */}
      <mesh position={[0, 0.72, 0.08]}>
        <circleGeometry args={[0.72, 20, 0, Math.PI]} />
        <meshBasicMaterial color={active ? '#ffd670' : '#ff8c42'} />
      </mesh>
      {/* Meshing rotating gears */}
      <SpinningGear position={[-0.78, 1.65, 0.18]} radius={0.62} speed={0.95} reducedMotion={reducedMotion} />
      <SpinningGear position={[0.12, 1.98, 0.16]} radius={0.42} speed={-1.45} reducedMotion={reducedMotion} />
      <SpinningGear position={[0.92, 1.48, 0.18]} radius={0.5} speed={1.15} reducedMotion={reducedMotion} />
      <Lantern position={[-1.3, 1.0, 0.25]} color="#ff934f" phase={index * 1.5} reducedMotion={reducedMotion} />
      <Lantern position={[1.3, 1.0, 0.25]} color="#ff934f" phase={index * 1.5 + 1.2} reducedMotion={reducedMotion} />
    </group>
  )
}

/** Labyrinth of Debug: Arcane split monoliths with rotating diagnostic gyro rings. */
function LabyrinthProp({ active, cleared, reducedMotion }) {
  const ringRef = useRef()
  useFrame((_, delta) => {
    if (!reducedMotion && ringRef.current) {
      ringRef.current.rotation.z += delta * 0.8
      ringRef.current.rotation.y += delta * 0.45
    }
  })
  const accent = cleared ? '#74efb4' : '#f472b6'
  return (
    <group position={[0, 0, -2.15]}>
      {/* Twin cracked monolith pillars */}
      <mesh position={[-1.25, 1.15, 0]} rotation={[0, 0, 0.07]}>
        <boxGeometry args={[0.48, 2.35, 0.45]} />
        <meshStandardMaterial color="#2a1c4d" roughness={0.8} />
      </mesh>
      <mesh position={[1.25, 1.15, 0]} rotation={[0, 0, -0.07]}>
        <boxGeometry args={[0.48, 2.35, 0.45]} />
        <meshStandardMaterial color="#2a1c4d" roughness={0.8} />
      </mesh>
      {/* Floating broken lintel shards */}
      <mesh position={[-0.45, 2.48, 0]} rotation={[0, 0, 0.12]}>
        <boxGeometry args={[0.95, 0.32, 0.42]} />
        <meshStandardMaterial color="#382563" />
      </mesh>
      <mesh position={[0.55, 2.44, 0]} rotation={[0, 0, -0.1]}>
        <boxGeometry args={[0.95, 0.32, 0.42]} />
        <meshStandardMaterial color="#382563" />
      </mesh>
      {/* Spinning diagnostic arcane ring */}
      <group ref={ringRef} position={[0, 1.38, 0.05]}>
        <mesh>
          <torusGeometry args={[0.72, 0.045, 8, 32]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={active ? 1.5 : 0.7} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0.5, 0]}>
          <torusGeometry args={[0.48, 0.035, 8, 24]} />
          <meshStandardMaterial color="#ffd876" emissive="#ffd876" emissiveIntensity={active ? 1.2 : 0.45} />
        </mesh>
      </group>
    </group>
  )
}

/** Spire of Systems: Gothic storybook tower with warm lit windows & astrolabe crown. */
function SpireProp({ active, reducedMotion }) {
  const crownRef = useRef()
  useFrame((_, delta) => {
    if (!reducedMotion && crownRef.current) crownRef.current.rotation.y += delta * 0.75
  })
  return (
    <group position={[0, 0, -2.25]}>
      {/* Central tower */}
      <mesh position={[0, 1.4, -0.2]}>
        <cylinderGeometry args={[0.68, 0.92, 2.8, 8]} />
        <meshStandardMaterial color="#26205a" roughness={0.7} />
      </mesh>
      <mesh position={[0, 3.25, -0.2]}>
        <coneGeometry args={[0.82, 1.15, 8]} />
        <meshStandardMaterial color="#3c2f7a" />
      </mesh>
      {/* Side turrets */}
      {[-1.2, 1.2].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.95, -0.15]}>
            <cylinderGeometry args={[0.38, 0.46, 1.9, 6]} />
            <meshStandardMaterial color="#231c50" />
          </mesh>
          <mesh position={[0, 2.2, -0.15]}>
            <coneGeometry args={[0.48, 0.75, 6]} />
            <meshStandardMaterial color="#382a70" />
          </mesh>
          <mesh position={[0, 1.35, 0.24]}>
            <planeGeometry args={[0.18, 0.34]} />
            <meshBasicMaterial color="#ffe49e" />
          </mesh>
        </group>
      ))}
      {/* Glowing windows */}
      {[1.1, 1.9].map((y) => (
        <mesh key={y} position={[0, y, 0.56]}>
          <planeGeometry args={[0.24, 0.42]} />
          <meshBasicMaterial color="#ffe49e" />
        </mesh>
      ))}
      {/* Rotating astrolabe halo */}
      <group ref={crownRef} position={[0, 2.85, -0.2]}>
        <mesh rotation={[0.4, 0, 0]}>
          <torusGeometry args={[1.05, 0.035, 8, 32]} />
          <meshStandardMaterial color="#6ee7b7" emissive="#6ee7b7" emissiveIntensity={active ? 1.4 : 0.6} />
        </mesh>
      </group>
    </group>
  )
}

/** World 2 Switchyard (Gates): Steel cyber-rail gantry with swinging gate arm & semaphore lights. */
function SwitchGateProp({ active, cleared, index, reducedMotion }) {
  const armRef = useRef()
  useFrame(({ clock }) => {
    if (!armRef.current || reducedMotion) return
    armRef.current.rotation.z = cleared ? 0.65 : -0.15 + Math.sin(clock.elapsedTime * 2.1 + index) * 0.42
  })
  const color = cleared ? '#6ef2b4' : '#38e8ff'
  return (
    <group position={[0, 0, -2.15]}>
      {[-1.38, 1.38].map((x) => (
        <mesh key={x} position={[x, 1.25, 0]}>
          <boxGeometry args={[0.24, 2.5, 0.24]} />
          <meshStandardMaterial color="#122e52" metalness={0.65} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 2.38, 0]}>
        <boxGeometry args={[3.1, 0.28, 0.28]} />
        <meshStandardMaterial color="#193e6e" metalness={0.65} />
      </mesh>
      <mesh position={[0, 2.38, 0.16]}>
        <boxGeometry args={[2.4, 0.08, 0.04]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* Swinging mechanical barrier gate arm */}
      <group ref={armRef} position={[-1.15, 1.05, 0.12]}>
        <mesh position={[1.05, 0, 0]}>
          <boxGeometry args={[2.1, 0.11, 0.08]} />
          <meshStandardMaterial color="#e2f6ff" emissive={color} emissiveIntensity={active ? 0.7 : 0.25} />
        </mesh>
        <mesh position={[2.1, 0, 0]}>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshBasicMaterial color={cleared ? '#6ef2b4' : '#ffaa3b'} />
        </mesh>
      </group>
      <Lantern position={[-1.38, 2.68, 0.1]} color={color} phase={index} reducedMotion={reducedMotion} />
      <Lantern position={[1.38, 2.68, 0.1]} color="#ffaa3b" phase={index + 1.4} reducedMotion={reducedMotion} />
    </group>
  )
}

/** World 2 Switchyard (Tolls): Neon metered toll arch with spinning amber/cyan price holo-rings. */
function SwitchTollProp({ active, cleared, index, reducedMotion }) {
  const ringRef = useRef()
  useFrame((_, delta) => {
    if (!reducedMotion && ringRef.current) ringRef.current.rotation.y += delta * 1.45
  })
  const color = cleared ? '#6ef2b4' : '#ffbb55'
  return (
    <group position={[0, 0, -2.15]}>
      {[-1.3, 1.3].map((x) => (
        <mesh key={x} position={[x, 1.15, 0]}>
          <cylinderGeometry args={[0.16, 0.22, 2.3, 6]} />
          <meshStandardMaterial color="#143259" metalness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 2.25, 0]}>
        <boxGeometry args={[2.95, 0.34, 0.3]} />
        <meshStandardMaterial color="#183f70" metalness={0.6} />
      </mesh>
      {/* Spinning glowing toll meter ring */}
      <group ref={ringRef} position={[0, 1.35, 0.08]}>
        <mesh>
          <torusGeometry args={[0.62, 0.055, 8, 28]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 1.8 : 0.9} />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.42, 0.035, 8, 24]} />
          <meshStandardMaterial color="#38e8ff" emissive="#38e8ff" emissiveIntensity={1.4} />
        </mesh>
      </group>
      <Lantern position={[-1.3, 2.55, 0.1]} color="#ffbb55" phase={index} reducedMotion={reducedMotion} />
      <Lantern position={[1.3, 2.55, 0.1]} color="#38e8ff" phase={index + 1.7} reducedMotion={reducedMotion} />
    </group>
  )
}

/** World 2 Switchyard (Copy/Swap Relays): Twin Tesla signal towers with pulsing energy beam. */
function SwitchRelayProp({ active, cleared, index, reducedMotion }) {
  const beamRef = useRef()
  useFrame(({ clock }) => {
    if (!beamRef.current || reducedMotion) return
    const pulse = 0.7 + 0.5 * Math.sin(clock.elapsedTime * 9 + index)
    beamRef.current.scale.set(1, pulse, pulse)
  })
  const color = cleared ? '#6ef2b4' : '#38e8ff'
  return (
    <group position={[0, 0, -2.15]}>
      {[-1.28, 1.28].map((x, i) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 1.25, 0]}>
            <cylinderGeometry args={[0.14, 0.32, 2.5, 6]} />
            <meshStandardMaterial color="#15355e" metalness={0.7} />
          </mesh>
          {[0.9, 1.45, 2.0].map((y) => (
            <mesh key={y} rotation={[Math.PI / 2, 0, 0]} position={[0, y, 0]}>
              <torusGeometry args={[0.32, 0.04, 6, 18]} />
              <meshStandardMaterial color={i === 0 ? '#38e8ff' : '#ffbb55'} emissive={i === 0 ? '#38e8ff' : '#ffbb55'} emissiveIntensity={1.1} />
            </mesh>
          ))}
          <Lantern position={[0, 2.62, 0]} color={i === 0 ? '#38e8ff' : '#ffbb55'} phase={index + i * 2} reducedMotion={reducedMotion} />
        </group>
      ))}
      {/* Horizontal glowing relay signal beam bridging twin coils */}
      <mesh ref={beamRef} position={[0, 2.48, 0]}>
        <boxGeometry args={[2.35, 0.09, 0.09]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  )
}

/** World 3 Deep Works (Vault): Heavy brass vault arch with giant rotating vault wheel & molten pipes. */
function DeepVaultProp({ active, index, reducedMotion }) {
  return (
    <group position={[0, 0, -2.2]}>
      <mesh position={[0, 1.25, -0.25]}>
        <boxGeometry args={[2.8, 2.5, 0.55]} />
        <meshStandardMaterial color="#3d1b1f" metalness={0.55} roughness={0.65} />
      </mesh>
      {/* Glowing molten vertical conduits */}
      {[-1.12, 1.12].map((x) => (
        <mesh key={x} position={[x, 1.25, 0.12]}>
          <cylinderGeometry args={[0.09, 0.09, 2.25, 8]} />
          <meshBasicMaterial color={active ? '#ffe082' : '#ff8c3b'} />
        </mesh>
      ))}
      <SpinningGear position={[0, 1.35, 0.16]} radius={0.85} speed={0.62} color="#d9894e" glow="#ff9a42" reducedMotion={reducedMotion} />
      <Lantern position={[-1.4, 2.45, 0.15]} color="#ff9f43" phase={index} reducedMotion={reducedMotion} />
      <Lantern position={[1.4, 2.45, 0.15]} color="#ff9f43" phase={index + 1.5} reducedMotion={reducedMotion} />
    </group>
  )
}

/** World 3 Deep Works (Conveyor/Pipeline): Heavy foundry bridge gantry with rhythmic molten piston. */
function DeepConveyorProp({ active, index, reducedMotion }) {
  const pistonRef = useRef()
  useFrame(({ clock }) => {
    if (!pistonRef.current || reducedMotion) return
    pistonRef.current.position.y = 1.35 + Math.sin(clock.elapsedTime * 3.2 + index) * 0.35
  })
  return (
    <group position={[0, 0, -2.2]}>
      {[-1.32, 1.32].map((x) => (
        <mesh key={x} position={[x, 1.2, 0]}>
          <boxGeometry args={[0.38, 2.4, 0.42]} />
          <meshStandardMaterial color="#451f22" metalness={0.55} />
        </mesh>
      ))}
      <mesh position={[0, 2.38, 0]}>
        <boxGeometry args={[3.15, 0.38, 0.48]} />
        <meshStandardMaterial color="#592826" metalness={0.6} />
      </mesh>
      {/* Animated glowing molten energy piston */}
      <group ref={pistonRef} position={[0, 1.35, 0]}>
        <mesh>
          <cylinderGeometry args={[0.36, 0.42, 0.9, 8]} />
          <meshStandardMaterial color="#ff9f43" emissive="#ff6b2b" emissiveIntensity={active ? 1.7 : 0.95} />
        </mesh>
      </group>
      <Lantern position={[-1.32, 2.7, 0.15]} color="#ff8c42" phase={index} reducedMotion={reducedMotion} />
      <Lantern position={[1.32, 2.7, 0.15]} color="#ff8c42" phase={index + 1.1} reducedMotion={reducedMotion} />
    </group>
  )
}

/** World 4 Aurora Observatory (Dome): Astronomical observatory dome with sweeping emerald telescope laser. */
function AuroraDomeProp({ active, reducedMotion }) {
  const beamRef = useRef()
  useFrame(({ clock }) => {
    if (!beamRef.current || reducedMotion) return
    beamRef.current.rotation.z = -0.18 + Math.sin(clock.elapsedTime * 0.75) * 0.22
  })
  return (
    <group position={[0, 0, -2.25]}>
      <mesh position={[0, 0.72, -0.2]}>
        <cylinderGeometry args={[1.38, 1.56, 1.44, 14]} />
        <meshStandardMaterial color="#173359" metalness={0.45} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.44, -0.2]}>
        <sphereGeometry args={[1.32, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color="#234f7a"
          emissive="#45e6c4"
          emissiveIntensity={active ? 0.55 : 0.22}
          metalness={0.35}
          roughness={0.25}
        />
      </mesh>
      {/* Sweeping aurora starlight telescope laser */}
      <group ref={beamRef} position={[0.15, 2.2, -0.15]}>
        <mesh position={[0, 3.6, 0]}>
          <cylinderGeometry args={[0.04, 0.16, 7.2, 8, 1, true]} />
          <meshBasicMaterial color="#6ef7cc" transparent opacity={active ? 0.55 : 0.28} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}

/** World 4 Aurora Observatory (Radar): Rotating parabolic crystal dish with harmonic wave rings. */
function AuroraRadarProp({ active, reducedMotion }) {
  const dishRef = useRef()
  useFrame(({ clock }) => {
    if (!dishRef.current || reducedMotion) return
    dishRef.current.rotation.y = Math.sin(clock.elapsedTime * 0.9) * 0.65
  })
  return (
    <group position={[0, 0, -2.2]}>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.2, 0.45, 1.7, 6]} />
        <meshStandardMaterial color="#183861" metalness={0.55} />
      </mesh>
      <group ref={dishRef} position={[0, 1.95, 0.05]} rotation={[-0.45, 0, 0]}>
        <mesh>
          <sphereGeometry args={[1.15, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.38]} />
          <meshStandardMaterial color="#2b648f" emissive="#6ef7cc" emissiveIntensity={active ? 0.65 : 0.28} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <octahedronGeometry args={[0.22]} />
          <meshBasicMaterial color="#b8f5ff" />
        </mesh>
        <mesh position={[0, 1.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.68, 0.03, 6, 28]} />
          <meshBasicMaterial color="#a67bff" />
        </mesh>
      </group>
    </group>
  )
}

/** World 4 Aurora Observatory (Orrery): Floating crystalline orbital astrolabe. */
function AuroraOrreryProp({ active, reducedMotion }) {
  const orreryRef = useRef()
  useFrame(({ clock }, delta) => {
    if (!orreryRef.current || reducedMotion) return
    orreryRef.current.rotation.y += delta * 0.85
    orreryRef.current.position.y = 1.95 + Math.sin(clock.elapsedTime * 2.1) * 0.15
  })
  return (
    <group position={[0, 0, -2.2]}>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.65, 1.05, 0.84, 5]} />
        <meshStandardMaterial color="#1a3c66" metalness={0.45} roughness={0.35} />
      </mesh>
      <group ref={orreryRef} position={[0, 1.95, 0]}>
        <mesh>
          <octahedronGeometry args={[0.38]} />
          <meshStandardMaterial color="#8af8c8" emissive="#5ef2c8" emissiveIntensity={active ? 1.8 : 0.95} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0.35, 0]}>
          <torusGeometry args={[0.92, 0.035, 8, 32]} />
          <meshStandardMaterial color="#6ef7cc" emissive="#6ef7cc" emissiveIntensity={1.2} />
        </mesh>
        <mesh rotation={[0.45, 0, 0.6]}>
          <torusGeometry args={[1.22, 0.028, 8, 32]} />
          <meshStandardMaterial color="#b388ff" emissive="#b388ff" emissiveIntensity={1.2} />
        </mesh>
      </group>
    </group>
  )
}

/** The Summit: Grand twin starlight beacons & floating sovereign crown ring. */
function SummitProp({ active, cleared, reducedMotion }) {
  const crownRef = useRef()
  useFrame(({ clock }, delta) => {
    if (!crownRef.current || reducedMotion) return
    crownRef.current.rotation.y += delta * 1.1
    crownRef.current.position.y = 2.6 + Math.sin(clock.elapsedTime * 2.4) * 0.14
  })
  const color = cleared ? '#74efb4' : '#ffd876'
  return (
    <group position={[0, 0, -2.25]}>
      {[-1.35, 1.35].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 1.3, 0]}>
            <cylinderGeometry args={[0.24, 0.44, 2.6, 6]} />
            <meshStandardMaterial color="#2f2363" metalness={0.5} />
          </mesh>
          <mesh position={[0, 2.8, 0]}>
            <octahedronGeometry args={[0.3]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 1.8 : 0.9} />
          </mesh>
        </group>
      ))}
      <group ref={crownRef} position={[0, 2.6, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.05, 8, 36]} />
          <meshStandardMaterial color="#ffd876" emissive="#ffd876" emissiveIntensity={active ? 1.7 : 0.85} />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.32, 0]} />
          <meshStandardMaterial color="#fff6d4" emissive="#c4b5fd" emissiveIntensity={1.5} />
        </mesh>
      </group>
    </group>
  )
}

export default memo(function StageProps({ prop, active, cleared, index, reducedMotion }) {
  switch (prop) {
    case 'cavern':
      return <CavernProp active={active} cleared={cleared} index={index} reducedMotion={reducedMotion} />
    case 'foundry':
    case 'deep-clockwork':
    case 'deepworks':
      return <FoundryProp active={active} index={index} reducedMotion={reducedMotion} />
    case 'deep-vault':
      return <DeepVaultProp active={active} index={index} reducedMotion={reducedMotion} />
    case 'deep-conveyor':
      return <DeepConveyorProp active={active} index={index} reducedMotion={reducedMotion} />
    case 'labyrinth':
      return <LabyrinthProp active={active} cleared={cleared} reducedMotion={reducedMotion} />
    case 'spire':
      return <SpireProp active={active} reducedMotion={reducedMotion} />
    case 'switch-gate':
    case 'switchyard':
      return <SwitchGateProp active={active} cleared={cleared} index={index} reducedMotion={reducedMotion} />
    case 'switch-toll':
      return <SwitchTollProp active={active} cleared={cleared} index={index} reducedMotion={reducedMotion} />
    case 'switch-relay':
      return <SwitchRelayProp active={active} cleared={cleared} index={index} reducedMotion={reducedMotion} />
    case 'aurora-dome':
    case 'aurora':
      return <AuroraDomeProp active={active} reducedMotion={reducedMotion} />
    case 'aurora-radar':
      return <AuroraRadarProp active={active} reducedMotion={reducedMotion} />
    case 'aurora-orrery':
      return <AuroraOrreryProp active={active} reducedMotion={reducedMotion} />
    case 'summit':
      return <SummitProp active={active} cleared={cleared} reducedMotion={reducedMotion} />
    case 'scriptorium':
    default:
      return <ScriptoriumProp active={active} cleared={cleared} index={index} reducedMotion={reducedMotion} />
  }
})
