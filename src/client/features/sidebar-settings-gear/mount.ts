import { createElement } from 'react'
import type { ThemeFeature } from '../../activation.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { SettingsGear } from './SettingsGear.tsx'

const LABELS = { zh: '设置', en: 'Settings' } as const

/**
 * The host stacks `sidebar.footer.action` above `sidebar.settings` in a column.
 * Turn that foot into one row (user row + gear) without touching `display`,
 * so the host's Windows-titlebar rule that hides the foot keeps its say.
 */
const STYLE = `
body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] {
  flex-direction: row;
  align-items: center;
  gap: 2px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] > [class*="_settingsArea"] {
  flex: 1 1 auto;
  min-width: 0;
  width: auto;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] > [class*="_footerActions"] {
  order: 2;
  flex: none;
  width: auto;
  min-width: 0;
  justify-content: flex-end;
}

/* The host's trigger row bleeds 2px on each side; keep it inside the gear seat. */
body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] [class*="_triggerRow"] {
  width: 100%;
  margin: 4px 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] {
  flex-direction: column-reverse;
  align-items: center;
  gap: 4px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] > [class*="_settingsArea"] {
  flex: none;
  width: auto;
}

.dsc-sidebar-gear {
  display: inline-flex;
  width: 32px;
  height: 32px;
  flex: none;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-muted);
  cursor: pointer;
}

.dsc-sidebar-gear:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

.dsc-sidebar-gear:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: -1px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] .dsc-sidebar-gear {
  width: 36px;
  height: 36px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dsc-sidebar-gear svg {
  display: block;
  width: 16px;
  height: 16px;
}
`

/** Gear beside the account row that opens the host settings dialog directly. */
export const sidebarSettingsGearFeature: ThemeFeature = {
  id: 'sidebar-settings-gear',
  install(env) {
    const actions = env.host.sidebarFooterActions
    const launcher = env.host.settingsLauncher
    if (actions === undefined || launcher === undefined) return
    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-sidebar-gear-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)
    env.cleanup.add(() => style.remove())
    env.cleanup.add(actions.register({
      id: 'dsh-deepclaude-settings-gear',
      order: 10,
      locale: 'dsh-deepclaude',
      component: () => createElement(SettingsGear, {
        label: LABELS[themeLanguageOf(env.document)],
        onOpen: () => {
          if (!launcher.open()) {
            env.logger.error('dsh-deepclaude: the host settings dialog is unavailable', new Error('sidebar.settings'))
          }
        },
      }),
    }))
  },
}
