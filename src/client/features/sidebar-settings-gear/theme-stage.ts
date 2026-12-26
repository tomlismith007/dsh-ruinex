import type { ThemeMode } from '../../contracts/theme.ts'

/**
 * Procedural day/night stage and card choreography modeled directly on UI Library's
 * CountryMenu (`land.tsx`, `icons.tsx`, `country-menu.tsx`):
 * - WAIT = 0.1s while the segmented thumb glides into place
 * - STAY = 1.8s on stage before sinking back into a plain, quiet card
 * - AWAY = 0.56s LIFO exit, accelerated 2x when interrupted by a rapid toggle
 * - Critically damped spring `glide(t) = 1 - (1 + 7.5t) * exp(-7.5t)`
 */
export const STAGE_WAIT_S = 0.1
export const STAGE_STAY_S = 1.8
export const STAGE_AWAY_S = 0.56

export interface StagePalette {
  readonly dawnGlow: string
  readonly dawnMid: string
  readonly dawnSky: string
  readonly sunCore: string
  readonly sunMid: string
  readonly sunEdge: string
  readonly dawnRidgeFar: string
  readonly dawnRidgeWarm: string
  readonly dawnRidgeNear: string
  readonly dawnRidgeRim: string
  readonly dawnCloud: string
  readonly dawnBird: string
  readonly nightGlow: string
  readonly nightMid: string
  readonly nightDeep: string
  readonly moonTop: string
  readonly moonMid: string
  readonly moonEdge: string
  readonly starCore: string
  readonly starHalo: string
  readonly nightRidgeFar: string
  readonly nightRidgeFarEnd: string
  readonly nightRidgeNear: string
  readonly nightRidgeNearEnd: string
  readonly nightRidgeRim: string
}

const DEFAULT_PALETTE: StagePalette = {
  dawnGlow: '255 196 108',
  dawnMid: '255 224 166',
  dawnSky: '176 210 255',
  sunCore: '255 251 236',
  sunMid: '255 210 118',
  sunEdge: '244 166 68',
  dawnRidgeFar: '138 164 216',
  dawnRidgeWarm: '218 186 146',
  dawnRidgeNear: '154 170 208',
  dawnRidgeRim: '255 244 222',
  dawnCloud: '255 255 255',
  dawnBird: '72 86 118',
  nightGlow: '122 152 255',
  nightMid: '58 80 184',
  nightDeep: '24 30 62',
  moonTop: '255 255 255',
  moonMid: '226 234 255',
  moonEdge: '169 191 252',
  starCore: '244 248 255',
  starHalo: '162 192 255',
  nightRidgeFar: '56 72 132',
  nightRidgeFarEnd: '78 102 184',
  nightRidgeNear: '26 32 56',
  nightRidgeNearEnd: '38 48 86',
  nightRidgeRim: '198 218 255',
}

const SOFT_EASING = 'cubic-bezier(.45, 0, .2, 1)'

const ICON_MOVES: Readonly<Record<string, {
  readonly frames: Keyframe[]
  readonly takes: number
  readonly late: number
}>> = {
  rays: {
    frames: [
      { transform: 'none' },
      { transform: 'rotate(90deg) scale(.72)', offset: 0.5 },
      { transform: 'rotate(180deg)' },
    ],
    takes: 950,
    late: 60,
  },
  moon: {
    frames: [
      { transform: 'none' },
      { transform: 'rotate(-32deg)', offset: 0.35 },
      { transform: 'rotate(12deg)', offset: 0.7 },
      { transform: 'none' },
    ],
    takes: 850,
    late: 70,
  },
}

const runningAnimations = new WeakMap<Element, Animation[]>()

