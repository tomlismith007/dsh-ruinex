/**
 * Conversation page: the transcript column and the reply surfaces.
 *
 * The stylesheet and the four adapters are a first-party port of
 * `dsh-claude-desktop-theme`'s `conversation` feature; `scripts/port-conversation.mjs`
 * reproduces every ported file from the reference clone and
 * `scripts/check-conversation-port.mjs` proves they still match.
 *
 * What this feature owns, and what it does not:
 *  - owned: transcript width, reply typography (headings, prose, lists, quotes,
 *    inline code, fenced blocks, tables), the user bubble, the turn tail
 *    (clock, actions, usage panel), the changed-files summary and the transcript
 *    edge fades;
 *  - not owned: the transcript itself, scrolling, tool call rendering, approval
 *    surfaces and the header chrome (the repo keeps its own `conversation-header`
 *    feature), all of which stay DSH's.
 *
 * The reference also seats a decorative mark under a finished reply (its author's
 * Claude starburst, or DSH's whale-tail outline). This repo ships neither: a reply
 * ends with the host's own turn tail and nothing else, so the reference's
 * `compat/reply-signature.ts` and its rules are deliberately not ported.
 *
 * Host class prefixes change between host builds, so the stylesheet is rewritten
 * through `aliasHostClasses` before it is mounted (see `compat/host-prefixes.ts`).
 */
import type { ThemeFeature } from '../../activation.ts'
import { mountChangedFiles } from '../../compat/changed-files.ts'
import { mountConversationFade } from '../../compat/conversation-fade.ts'
import { mountConversationStream } from '../../compat/conversation-stream.ts'
import { observerAvailable } from '../../compat/dom-observer.ts'
import { aliasHostClasses, hostPrefixBuild } from '../../compat/host-prefixes.ts'
import { mountRunningStatus } from '../../compat/running-status.ts'
import { DEFAULT_RUNNING_STYLE } from '../../contracts/conversation-style.ts'
import conversationCss from './conversation.css'
import transcriptCss from './transcript.css'

export const conversationFeature: ThemeFeature = {
  id: 'conversation',
  install(env) {
    const { document, logger, cleanup } = env

    const style = document.createElement('style')
    style.setAttribute('data-dsc-conversation-style', 'true')
    style.textContent = aliasHostClasses(conversationCss, hostPrefixBuild(document))
    document.head.append(style)
    cleanup.add(() => style.remove())

    /* This sheet is the repo's own, not a port: it keeps the transcript's
       off-screen rows out of the layout pass a column drag pays for. It names no
       host class, only the host's own stable attributes, so it is mounted as
       written. */
    const cost = document.createElement('style')
    cost.setAttribute('data-dsc-conversation-cost', 'true')
    cost.textContent = transcriptCss
    document.head.append(cost)
    cleanup.add(() => cost.remove())

    const report = (error: unknown) => {
      logger.error('conversation: transcript adapter failed', error)
    }

    // The adapters are verbatim reference code: they observe a live document through
    // the ambient observer API. A document that came without its browsing context (a
    // detached or non-DOM harness) gets the stylesheet alone instead.
    if (!observerAvailable(document)) return

    cleanup.add(mountConversationStream(document, report))
    cleanup.add(mountChangedFiles(document, report))
    cleanup.add(mountRunningStatus(document, DEFAULT_RUNNING_STYLE, report))
    cleanup.add(mountConversationFade(document, report))
  },
}
