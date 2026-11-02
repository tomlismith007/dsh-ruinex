import type { ThemeFeature } from '../../activation.ts'

const STYLE = `
[data-sidebar-right-panel] {
  background: var(--dsc-surface);
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
  scrollbar-width: thin;
  scrollbar-color: var(--dsc-border) transparent;
}

[data-sidebar-right-panel] [data-dockkit-tab] {
  border-radius: calc(var(--dsc-radius) - 3px);
  color: var(--dsc-muted);
  font-size: 12px;
}

[data-sidebar-right-panel] [data-dockkit-tab]:hover {
  background: var(--dsc-border);
  color: var(--dsc-text);
}

[data-sidebar-right-panel] [data-dockkit-tab][data-active="true"],
[data-sidebar-right-panel] [data-dockkit-tab][aria-selected="true"] {
  background: var(--dsc-border);
  color: var(--dsc-text);
}

[data-sidebar-right-panel] [data-dockkit-pane] {
  background: var(--dsc-canvas);
  color: var(--dsc-text);
}

[data-sidebar-right-panel] [data-sidebar-right-header] {
  border-bottom: 1px solid var(--dsc-border);
}

[data-sidebar-right-panel] :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}
`

/** CSS-only slice: theme the host DockKit; never register tabs, viewers, or url targets. */
export const rightSidebarThemeFeature: ThemeFeature = {
  id: 'right-sidebar-theme',
  install(env) {
    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-right-sidebar-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)
    env.cleanup.add(() => style.remove())
  },
}
