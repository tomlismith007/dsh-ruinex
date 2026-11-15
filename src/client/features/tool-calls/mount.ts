/**
 * Tool calls: the host's own rows, with the fish named on the running one.
 *
 * DSH seats every call as its own flow row and, while a turn works, keeps one
 * running row at the turn's tail. `dsh-claude-style` leaves both surfaces to the
 * host; this feature keeps only the additions a DeepSeek build does not have of
 * its own — the running line's phrase, and a running row opened on the call it
 * is executing. The row, its whale, its live region and its clock stay the
 * host's nodes, and no call row is marked, folded or repainted (ADR 0023).
 */
import { mountStyle } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { observerAvailable } from '../../compat/dom-observer.ts'
import { mountRunningLine } from './running-line.ts'
import { mountToolRowOpen } from './row-open.ts'
import runningLineCss from './running-line.css'

export const toolCallsFeature: ThemeFeature = {
  id: 'tool-calls',
  install(env) {
    const { document, logger, cleanup } = env

    cleanup.add(mountStyle(document, 'data-dsc-running-line-style', runningLineCss))

    // Both adapters read a live transcript through the ambient observer API; a
    // DOM without it keeps the host rows untouched.
    if (!observerAvailable(document)) return

    cleanup.add(mountRunningLine(document, error => {
      logger.error('tool-calls: running line failed', error)
    }, env.host.runningLine ?? null))

    cleanup.add(mountToolRowOpen(document, error => {
      logger.error('tool-calls: tool row open failed', error)
    }))
  },
}
