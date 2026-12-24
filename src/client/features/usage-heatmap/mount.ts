import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import type { Disposer } from '../../core/cleanup.ts'
import { mountUsageSeat } from './usage-seat.ts'
import { mountStyle } from '../../core/cleanup.ts'
import narrowCardCss from '../../ui/usage/narrow-card.css'
import usageHeatmapCss from './heatmap.css'
import { acquireUsageSource } from './source.ts'
import { UsageCard } from './UsageCard.tsx'
import { mountWhaleYield } from './whale-yield.ts'

/**
 * The blank session's usage heatmap: the card the seat adapter keeps under the
 * greeting, fed by the host's `/api/dsh-ruinex/usage` snapshot.
 *
 * The card exists only while the hero does; leaving it stops the poll, and the
 * last snapshot stays in hand so returning to a blank session paints the card
 * before the next answer arrives.
 */
export const usageHeatmapFeature: ThemeFeature = {
  id: 'usage-heatmap',
  install(env) {
    const { document, logger, cleanup } = env
    cleanup.add(mountStyle(document, 'data-dsc-usage-style', `${narrowCardCss}\n${usageHeatmapCss}`))

    const source = acquireUsageSource(
      document,
      (message, error) => logger.error(`usage heatmap: ${message}`, error),
    )
    cleanup.add(() => source.dispose())

    let seat: HTMLElement | null = null
    let root: ReturnType<typeof createRoot> | null = null
    let disposeYield: Disposer = () => {}
    const unmountCard = () => {
      root?.unmount()
      root = null
    }
    const clearYield = () => {
      disposeYield()
      disposeYield = () => {}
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
          clearYield()
          seat = next
          if (next === null) {
            source.setActive(false)
            return
          }
          disposeYield = mountWhaleYield(document, next)
          source.setActive(true)
          sync()
        },
      }, error => logger.error('usage heatmap: seat listener failed', error)),
    )
    cleanup.add(() => {
      source.setActive(false)
      clearYield()
      unmountCard()
    })
  },
}
