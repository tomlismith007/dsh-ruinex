/**
 * Tool calls: one row per run of calls, and the call itself laid out to read.
 *
 * DSH seats every call as its own flow row, and a turn that ran ten commands is
 * ten rows of the same shape. The reference plugin answers that in three layers,
 * all ported here from `dsh-claude-desktop-theme` (see
 * `scripts/lib/conversation-port.mjs`):
 *
 * 1. `compat/tool-call-groups.ts` folds a run of consecutive calls into one
 *    disclosure — a chevron and one line that counts what the run did ("thought,
 *    read 2 files, ran a command") — and rolls the live call's own description
 *    while the turn is still working. A reply, a later turn or a failure ends
 *    the run; the members stay the host's nodes, only marked and hidden.
 * 2. `compat/tool-call-labels.ts` gives an English interface English row titles
 *    (the host's own titles are Chinese-only), never touching a model's text.
 * 3. `compat/tool-call-details.ts` adds the reading affordances the host leaves
 *    out: a command painted name-then-arguments, a copy control, skill contents
 *    with line numbers, and the read preview opened without a second tool call.
 * 4. `compat/running-line.ts` turns the trailing run's disclosure into the turn's
 *    one running line: the host's own running row is hidden (never moved) while
 *    a line stands in for it, its whale and clock are borrowed, and the activity
 *    is named in Chinese (`大肥鱼…`). See `running-line.css` and ADR 0015.
 *
 * The sheet is the reference's own (`features/tool-calls/tool-calls.css`); it
 * names host classes, so its prefixes are rewritten for the build on screen.
 */
import type { ThemeFeature } from '../../activation.ts'
import { observerAvailable } from '../../compat/dom-observer.ts'
import { aliasHostClasses, hostPrefixBuild } from '../../compat/host-prefixes.ts'
import { mountRunningLine } from '../../compat/running-line.ts'
import { mountToolCallDetails } from '../../compat/tool-call-details.ts'
import { mountToolCallGroups } from '../../compat/tool-call-groups.ts'
import { mountToolCallLabels } from '../../compat/tool-call-labels.ts'
import toolCallsCss from './tool-calls.css'
import rowPreviewCss from './row-preview.css'
import runningLineCss from './running-line.css'

export const toolCallsFeature: ThemeFeature = {
  id: 'tool-calls',
  install(env) {
    const { document, logger, cleanup } = env

    const style = document.createElement('style')
    style.setAttribute('data-dsc-tool-calls', 'true')
    style.textContent = aliasHostClasses(toolCallsCss, hostPrefixBuild(document))
    document.head.append(style)
    cleanup.add(() => style.remove())

    // The port is byte-faithful, so this repo's own corrections ride after it in
    // a second sheet: a reasoning row keeps the host's one-line preview instead
    // of turning into a bare label (see row-preview.css).
    const corrections = document.createElement('style')
    corrections.setAttribute('data-dsc-tool-row-preview', 'true')
    corrections.textContent = rowPreviewCss
    document.head.append(corrections)
    cleanup.add(() => corrections.remove())

    // All three adapters read a live transcript through the ambient observer API.
    if (!observerAvailable(document)) return

    // The running line rides the grouping: it needs the marked run row and the
    // host row's clock, and its sheet hides the host row, so both mount together
    // (a DOM without the observer keeps the host row untouched).
    const line = document.createElement('style')
    line.setAttribute('data-dsc-running-line-style', 'true')
    line.textContent = runningLineCss
    document.head.append(line)
    cleanup.add(() => line.remove())

    cleanup.add(mountToolCallGroups(document, error => {
      logger.error('tool-calls: grouping failed', error)
    }))
    cleanup.add(mountRunningLine(document, error => {
      logger.error('tool-calls: running line failed', error)
    }))
    cleanup.add(mountToolCallLabels(document, error => {
      logger.error('tool-calls: labels failed', error)
    }))
    cleanup.add(mountToolCallDetails(document, error => {
      logger.error('tool-calls: details failed', error)
    }))
  },
}
