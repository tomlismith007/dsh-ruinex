/**
 * Work steps: a counted header while the group is folded, and one click away.
 *
 * A settled turn keeps its work in a process group. Left alone, the host folds
 * that group without saying how much work it holds; expanded by default (the
 * earlier port), the reader loses the shape of the turn and every group stays
 * open. This feature does what the reference plugin does — fold the settled
 * group through the host's own disclosure, then write what the group contains
 * into the header that remains.
 *
 * The header button, the rows, the height limit and the scrollbar belong to the
 * host. The feature adds two names (`data-dsc-process-summary`,
 * `data-dsc-process-words`) and a stylesheet that moves one 8px gap and pins one
 * overflow axis. Leaf tool calls keep their own state. A thinking row follows
 * the model state: it opens while the model reasons and closes when the state
 * leaves running, unless the reader changed it in that state; a reader's own
 * click on the group header wins for as long as the group stays in the same
 * stretch.
 *
 * The adapters live in `process-flat.ts` and `reasoning-fold.ts`; the counting
 * rule is the pure `process-summary.ts` beside this file. They exist because the
 * reference's expander (`compat/conversation-process.ts`) is a byte-checked port
 * and stays untouched while this feature takes its own road.
 */
import type { ThemeFeature } from '../../activation.ts'
import { mountProcessFlat } from './process-flat.ts'
import { mountReasoningFold } from './reasoning-fold.ts'
import { mountReasoningWindow } from './reasoning-window.ts'
import { createProcessObserver } from './observer.ts'
import { observerAvailable } from '../../compat/dom-observer.ts'
import processFlatCss from './process-flat.css'
import reasoningWindowCss from './reasoning-window.css'

export const conversationProcessFeature: ThemeFeature = {
  id: 'conversation-process',
  install(env) {
    const { document, logger, cleanup } = env

    const style = document.createElement('style')
    style.setAttribute('data-dsc-process-flat', 'true')
    style.textContent = processFlatCss
    document.head.append(style)
    cleanup.add(() => style.remove())

    const windowStyle = document.createElement('style')
    windowStyle.setAttribute('data-dsc-reason-window', 'true')
    windowStyle.textContent = reasoningWindowCss
    document.head.append(windowStyle)
    cleanup.add(() => windowStyle.remove())

    // The adapters observe a live document through the ambient observer API.
    if (!observerAvailable(document)) return

    const report = (error: unknown) => logger.error('conversation: work steps failed', error)
    const observer = createProcessObserver(document, report)
    if (observer === null) return

    cleanup.add(() => observer.dispose())
    cleanup.add(mountProcessFlat(document, report, observer))
    cleanup.add(mountReasoningFold(document, report, observer))
    cleanup.add(mountReasoningWindow(document, report, observer))
  },
}
