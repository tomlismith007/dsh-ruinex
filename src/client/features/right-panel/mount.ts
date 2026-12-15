import type { ThemeFeature } from '../../activation.ts'
import { mountStyle } from '../../core/cleanup.ts'
import cardShellCss from './card-shell.css'

/**
 * Right sidebar top-wrapped card shell: extends the native DockKit card to the
 * top edge and aligns its tab strip with the Windows caption row, leaving every
 * tab, pane, tree and document surface completely host-native.
 */
export const rightPanelFeature: ThemeFeature = {
  id: 'right-panel',
  install(env) {
    env.cleanup.add(mountStyle(env.document, 'data-dsc-right-panel-card-shell', cardShellCss))
  },
}
