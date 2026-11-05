import type { ThemeFeature } from '../../activation.ts'
import { mountMascotSeat } from '../../compat/mascot-seat.ts'
import type { Disposer } from '../../core/cleanup.ts'
import { resolveMascotAssets, type MascotAssetUrls } from './assets.ts'
import mascotCss from './mascot.css'
import { createMascotPlayer } from './player.ts'

/** Mount one bundled style sheet as a `<style>` element owned by the scope. */
function mountStyle(document: Document, marker: string, css: string): Disposer {
  const style = document.createElement('style')
  style.setAttribute(marker, 'true')
  style.textContent = css
  document.head.append(style)
  return () => style.remove()
}

function reducedMotionQuery(document: Document): MediaQueryList | null {
  const view = document.defaultView
  if (view === null || typeof view.matchMedia !== 'function') return null
  return view.matchMedia('(prefers-reduced-motion: reduce)')
}

/**
 * The composer mascot: a whale in the gutter beside the composer card that
 * follows the session's level (idle, thinking, working) and shows a short
 * error moment when a turn or tool call fails. It reads host signals only; it
 * never writes to the composer or the transcript.
 */
export const mascotFeature: ThemeFeature = {
  id: 'mascot',
  install(env) {
    const { document, logger, cleanup } = env
    const signals = env.host.mascotSignals
    if (signals === undefined) return

    /* `require.asset` is the host's package-asset carrier. A loader without it
       (an older build or a bare test harness) has no way to serve the clips, so
       the mascot stays off instead of failing the whole activation. */
    let assets: MascotAssetUrls
    try {
      assets = resolveMascotAssets()
    } catch {
      return
    }

    cleanup.add(mountStyle(document, 'data-dsc-mascot-style', mascotCss))

    const query = reducedMotionQuery(document)
    const player = createMascotPlayer({
      document,
      signals,
      assets,
      reducedMotion: query?.matches ?? false,
      onError: error => logger.error('mascot: player failed', error),
    })
    cleanup.add(() => player.dispose())

    if (query !== null) {
      const onMotion = (event: MediaQueryListEvent): void => player.setReducedMotion(event.matches)
      query.addEventListener('change', onMotion)
      cleanup.add(() => query.removeEventListener('change', onMotion))
    }

    cleanup.add(
      mountMascotSeat(
        document,
        error => logger.error('mascot: seat listener failed', error),
        seat => {
          if (seat === null) player.unmount()
          else player.mount(seat)
        },
      ),
    )
  },
}
