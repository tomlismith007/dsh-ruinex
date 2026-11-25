/**
 * Conversation page: the transcript column and the reply surfaces.
 *
 * The stylesheet and the streaming/fade adapters started as a port of
 * `dsh-claude-desktop-theme`'s `conversation` feature. Code-block actions stay
 * the host's own; the theme only paints the card around them.
 *
 * What this feature owns, and what it does not:
 *  - owned: transcript width, reply typography (headings, prose, lists, quotes,
 *    inline code, fenced blocks, tables), the user bubble, the turn tail
 *    (clock, actions, usage panel), the transcript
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
import { mountStyle } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { mountAliasedStyle } from './aliased-style.ts'
import { mountConversationFade } from './conversation-fade.ts'
import { mountConversationStream } from './conversation-stream.ts'
import { mountRowSkip } from './row-skip.ts'
import { observerAvailable } from '../../compat/dom-observer.ts'
import conversationCss from './conversation.css'
import transcriptCss from './transcript.css'

export const conversationFeature: ThemeFeature = {
  id: 'conversation',
  install(env) {
    const { document, logger, cleanup } = env

    mountAliasedStyle(document, 'data-dsc-conversation-style', conversationCss, cleanup)

    /* The sheet is the marker rule only: `row-skip.ts` decides when a row has
       been laid out at the current width and may carry it. This is the repo's
       port of the reference row-skip policy (ADR 0037); it names no host class,
       only the host's own stable attributes. */
    cleanup.add(mountStyle(document, 'data-dsc-conversation-cost', transcriptCss))

    const report = (error: unknown) => {
      logger.error('conversation: transcript adapter failed', error)
    }

    // The adapters are verbatim reference code: they observe a live document through
    // the ambient observer API. A document that came without its browsing context (a
    // detached or non-DOM harness) gets the stylesheet alone instead.
    if (!observerAvailable(document)) return

    cleanup.add(mountRowSkip(document, report))
    cleanup.add(mountConversationStream(document, report))
    cleanup.add(mountConversationFade(document, report))
  },
}
