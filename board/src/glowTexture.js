import * as THREE from 'three'

let cachedGlow = null
let cachedAurora = null

/** Procedural soft radial glow texture for dreamy lanterns, hero aura, and firefly bokeh. */
export function getGlowTexture() {
  if (cachedGlow) return cachedGlow
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255, 255, 255, 1)')
  g.addColorStop(0.22, 'rgba(255, 245, 210, 0.85)')
  g.addColorStop(0.52, 'rgba(255, 200, 110, 0.28)')
  g.addColorStop(1, 'rgba(255, 180, 90, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  cachedGlow = new THREE.CanvasTexture(canvas)
  cachedGlow.needsUpdate = true
  return cachedGlow
}

/** Procedural soft vertical-ray Northern Lights curtain texture (feathered on all 4 edges). */
export function getAuroraTexture() {
  if (cachedAurora) return cachedAurora
  const w = 512
  const h = 192
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  // Soft vertical shimmer bands
  for (let x = 0; x < w; x++) {
    const u = x / w
    const edgeFade = Math.sin(u * Math.PI)
    const wave =
      0.45 +
      0.28 * Math.sin(u * Math.PI * 6) +
      0.17 * Math.sin(u * Math.PI * 15 + 1.2) +
      0.1 * Math.cos(u * Math.PI * 29 + 0.4)
    const alpha = Math.max(0, Math.min(1, edgeFade * wave))
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, 'rgba(255,255,255,0)')
    grad.addColorStop(0.32, `rgba(255,255,255,${(alpha * 0.45).toFixed(3)})`)
    grad.addColorStop(0.68, `rgba(255,255,255,${(alpha * 0.95).toFixed(3)})`)
    grad.addColorStop(0.88, `rgba(255,255,255,${(alpha * 0.4).toFixed(3)})`)
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(x, 0, 1, h)
  }

  cachedAurora = new THREE.CanvasTexture(canvas)
  cachedAurora.needsUpdate = true
  return cachedAurora
}
