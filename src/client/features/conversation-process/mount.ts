/**
 * Work steps: show what the turn did, instead of a folded summary line.
 *
 * DSH renders a finished turn's work as two disclosures — the turn header
 * ("completed, took 24m51s") and one activity row per step group ("ran a
 * command, read files, updated the plan and more"). Collapsed, they are the
 * only thing a reader sees of a long stretch of work: the summary names the
 * first three kinds it can count and nothing else, and the rows underneath stay
 * shut.
 *
 * This feature opens them the way a reader would — by clicking the host's own
 * disclosure buttons — and hides the two headers once they are open, so the
 * steps themselves are what the transcript shows. Leaf disclosures (one tool
 * call, one reasoning block) keep their independent state: only the turn and
 * step-group containers are touched.
 *
 * Both halves are a first-party port of `dsh-claude-desktop-theme`'s
 * `compat/conversation-process.ts` and `features/conversation/process-expanded.css`
 * (see `scripts/lib/conversation-port.mjs`), mounted together because either one
 * alone is wrong: the stylesheet without the clicks hides headers over a still
 * collapsed body, and the clicks without the stylesheet expand into a box the
 * host still clips at its own height limit.
 */
import type { ThemeFeature } from '../../activation.ts'
import { mountConversationProcess } from '../../compat/conversation-process.ts'
import { observerAvailable } from '../../compat/dom-observer.ts'
import processExpandedCss from '../conversation/process-expanded.css'

export const conversationProcessFeature: ThemeFeature = {
  id: 'conversation-process',
  install(env) {
    const { document, logger, cleanup } = env

    /* The sheet is the reference's own, rewritten for this repo's body marker by
       the port; it names no host class, so no prefix aliasing is needed. It lives
       beside the conversation feature because that is the reference's layout. */
    const style = document.createElement('style')
    style.setAttribute('data-dsc-process-expanded', 'true')
    style.textContent = processExpandedCss
    document.head.append(style)
    cleanup.add(() => style.remove())

    // The adapter observes a live document through the ambient observer API.
    if (!observerAvailable(document)) return

    cleanup.add(mountConversationProcess(document, error => {
      logger.error('conversation: process expansion failed', error)
    }))
  },
}
