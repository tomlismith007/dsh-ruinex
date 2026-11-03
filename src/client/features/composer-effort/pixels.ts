/**
 * The highest reasoning tier's pixel field.
 *
 * Adapted from the effort pixel field in dsh-claude-desktop-theme
 * (zanwei/claude-model-selector, MIT). The field is solved as square cells
 * with a one-device-pixel gap, fades in from the left, and carries a
 * right-to-left sparkle so the strongest tier reads as a live surface rather
 * than a flat gradient. The palette comes from the theme tokens, so both
 * appearances keep the same blue family.
 */

type Color = readonly [number, number, number]

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const x = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return x * x * (3 - 2 * x)
}

function mix(from: Color, to: Color, amount: number): Color {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ]
}

function readColor(style: CSSStyleDeclaration, name: string, fallback: Color): Color {
  const parts = style.getPropertyValue(name).trim().split(/[\s,]+/u).map(Number)
  return parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)
    ? [parts[0]!, parts[1]!, parts[2]!]
    : fallback
}

function hash(row: number, column: number, seed: number): number {
  const value = Math.sin(column * (12.9898 + seed * 3.17) + row * (78.233 + seed * 5.13)) * 43758.5453
  return Math.abs(value) % 1
}

export function drawEffortPixels(canvas: HTMLCanvasElement, elapsed: number, reduced: boolean): void {
  const view = canvas.ownerDocument.defaultView
  if (view === null || canvas.width === 0 || canvas.height === 0) return
  const context = canvas.getContext('2d')
  if (context === null) return

  const ratio = Math.min(view.devicePixelRatio || 1, 2)
  const width = canvas.width / ratio
  const height = canvas.height / ratio
  const style = view.getComputedStyle(canvas)
  const left = readColor(style, '--dsc-effort-pixel-left', [184, 204, 255])
  const mid = readColor(style, '--dsc-effort-pixel-mid', [92, 124, 250])
  const peak = readColor(style, '--dsc-effort-pixel-peak', [238, 245, 255])

  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, width, height)
  context.save()
  context.beginPath()
  if (typeof context.roundRect === 'function') context.roundRect(0, 0, width, height, 8)
  else context.rect(0, 0, width, height)
  context.clip()

  const cell = width < 200 ? 5 : 6
  const gap = 1
  const columns = Math.max(1, Math.ceil(width / cell))
  const rows = Math.max(1, Math.floor(height / cell))
  const offsetY = (height - rows * cell) / 2
  const flow = elapsed / 3200

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const fx = columns > 1 ? column / (columns - 1) : 1
      const fade = smoothstep(0.02, 0.4, fx)
      if (fade <= 0.01) continue
      const phase = hash(row, column, 1) * Math.PI * 2
      const tempo = 0.0034 + hash(row, column, 2) * 0.0034
      const twinkle = reduced ? 0.58 : 0.5 + 0.5 * Math.sin(elapsed * tempo + phase)
      const wave = reduced
        ? 0
        : Math.pow(0.5 + 0.5 * Math.cos((fx + flow + row * 0.055) * Math.PI * 2), 6)
      const light = Math.max(twinkle * 0.58, wave * 1.08)
      const spark = hash(row, column, 4) > 0.74 && light > 0.54
      const color = spark || light > 0.76 ? peak : mix(left, mid, smoothstep(0.12, 0.94, fx))
      const alpha = fade * clamp(0.2 + hash(row, column, 3) * 0.24 + light * 0.72, 0, 0.98)
      context.globalAlpha = alpha
      context.fillStyle = `rgb(${Math.round(color[0])} ${Math.round(color[1])} ${Math.round(color[2])})`
      context.fillRect(
        column * cell + gap / 2,
        offsetY + row * cell + gap / 2,
        Math.max(1, cell - gap),
        Math.max(1, cell - gap),
      )
    }
  }

  context.restore()
}