export function prefersReducedMotion(doc: Document): boolean {
  const view = doc.defaultView
  if (view === null || typeof view.matchMedia !== 'function') return false
  try {
    return view.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export function readStagePalette(doc: Document): StagePalette {
  const view = doc.defaultView
  const body = doc.body
  if (view === null || body === null) return DEFAULT_PALETTE
  const style = view.getComputedStyle(body)
  const token = (name: string, fallback: string) => {
    const raw = style.getPropertyValue(name).trim()
    return raw === '' ? fallback : raw
  }
  return {
    dawnGlow: token('--dsc-stage-dawn-glow', DEFAULT_PALETTE.dawnGlow),
    dawnMid: token('--dsc-stage-dawn-mid', DEFAULT_PALETTE.dawnMid),
    dawnSky: token('--dsc-stage-dawn-sky', DEFAULT_PALETTE.dawnSky),
    sunCore: token('--dsc-stage-sun-core', DEFAULT_PALETTE.sunCore),
    sunMid: token('--dsc-stage-sun-mid', DEFAULT_PALETTE.sunMid),
    sunEdge: token('--dsc-stage-sun-edge', DEFAULT_PALETTE.sunEdge),
    dawnRidgeFar: token('--dsc-stage-dawn-ridge-far', DEFAULT_PALETTE.dawnRidgeFar),
    dawnRidgeWarm: token('--dsc-stage-dawn-ridge-warm', DEFAULT_PALETTE.dawnRidgeWarm),
    dawnRidgeNear: token('--dsc-stage-dawn-ridge-near', DEFAULT_PALETTE.dawnRidgeNear),
    dawnRidgeRim: token('--dsc-stage-dawn-ridge-rim', DEFAULT_PALETTE.dawnRidgeRim),
    dawnCloud: token('--dsc-stage-dawn-cloud', DEFAULT_PALETTE.dawnCloud),
    dawnBird: token('--dsc-stage-dawn-bird', DEFAULT_PALETTE.dawnBird),
    nightGlow: token('--dsc-stage-night-glow', DEFAULT_PALETTE.nightGlow),
    nightMid: token('--dsc-stage-night-mid', DEFAULT_PALETTE.nightMid),
    nightDeep: token('--dsc-stage-night-deep', DEFAULT_PALETTE.nightDeep),
    moonTop: token('--dsc-stage-moon-top', DEFAULT_PALETTE.moonTop),
    moonMid: token('--dsc-stage-moon-mid', DEFAULT_PALETTE.moonMid),
    moonEdge: token('--dsc-stage-moon-edge', DEFAULT_PALETTE.moonEdge),
    starCore: token('--dsc-stage-star-core', DEFAULT_PALETTE.starCore),
    starHalo: token('--dsc-stage-star-halo', DEFAULT_PALETTE.starHalo),
    nightRidgeFar: token('--dsc-stage-night-ridge-far', DEFAULT_PALETTE.nightRidgeFar),
    nightRidgeFarEnd: token('--dsc-stage-night-ridge-far-end', DEFAULT_PALETTE.nightRidgeFarEnd),
    nightRidgeNear: token('--dsc-stage-night-ridge-near', DEFAULT_PALETTE.nightRidgeNear),
    nightRidgeNearEnd: token('--dsc-stage-night-ridge-near-end', DEFAULT_PALETTE.nightRidgeNearEnd),
    nightRidgeRim: token('--dsc-stage-night-ridge-rim', DEFAULT_PALETTE.nightRidgeRim),
  }
}

function rgb(triplet: string, alpha?: number): string {
  return alpha === undefined ? `rgb(${triplet})` : `rgb(${triplet} / ${alpha.toFixed(3)})`
}

function smooth(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function glide(t: number): number {
  return t <= 0 ? 0 : 1 - (1 + t * 7.5) * Math.exp(-t * 7.5)
}

function chance(i: number, k: number): number {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

function exitOf(leaving: number, late: number): number {
  return leaving < 0 ? 0 : Math.pow(smooth(0, 0.44, leaving - Math.max(0, 0.16 - late) * 0.7), 1.2)
}

function drawPill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const r = Math.min(w, h) / 2
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2)
  ctx.lineTo(x + r, y + h)
  ctx.arc(x + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2)
}

function drawRidge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  baseY: number,
  points: readonly (readonly [number, number])[],
  fill: CanvasGradient,
  stroke: string | null,
): void {
  const first = points[0]
  const last = points[points.length - 1]
  if (first === undefined || last === undefined) return

  ctx.beginPath()
  ctx.moveTo(-4, height + 8)
  ctx.lineTo(-4, baseY + first[1])
  for (let i = 0; i < points.length - 1; i++) {
    const cur = points[i]
    const next = points[i + 1]
    if (cur === undefined || next === undefined) continue
    const mx = ((cur[0] + next[0]) * 0.5) * width
    const my = baseY + (cur[1] + next[1]) * 0.5
    ctx.quadraticCurveTo(cur[0] * width, baseY + cur[1], mx, my)
  }
  ctx.lineTo(width + 4, baseY + last[1])
  ctx.lineTo(width + 4, height + 8)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()

  if (stroke !== null) {
    ctx.beginPath()
    ctx.moveTo(-4, baseY + first[1])
    for (let i = 0; i < points.length - 1; i++) {
      const cur = points[i]
      const next = points[i + 1]
      if (cur === undefined || next === undefined) continue
      const mx = ((cur[0] + next[0]) * 0.5) * width
      const my = baseY + (cur[1] + next[1]) * 0.5
      ctx.quadraticCurveTo(cur[0] * width, baseY + cur[1], mx, my)
    }
    ctx.lineTo(width + 4, baseY + last[1])
    ctx.strokeStyle = stroke
    ctx.lineWidth = 0.7
    ctx.stroke()
  }
}

function createMoonDrawer(doc: Document) {
  let scratch: HTMLCanvasElement | null = null
  let scratchCtx: CanvasRenderingContext2D | null = null

  return (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    tiltRad: number,
    alpha: number,
    palette: StagePalette,
  ) => {
    if (alpha <= 0.002) return
    if (scratch === null) {
      scratch = doc.createElement('canvas')
      scratch.width = 96
      scratch.height = 96
      scratchCtx = scratch.getContext('2d')
    }
    if (scratchCtx === null || scratch === null) return

    const side = 96
    const mid = side / 2
    const mr = side * 0.34
    scratchCtx.setTransform(1, 0, 0, 1, 0, 0)
    scratchCtx.clearRect(0, 0, side, side)
    scratchCtx.save()
    scratchCtx.translate(mid, mid)
    scratchCtx.rotate(tiltRad)

    const fill = scratchCtx.createLinearGradient(-mr, -mr, mr, mr)
    fill.addColorStop(0, rgb(palette.moonTop))
    fill.addColorStop(0.55, rgb(palette.moonMid))
    fill.addColorStop(1, rgb(palette.moonEdge))
    scratchCtx.fillStyle = fill
    scratchCtx.beginPath()
    scratchCtx.arc(0, 0, mr, 0, Math.PI * 2)
    scratchCtx.fill()

    scratchCtx.globalCompositeOperation = 'destination-out'
    scratchCtx.beginPath()
    scratchCtx.arc(mr * 0.44, -mr * 0.24, mr * 0.88, 0, Math.PI * 2)
    scratchCtx.fill()
    scratchCtx.restore()
    scratchCtx.globalCompositeOperation = 'source-over'

    ctx.save()
    ctx.globalAlpha = alpha
    const drawSize = (radius / mr) * side
    ctx.drawImage(scratch, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize)
    ctx.restore()
  }
}

function drawDaybreak(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  since: number,
  leaving: number,
  palette: StagePalette,
): void {
  const sunX = width * 0.81
  const sunRestY = height * 0.52

  // 1. Atmospheric dawn wash
  {
    const out = exitOf(leaving, 0)
    const alpha = smooth(0, 0.45, since) * (1 - out)
    if (alpha > 0.002) {
      const lift = (1 - glide(since)) * 18 + out * 16
      const grad = ctx.createRadialGradient(sunX, height + 4 + lift, 4, sunX, height * 0.6 + lift, width * 0.72)
      grad.addColorStop(0, rgb(palette.dawnGlow, 0.34 * alpha))
      grad.addColorStop(0.36, rgb(palette.dawnMid, 0.2 * alpha))
      grad.addColorStop(0.7, rgb(palette.dawnSky, 0.1 * alpha))
      grad.addColorStop(1, rgb(palette.dawnCloud, 0))
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, width, height)
    }
  }

  // 2. Rising sun + radial corona + slowly turning rays
  {
    const late = 0.04
    const t = since - late
    const out = exitOf(leaving, late)
    const alpha = smooth(0, 0.35, t) * (1 - out)
    if (alpha > 0.002) {
      const y = sunRestY + (1 - glide(t)) * (height * 0.78) + out * (height * 0.78)
      const r = 8.5

      const bloomR = r * 4.2
      const halo = ctx.createRadialGradient(sunX, y, r * 0.2, sunX, y, bloomR)
      halo.addColorStop(0, rgb(palette.sunMid, 0.62 * alpha))
      halo.addColorStop(0.4, rgb(palette.dawnGlow, 0.22 * alpha))
      halo.addColorStop(1, rgb(palette.dawnGlow, 0))
      ctx.fillStyle = halo
      ctx.fillRect(sunX - bloomR, y - bloomR, bloomR * 2, bloomR * 2)

      ctx.save()
      ctx.translate(sunX, y)
      ctx.rotate(since * 0.24)
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4
        const pulse = 0.85 + 0.15 * Math.sin(since * 2.4 + i)
        ctx.strokeStyle = rgb(palette.sunEdge, 0.24 * alpha)
        ctx.lineWidth = 0.9
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(Math.cos(angle) * (r + 2.5), Math.sin(angle) * (r + 2.5))
        ctx.lineTo(Math.cos(angle) * (r + 6.5 * pulse), Math.sin(angle) * (r + 6.5 * pulse))
        ctx.stroke()
      }
      ctx.restore()

      const disc = ctx.createRadialGradient(sunX - r * 0.2, y - r * 0.2, 0.5, sunX, y, r)
      disc.addColorStop(0, rgb(palette.sunCore, 0.96 * alpha))
      disc.addColorStop(0.68, rgb(palette.sunMid, 0.92 * alpha))
      disc.addColorStop(1, rgb(palette.sunEdge, 0.86 * alpha))
      ctx.fillStyle = disc
      ctx.beginPath()
      ctx.arc(sunX, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 3. Layered morning ridges
  {
    const t1 = since - 0.02
    const out1 = exitOf(leaving, 0.02)
    const a1 = smooth(0, 0.4, t1) * (1 - out1)
    if (a1 > 0.002) {
      const dy = (1 - glide(t1)) * (height * 0.65) + out1 * (height * 0.65)
      const g1 = ctx.createLinearGradient(width * 0.25, height * 0.4, width, height)
      g1.addColorStop(0, rgb(palette.dawnRidgeFar, 0.04 * a1))
      g1.addColorStop(0.55, rgb(palette.dawnRidgeFar, 0.16 * a1))
      g1.addColorStop(1, rgb(palette.dawnRidgeWarm, 0.22 * a1))
      drawRidge(
        ctx,
        width,
        height,
        height * 0.62 + dy,
        [[0, 18], [0.22, 13], [0.44, 6], [0.64, -4], [0.82, 2], [1, -9]],
        g1,
        null,
      )
    }

    const t2 = since - 0.09
    const out2 = exitOf(leaving, 0.09)
    const a2 = smooth(0, 0.36, t2) * (1 - out2)
    if (a2 > 0.002) {
      const dy = (1 - glide(t2)) * (height * 0.65) + out2 * (height * 0.65)
      const g2 = ctx.createLinearGradient(width * 0.3, height * 0.55, width, height)
      g2.addColorStop(0, rgb(palette.dawnRidgeNear, 0.03 * a2))
      g2.addColorStop(0.5, rgb(palette.dawnRidgeNear, 0.14 * a2))
      g2.addColorStop(1, rgb(palette.dawnRidgeWarm, 0.2 * a2))
      drawRidge(
        ctx,
        width,
        height,
        height * 0.76 + dy,
        [[0, 14], [0.3, 10], [0.54, 1], [0.76, -6], [0.92, -1], [1, 4]],
        g2,
        rgb(palette.dawnRidgeRim, 0.45 * a2),
      )
    }
  }

  // 4. Sculpted drifting clouds
  {
    const clouds = [
      { x: width * 0.56, y: height * 0.28, w: 28, h: 6.5, late: 0.11, drift: 7 },
      { x: width * 0.84, y: height * 0.24, w: 22, h: 5.2, late: 0.16, drift: 5.5 },
    ]
    for (const c of clouds) {
      const t = since - c.late
      const out = exitOf(leaving, c.late)
      const alpha = smooth(0, 0.5, t) * (1 - out)
      if (alpha <= 0.002) continue
      const y = c.y + (1 - smooth(0, 0.9, t)) * 10 - since * 0.8 - out * 8
      const x = c.x + since * c.drift
      ctx.save()
      ctx.globalAlpha = alpha * 0.72
      ctx.fillStyle = rgb(palette.dawnCloud)
      ctx.beginPath()
      drawPill(ctx, x - c.w / 2, y, c.w, c.h)
      ctx.arc(x - c.w * 0.14, y, c.h * 0.62, 0, Math.PI * 2)
      ctx.arc(x + c.w * 0.16, y + 0.5, c.h * 0.48, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  // 5. Parabolic bird flock
  {
    const flock = [
      { from: [width * 0.34, height * 0.76] as const, to: [width * 0.96, height * 0.16] as const, late: 0.05, takes: 1.9, size: 5.2, beat: 3.1, lift: 9 },
      { from: [width * 0.44, height * 0.88] as const, to: [width * 1.02, height * 0.3] as const, late: 0.16, takes: 1.9, size: 4.1, beat: 3.5, lift: 7 },
      { from: [width * 0.28, height * 0.64] as const, to: [width * 0.86, height * 0.12] as const, late: 0.26, takes: 1.85, size: 3.4, beat: 3.8, lift: 6 },
    ]
    const out = exitOf(leaving, 0.04)
    for (const bird of flock) {
      const u = (since - bird.late) / bird.takes
      if (u <= 0 || u >= 1) continue
      const bx = bird.from[0] + (bird.to[0] - bird.from[0]) * u
      const by = bird.from[1] + (bird.to[1] - bird.from[1]) * u - Math.sin(u * Math.PI) * bird.lift - out * 12
      const flap = Math.sin((u * bird.takes * bird.beat + bird.late * 7) * Math.PI * 2) * bird.size * 0.42
      const alpha = smooth(0, 0.14, u) * (1 - smooth(0.78, 1, u)) * (1 - out) * 0.58
      if (alpha <= 0.002) continue

      ctx.save()
      ctx.strokeStyle = rgb(palette.dawnBird, alpha)
      ctx.lineWidth = 1.05
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(bx - bird.size, by + flap)
      ctx.quadraticCurveTo(bx - bird.size * 0.4, by - bird.size * 0.35, bx, by)
      ctx.quadraticCurveTo(bx + bird.size * 0.4, by - bird.size * 0.35, bx + bird.size, by + flap)
      ctx.stroke()
      ctx.restore()
    }
  }
}

function drawNightfall(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  since: number,
  leaving: number,
  palette: StagePalette,
  drawCrescent: ReturnType<typeof createMoonDrawer>,
): void {
  const moonX = width * 0.82
  const moonRestY = height * 0.4

  // 1. Twilight indigo + DeepSeek blue canopy
  {
    const out = exitOf(leaving, 0)
    const alpha = smooth(0, 0.45, since) * (1 - out)
    if (alpha > 0.002) {
      const lift = (1 - glide(since)) * 18 + out * 16
      const grad = ctx.createRadialGradient(moonX, height * 0.35 + lift, 6, moonX, height * 0.6 + lift, width * 0.8)
      grad.addColorStop(0, rgb(palette.nightGlow, 0.28 * alpha))
      grad.addColorStop(0.42, rgb(palette.nightMid, 0.2 * alpha))
      grad.addColorStop(0.78, rgb(palette.nightDeep, 0.12 * alpha))
      grad.addColorStop(1, rgb(palette.nightDeep, 0))
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, width, height)
    }
  }

  // 2. Twinkling starfield + 4-point cross glints (adapted from land.tsx lamps())
  {
    const late = 0.06
    const t = since - late
    const out = exitOf(leaving, late)
    if (t > 0 && out < 0.99) {
      const front = smooth(0, 0.55, t) * 1.15
      for (let i = 0; i < 18; i++) {
        const rx = 0.16 + Math.pow(chance(i, 11), 0.72) * 0.82
        const ry = 0.1 + chance(i, 17) * 0.62
        const reveal = smooth(0, 0.12, front - ry)
        if (reveal <= 0.002) continue

        const x = rx * width
        const y = ry * height - out * 8
        const beat = (t * (0.9 + chance(i, 23) * 1.3) + chance(i, 29)) % 1
        const twinkle = 0.32 + 0.68 * Math.pow(Math.sin(beat * Math.PI), 2)
        const alpha = reveal * twinkle * (1 - out) * (rx < 0.42 ? 0.55 : 0.95)

        if (i < 5) {
          const r = 2.6 + chance(i, 37) * 1.8
          const bloom = ctx.createRadialGradient(x, y, 0, x, y, r)
          bloom.addColorStop(0, rgb(palette.starCore))
          bloom.addColorStop(0.3, rgb(palette.starHalo, 0.58))
          bloom.addColorStop(1, rgb(palette.nightGlow, 0))
          ctx.globalAlpha = alpha
          ctx.fillStyle = bloom
          ctx.fillRect(x - r, y - r, r * 2, r * 2)

          ctx.strokeStyle = rgb(palette.starCore)
          ctx.lineWidth = 0.34
          ctx.beginPath()
          ctx.moveTo(x - r * 1.05 * twinkle, y)
          ctx.lineTo(x + r * 1.05 * twinkle, y)
          ctx.moveTo(x, y - r * 1.3 * twinkle)
          ctx.lineTo(x, y + r * 1.3 * twinkle)
          ctx.stroke()
        } else {
          const rad = 0.45 + chance(i, 41) * 0.65
          ctx.globalAlpha = alpha * 0.85
          ctx.fillStyle = rgb(i % 3 === 0 ? palette.starHalo : palette.starCore)
          ctx.beginPath()
          ctx.arc(x, y, rad, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1
    }
  }

  // 3. Shooting stars (3-segment fading tail adapted from land.tsx burst())
  {
    const meteors = [
      { x0: width * 0.66, y0: height * 0.14, dx: -38, dy: 16, late: 0.24, life: 0.62 },
      { x0: width * 0.94, y0: height * 0.2, dx: -32, dy: 14, late: 0.88, life: 0.56 },
    ]
    const out = exitOf(leaving, 0.12)
    const reach = (v: number) => 1 - Math.exp(-4.2 * Math.max(0, v))
    for (const m of meteors) {
      const mt = since - m.late
      if (mt <= 0 || mt >= m.life || out >= 0.99) continue
      const u = mt / m.life
      const fade = (1 - smooth(0.45, 1, u)) * (1 - out)

      ctx.lineCap = 'round'
      for (let k = 0; k < 3; k++) {
        const p = u - k * 0.055
        const q = p - 0.065
        if (q < -0.01) break
        ctx.globalAlpha = fade * (0.95 - k * 0.3)
        ctx.strokeStyle = rgb(k === 0 ? palette.moonTop : palette.starHalo)
        ctx.lineWidth = 1.05 - k * 0.28
        ctx.beginPath()
        ctx.moveTo(m.x0 + m.dx * reach(p), m.y0 + m.dy * reach(p))
        ctx.lineTo(m.x0 + m.dx * reach(q), m.y0 + m.dy * reach(q))
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }
  }

  // 4. Crescent moon + silver halo
  {
    const late = 0.04
    const t = since - late
    const out = exitOf(leaving, late)
    const alpha = smooth(0, 0.36, t) * (1 - out)
    if (alpha > 0.002) {
      const y = moonRestY + (1 - glide(t)) * (height * 0.72) + out * (height * 0.72)
      const r = 8.2

      const auraR = r * 3.8
      const aura = ctx.createRadialGradient(moonX, y, r * 0.15, moonX, y, auraR)
      aura.addColorStop(0, rgb(palette.starHalo, 0.42 * alpha))
      aura.addColorStop(0.45, rgb(palette.nightGlow, 0.16 * alpha))
      aura.addColorStop(1, rgb(palette.nightGlow, 0))
      ctx.fillStyle = aura
      ctx.fillRect(moonX - auraR, y - auraR, auraR * 2, auraR * 2)

      const tilt = (-18 * (1 - glide(t)) + Math.sin(since * 1.4) * 2.5) * (Math.PI / 180)
      drawCrescent(ctx, moonX, y, r, tilt, alpha * 0.96, palette)
    }
  }

  // 5. Nocturnal ridges with crisp moonlight rim highlight
  {
    const t1 = since - 0.01
    const out1 = exitOf(leaving, 0.01)
    const a1 = smooth(0, 0.4, t1) * (1 - out1)
    if (a1 > 0.002) {
      const dy = (1 - glide(t1)) * (height * 0.65) + out1 * (height * 0.65)
      const g1 = ctx.createLinearGradient(width * 0.3, height * 0.4, width, height)
      g1.addColorStop(0, rgb(palette.nightRidgeFar, 0.08 * a1))
      g1.addColorStop(0.6, rgb(palette.nightRidgeFar, 0.28 * a1))
      g1.addColorStop(1, rgb(palette.nightRidgeFarEnd, 0.34 * a1))
      drawRidge(
        ctx,
        width,
        height,
        height * 0.64 + dy,
        [[0, 18], [0.24, 12], [0.46, 5], [0.66, -4], [0.84, 2], [1, -8]],
        g1,
        rgb(palette.starHalo, 0.26 * a1),
      )
    }

    const t2 = since - 0.08
    const out2 = exitOf(leaving, 0.08)
    const a2 = smooth(0, 0.36, t2) * (1 - out2)
    if (a2 > 0.002) {
      const dy = (1 - glide(t2)) * (height * 0.65) + out2 * (height * 0.65)
      const g2 = ctx.createLinearGradient(width * 0.3, height * 0.6, width, height)
      g2.addColorStop(0, rgb(palette.nightRidgeNear, 0.12 * a2))
      g2.addColorStop(0.6, rgb(palette.nightRidgeNear, 0.52 * a2))
      g2.addColorStop(1, rgb(palette.nightRidgeNearEnd, 0.64 * a2))
      drawRidge(
        ctx,
        width,
        height,
        height * 0.78 + dy,
        [[0, 14], [0.32, 10], [0.56, 0], [0.78, -6], [0.92, -1], [1, 4]],
        g2,
        rgb(palette.nightRidgeRim, 0.34 * a2),
      )
    }
  }
}

export interface ThemeStageController {
  play(mode: ThemeMode): void
  destroy(): void
}

export function createThemeStageController(canvas: HTMLCanvasElement): ThemeStageController {
  const doc = canvas.ownerDocument
  const view = doc.defaultView
  const drawCrescent = createMoonDrawer(doc)

  let wanted: ThemeMode | null = null
  let shown: ThemeMode | null = null
  let since = 0
  let leaving = -1
  let last = 0
  let frame = 0
  let destroyed = false
  let palette = readStagePalette(doc)

  const clear = () => {
    const ctx = canvas.getContext('2d')
    if (ctx === null) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  const prepare = () => {
    const rect = canvas.getBoundingClientRect()
    const wide = Math.max(1, rect.width)
    const tall = Math.max(1, rect.height)
    const dpr = Math.max(1, Math.min(4, view?.devicePixelRatio ?? 1))
    const targetW = Math.round(wide * dpr)
    const targetH = Math.round(tall * dpr)
    if (Math.abs(canvas.width - targetW) > 2 || Math.abs(canvas.height - targetH) > 2) {
      canvas.width = targetW
      canvas.height = targetH
    }
    const ctx = canvas.getContext('2d')
    if (ctx === null) return null
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(canvas.width / wide, 0, 0, canvas.height / tall, 0, 0)
    ctx.imageSmoothingQuality = 'high'
    return { ctx, wide, tall }
  }

  const raf = (fn: FrameRequestCallback): number =>
    view !== null && typeof view.requestAnimationFrame === 'function'
      ? view.requestAnimationFrame(fn)
      : 0

  const cancelRaf = (id: number): void => {
    if (id !== 0 && view !== null && typeof view.cancelAnimationFrame === 'function') {
      view.cancelAnimationFrame(id)
    }
  }

  const start = (nextMode: ThemeMode) => {
    if (destroyed) return
    shown = nextMode
    leaving = -1
    since = -STAGE_WAIT_S
    last = 0
    palette = readStagePalette(doc)
    cancelRaf(frame)
    frame = raf(tick)
  }

  const tick: FrameRequestCallback = (now) => {
    if (destroyed) return
    const passed = Math.min(0.05, (now - (last || now)) / 1000)
    last = now
    since += passed

    if (leaving < 0 && since > STAGE_STAY_S) {
      leaving = 0
    }
    if (leaving >= 0) {
      leaving += shown === wanted ? passed : passed * 2
      if (leaving > STAGE_AWAY_S) {
        const gone = shown
        shown = null
        clear()
        if (wanted !== null && wanted !== gone) start(wanted)
        return
      }
    }

    const surface = prepare()
    if (surface !== null && shown !== null) {
      if (shown === 'light') {
        drawDaybreak(surface.ctx, surface.wide, surface.tall, since, leaving, palette)
      } else {
        drawNightfall(surface.ctx, surface.wide, surface.tall, since, leaving, palette, drawCrescent)
      }
    }
    frame = raf(tick)
  }

  return {
    play(nextMode) {
      if (destroyed) return
      wanted = nextMode
      if (prefersReducedMotion(doc)) {
        cancelRaf(frame)
        frame = 0
        shown = null
        leaving = -1
        clear()
        return
      }
      if (shown === null) {
        start(nextMode)
      } else if (shown !== nextMode && leaving < 0) {
        leaving = 0
      }
    },
    destroy() {
      destroyed = true
      cancelRaf(frame)
      frame = 0
      shown = null
      wanted = null
      leaving = -1
      clear()
    },
  }
}

export function triggerAccountCardChoreography(
  container: HTMLElement | null,
  mode: ThemeMode,
  includeCardSpring: boolean,
): void {
  if (container === null) return
  const prev = runningAnimations.get(container)
  if (prev !== undefined) {
    for (const anim of prev) {
      try { anim.cancel() } catch { /* ignore */ }
    }
  }
  if (prefersReducedMotion(container.ownerDocument)) return

  const moves: Animation[] = []
  const animate = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
    if (typeof el.animate !== 'function') return
    try {
      moves.push(el.animate(frames, options))
    } catch {
      // Ignore in environments without full Web Animations support.
    }
  }

  if (includeCardSpring) {
    animate(
      container,
      [
        { transform: 'none' },
        { transform: 'scale(.982)', offset: 0.28 },
        { transform: 'scale(1.005)', offset: 0.66 },
        { transform: 'none' },
      ],
      { duration: 720, easing: 'ease-in-out' },
    )
    const row2 = container.querySelectorAll(
      '.dsc-theme-seg, [data-dsc-account-update], .dshRemoteSidebarEntry, .dsc-account-settings',
    )
    for (const item of row2) {
      animate(
        item,
        [
          { transform: 'none' },
          { transform: 'translateY(-2.5px)', offset: 0.38 },
          { transform: 'none' },
        ],
        { duration: 560, delay: 60, easing: 'ease-in-out' },
      )
    }
    const row1 = container.querySelector('button[data-signed-out]')
    if (row1 !== null) {
      animate(
        row1,
        [
          { transform: 'none' },
          { transform: 'translateY(-2.5px)', offset: 0.38 },
          { transform: 'none' },
        ],
        { duration: 560, delay: 105, easing: 'ease-in-out' },
      )
    }
  }

  const moveName = mode === 'light' ? 'rays' : 'moon'
  const spec = ICON_MOVES[moveName]
  if (spec !== undefined) {
    for (const node of container.querySelectorAll(`[data-move="${moveName}"]`)) {
      animate(node, spec.frames, {
        duration: spec.takes,
        delay: spec.late,
        easing: SOFT_EASING,
      })
    }
  }

  runningAnimations.set(container, moves)
}

export function cancelAccountCardChoreography(container: HTMLElement | null): void {
  if (container === null) return
  const prev = runningAnimations.get(container)
  if (prev === undefined) return
  for (const anim of prev) {
    try { anim.cancel() } catch { /* ignore */ }
  }
  runningAnimations.delete(container)
}
