import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import { mountUsageSeat } from '../../compat/usage-seat.ts'
import type { Disposer } from '../../core/cleanup.ts'
import usageHeatmapCss from './heatmap.css'
import { createUsageSource } from './source.ts'
import { UsageCard } from './UsageCard.tsx'

/** Mount one bundled style sheet as a `<style>` element owned by the scope. */
function mountStyle(document: Document, marker: string, css: string): Disposer {
  const style = document.createElement('style')
  style.setAttribute(marker, 'true')
  style.textContent = css
  document.head.append(style)
  return () => style.remove()
}

/**
 * The blank session's usage heatmap: the card the seat adapter keeps under the
 * greeting, fed by the host's `/api/dsc-usage` snapshot.
 *
 * The card exists only while the hero does; leaving it stops the poll, and the
 * last snapshot stays in hand so returning to a blank session paints the card
 * before the next answer arrives.
 */
export const usageHeatmapFeature: ThemeFeature = {
  id: 'usage-heatmap',
  install(env) {
    const { document, logger, cleanup } = env
    cleanup.add(mountStyle(document, 'data-dsc-usage-style', usageHeatmapCss))

    const source = createUsageSource({
      document,
      report: (message, error) => logger.error(`usage heatmap: ${message}`, error),
    })
    cleanup.add(() => source.dispose())

    let seat: HTMLElement | null = null
    let root: ReturnType<typeof createRoot> | null = null
    const unmountCard = () => {
      root?.unmount()
      root = null
    }
    /* The card has no waiting state: it appears with the first accepted
       snapshot and leaves when the source reports that snapshot invalid. */
    const sync = () => {
      if (seat === null || source.current() === null) {
        unmountCard()
        return
      }
      if (root !== null) return
      root = createRoot(seat)
      root.render(createElement(UsageCard, { source, document }))
    }

    cleanup.add(source.subscribe(sync))
    cleanup.add(
      mountUsageSeat(document, {
        onSeat(next) {
          unmountCard()
          seat = next
          if (next === null) {
            source.setActive(false)
            return
          }
          source.setActive(true)
          sync()
        },
      }, error => logger.error('usage heatmap: seat listener failed', error)),
    )
    cleanup.add(() => {
      source.setActive(false)
      unmountCard()
    })
  },
}
