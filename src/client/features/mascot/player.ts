import type { MascotSignalsPort, MascotState } from '../../contracts/mascot.ts'
import type { MascotAssetUrls } from './assets.ts'
import { freshMascotStage, stepMascotStage } from './stage.ts'

export interface MascotPlayerOptions {
  readonly document: Document
  readonly signals: MascotSignalsPort
  readonly assets: MascotAssetUrls
  readonly reducedMotion: boolean
  readonly onError?: (error: unknown) => void
}

export interface MascotPlayerHandle {
  mount(seat: HTMLElement): void
  unmount(): void
  setReducedMotion(reduced: boolean): void
  dispose(): void
}

/**
 * Swap one `<img>` between the bundled WebP clips. The browser owns frame
 * timing; this player only schedules stage deadlines (moment expiry, sleep,
 * minimum show time), so a still frame always renders for reduced motion.
 */
export function createMascotPlayer(options: MascotPlayerOptions): MascotPlayerHandle {
  const { document, signals, assets } = options
  const stage = freshMascotStage(Date.now())
  const root = document.createElement('div')
  root.className = 'dsc-mascot'
  root.setAttribute('aria-hidden', 'true')
  const image = document.createElement('img')
  image.className = 'dsc-mascot-image'
  image.alt = ''
  image.decoding = 'async'
  image.draggable = false
  root.append(image)

  let reduced = options.reducedMotion
  let mounted = false
  let timer: number | null = null
  let stop: (() => void) | null = null
  let renderedState: MascotState | null = null
  let renderedReduced: boolean | null = null

  function clearTimer(): void {
    if (timer === null) return
    document.defaultView?.clearTimeout(timer)
    timer = null
  }

  function apply(state: MascotState): void {
    if (renderedState === state && renderedReduced === reduced) return
    const entry = assets[state]
    const url = reduced ? entry.still : entry.webp
    if (image.getAttribute('src') !== url) image.src = url
    renderedState = state
    renderedReduced = reduced
    root.dataset.state = state
    root.dataset.reduced = reduced ? 'true' : 'false'
  }

  function schedule(nextAt: number | null): void {
    clearTimer()
    const view = document.defaultView
    if (!mounted || nextAt === null || view === null) return
    timer = view.setTimeout(() => {
      timer = null
      tick()
    }, Math.max(0, nextAt - Date.now()))
  }

  function tick(): void {
    if (!mounted) return
    try {
      const next = stepMascotStage(stage, signals.read(), Date.now())
      apply(next.state)
      schedule(next.nextAt)
    } catch (error) {
      options.onError?.(error)
    }
  }

  function start(): void {
    if (stop !== null) return
    stop = signals.subscribe(tick)
    tick()
  }

  function stopPlay(): void {
    clearTimer()
    if (stop !== null) stop()
    stop = null
    mounted = false
    renderedState = null
    renderedReduced = null
    root.remove()
  }

  image.addEventListener('error', () => {
    const state = renderedState
    if (state === null) return
    const still = assets[state].still
    if (image.getAttribute('src') !== still) {
      image.src = still
      root.dataset.fallback = 'true'
    }
  })

  return {
    mount(seat: HTMLElement): void {
      if (root.parentElement === seat && mounted) return
      mounted = true
      seat.append(root)
      start()
    },
    unmount(): void {
      stopPlay()
    },
    setReducedMotion(value: boolean): void {
      if (reduced === value) return
      reduced = value
      if (mounted) tick()
    },
    dispose(): void {
      stopPlay()
      image.remove()
    },
  }
}
