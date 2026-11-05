import type { ThemeFeature } from '../../activation.ts'
import { mountFilesHover } from '../../compat/files-hover.ts'
import { mountFilesMenu } from '../../compat/files-menu.ts'
import { mountFilesPane } from '../../compat/files-pane.ts'
import { aliasHostClasses, hostPrefixBuild } from '../../compat/host-prefixes.ts'
import { mountRightPanes } from '../../compat/right-panes.ts'
import type { Disposer } from '../../core/cleanup.ts'
import documentMarkdownCss from './document-markdown.css'
import filesHeaderCss from './files-header.css'
import filesMotionCss from './files-motion.css'
import filesPopoverCss from './files-popover.css'
import filesTreeCss from './files-tree.css'
import frameCss from './frame.css'
import { mountPanelSeam } from './panel-seam.ts'
import rightPanelCss from './right-panel.css'

/** Mount one bundled style sheet as a `<style>` element owned by the scope. */
function mountStyle(document: Document, marker: string, css: string): Disposer {
  const style = document.createElement('style')
  style.setAttribute(marker, 'true')
  style.textContent = css
  document.head.append(style)
  return () => style.remove()
}

/**
 * The right panel: the floating card frame, the DockKit chrome, the pane layer
 * that turns floating tabs into a tiled workbench, and the rendered Markdown a
 * document pane shows.
 *
 * The card frame is CSS over the host's own DockKit; the pane layer is a compat
 * adapter over `sidebarRight.float`/`dock`, so a host build without floating
 * panes keeps the card and installs nothing else. The document typography, the
 * tree's hierarchy guides, the tree's takeover motion and the tree's row
 * tooltip and row menu are this repo's own extensions over the reference (see
 * `document-markdown.css`, `files-tree.css`, `files-motion.css` and
 * `files-popover.css` with `compat/files-hover.ts` and `compat/files-menu.ts`).
 *
 * Both ported sheets name host classes, and the host hashes those per build:
 * the sheets are authored against one build and rewritten for the one on
 * screen, exactly as the conversation feature does it. Without the rewrite the
 * frame's `[data-animating]` rules are dead CSS on every other build.
 */
export const rightPanelFeature: ThemeFeature = {
  id: 'right-panel',
  install(env) {
    const { document, logger, cleanup, host } = env
    const build = hostPrefixBuild(document)
    cleanup.add(mountStyle(document, 'data-dsc-right-panel-frame', aliasHostClasses(frameCss, build)))
    cleanup.add(mountStyle(document, 'data-dsc-right-panel-style', aliasHostClasses(rightPanelCss, build)))
    cleanup.add(mountStyle(document, 'data-dsc-right-panel-files-header', filesHeaderCss))
    cleanup.add(mountStyle(document, 'data-dsc-right-panel-markdown', documentMarkdownCss))
    cleanup.add(mountStyle(document, 'data-dsc-right-panel-tree', filesTreeCss))
    cleanup.add(mountStyle(document, 'data-dsc-right-panel-motion', filesMotionCss))
    cleanup.add(mountStyle(document, 'data-dsc-right-panel-popover', filesPopoverCss))
    cleanup.add(mountFilesPane(document, error => logger.error('right panel: files pane observer failed', error)))
    cleanup.add(mountFilesHover(document, error => logger.error('right panel: files hover failed', error)))
    cleanup.add(
      mountFilesMenu(document, host.fileActions, error => logger.error('right panel: files menu failed', error)),
    )
    cleanup.add(mountRightPanes(host.rightPanel, document, error => logger.error('right panel: pane layer failed', error)))
    cleanup.add(mountPanelSeam(document, error => logger.error('right panel: edge seam failed', error)))
  },
}
