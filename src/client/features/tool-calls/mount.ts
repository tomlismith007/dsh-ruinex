/**
 * Tool calls: the host's own rows, with the fish named on the running one.
 *
 * DSH seats every call as its own flow row and, while a turn works, keeps one
 * running row at the turn's tail. `dsh-claude-style` leaves both surfaces to the
 * host; this feature keeps only the one addition a DeepSeek build does not have
 * of its own — the running line's phrase. The row, its whale, its live region
 * and its clock stay the host's nodes, and no call row is marked, folded or
 * repainted (ADR 0023).
 */
import type { ThemeFeature } from '../../activation.ts'
import { observerAvailable } from '../../compat/dom-observer.ts'
import { mountRunningLine } from './running-line.ts'
import runningLineCss from './running-line.css'

export const toolCallsFeature: ThemeFeature = {
  id: 'tool-calls',
  install(env) {
    const { document, logger, cleanup } = env

    const line = document.createElement('style')
    line.setAttribute('data-dsc-running-line-style', 'true')
    line.textContent = runningLineCss
    document.head.append(line)
    cleanup.add(() => line.remove())

    // The line reads a live transcript through the ambient observer API; a DOM
    // without it keeps the host row untouched.
    if (!observerAvailable(document)) return

    cleanup.add(mountRunningLine(document, error => {
      logger.error('tool-calls: running line failed', error)
    }))
  },
}
