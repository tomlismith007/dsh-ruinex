import { createElement } from 'react'
import { mountStyle } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { AccountCardActions } from './AccountCardActions.tsx'

const LABELS = {
  zh: {
    settings: '设置',
    feedback: '意见反馈',
    signIn: '登录',
    signOut: '退出登录',
    themeToDark: '切换到深色主题',
    themeToLight: '切换到浅色主题',
  },
  en: {
    settings: 'Settings',
    feedback: 'Feedback',
    signIn: 'Sign in',
    signOut: 'Sign out',
    themeToDark: 'Switch to dark theme',
    themeToLight: 'Switch to light theme',
  },
} as const

/**
 * The account row and its two host-owned menu actions become one compact card.
 * The host still owns the trigger, avatar and account menu; the theme adds the
 * glass surface, mirrors an optional contact line, and forwards feedback and
 * sign-in/out through the menu's pinned rows instead of reimplementing them.
 */
const STYLE = `
body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 32px 1px 24px;
  row-gap: 4px;
  box-sizing: border-box;
  width: 100%;
  margin-top: 6px;
  padding: 7px 8px;
  border: 1px solid var(--dsc-account-card-border);
  border-radius: 18px;
  corner-shape: squircle;
  background: var(--dsc-account-card-fill);
  box-shadow:
    var(--dsc-account-card-shadow),
    inset 0 1px 0 var(--dsc-account-card-highlight);
  backdrop-filter: blur(20px) saturate(1.24);
  color-scheme: light;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"]::before {
  content: "";
  position: absolute;
  z-index: 0;
  inset: 0;
  border-radius: inherit;
  corner-shape: inherit;
  background:
    radial-gradient(circle at 22% 26%, var(--dsc-account-glow-accent), transparent 28%),
    radial-gradient(circle at 78% 62%, var(--dsc-account-glow-cool), transparent 29%),
    radial-gradient(circle at 45% 94%, var(--dsc-account-glow-warm), transparent 26%);
  background-repeat: no-repeat;
  background-size: 180% 180%;
  pointer-events: none;
  animation: dsc-account-aurora 18s ease-in-out infinite alternate;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"]::after {
  content: "";
  position: absolute;
  z-index: 2;
  top: 43px;
  right: 8px;
  left: 8px;
  height: 1px;
  background: var(--dsc-account-card-rule);
  pointer-events: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] > * {
  position: relative;
  z-index: 1;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] > [class*="_settingsArea"] {
  grid-area: 1 / 1;
  position: static;
  min-width: 0;
  width: auto;
  padding-right: 52px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] > [class*="_footerActions"] {
  position: relative;
  grid-area: 1 / 1 / 4 / 2;
  display: block;
  width: 100%;
  height: 100%;
  min-width: 0;
  pointer-events: none;
  z-index: 2;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] [class*="_triggerRow"] {
  position: static;
  width: 100%;
  margin: 0;
  gap: 6px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  grid-template-rows: 13px 10px;
  column-gap: 6px;
  row-gap: 0;
  align-content: center;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 0 2px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--dsc-account-card-ink);
  font-family: var(--dsc-font-ui);
  text-align: start;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out]:hover {
  background: var(--dsc-account-control-fill);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out]:focus-visible {
  outline: 2px solid var(--dsc-account-focus);
  outline-offset: 2px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] {
  grid-column: 1;
  grid-row: 1 / 3;
  display: inline-flex;
  width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--dsc-account-control-border);
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsc-account-control-fill);
  box-shadow: var(--dsc-account-avatar-shadow);
  color: var(--dsc-account-card-secondary);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] svg {
  width: 14px;
  height: 14px;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] > svg {
  grid-column: 1;
  grid-row: 1 / 3;
  width: 14px;
  height: 14px;
  justify-self: center;
  color: var(--dsc-account-card-secondary);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_label"] {
  grid-column: 2;
  grid-row: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--dsc-account-card-ink);
  font-size: 12px;
  font-weight: 600;
  line-height: 13px;
  letter-spacing: -0.01em;
  white-space: nowrap;
  text-overflow: ellipsis;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out]:not([data-dsc-account-contact]) [class*="_label"] {
  grid-row: 1 / 3;
  align-self: center;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out][data-dsc-account-contact]::after {
  content: attr(data-dsc-account-contact);
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
  overflow: hidden;
  color: var(--dsc-account-card-secondary);
  font-size: 10px;
  font-weight: 400;
  line-height: 10px;
  letter-spacing: 0.002em;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.dsc-account-chrome {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.dsc-account-settings {
  position: absolute;
  top: 4px;
  right: 0;
  display: inline-flex;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 7px;
  corner-shape: squircle;
  background: transparent;
  color: var(--dsc-account-card-secondary);
  cursor: pointer;
  pointer-events: auto;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
}

.dsc-account-settings:hover {
  border-color: var(--dsc-account-control-border);
  background: var(--dsc-account-control-fill);
  color: var(--dsc-account-card-ink);
}

.dsc-account-settings:focus-visible,
.dsc-account-action:focus-visible {
  outline: 2px solid var(--dsc-account-focus);
  outline-offset: 2px;
}

.dsc-account-settings svg {
  display: block;
  width: 14px;
  height: 14px;
}

.dsc-account-actions {
  position: absolute;
  right: 0;
  bottom: 0;
  display: flex;
  gap: 4px;
  pointer-events: auto;
}

.dsc-account-action {
  display: inline-flex;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--dsc-account-control-border);
  border-radius: 7px;
  corner-shape: squircle;
  background: var(--dsc-account-control-fill);
  box-shadow: inset 0 1px 0 var(--dsc-account-card-highlight);
  color: var(--dsc-account-control-ink);
  cursor: pointer;
  transition:
    background-color 160ms ease,
    border-color 160ms ease,
    color 160ms ease,
    transform 160ms ease;
}

.dsc-account-action:hover {
  border-color: var(--dsc-account-card-highlight);
  background: var(--dsc-account-control-hover);
  color: var(--dsc-account-card-ink);
}

.dsc-account-action:active {
  transform: translateY(1px);
}

.dsc-account-action svg {
  display: block;
  width: 13px;
  height: 13px;
}

.dsc-account-login {
  display: none;
}

body[data-dsh-deepclaude]:has([data-slot="sidebar"] button[data-signed-out="true"]) .dsc-account-login {
  display: inline-flex;
}

body[data-dsh-deepclaude]:has([data-slot="sidebar"] button[data-signed-out="true"]) .dsc-account-logout {
  display: none;
}

.dsc-account-logout:hover {
  border-color: var(--dsc-account-danger-border);
  background: var(--dsc-account-danger-fill);
  color: var(--dsc-account-danger);
}

/* Remote standard entry: keep the host button and its state, but turn the
   footer variant into the second icon on the account row. */
body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide {
  position: absolute;
  top: 4px;
  right: 28px;
  z-index: 3;
  width: 24px;
  min-width: 24px;
  max-width: 24px;
  height: 24px;
  margin: 0;
  pointer-events: auto;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteModeButton {
  width: 24px;
  min-width: 24px;
  height: 24px;
  min-height: 24px;
  justify-content: center;
  gap: 0;
  padding: 0;
  border-radius: 7px;
  color: var(--dsc-account-card-secondary);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteModeButton:hover {
  background: var(--dsc-account-control-fill);
  color: var(--dsc-account-card-ink);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide :is(
  .dshRemoteSidebarLabel,
  .dshRemoteUpdateSuffix
) {
  display: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteComputerIcon {
  width: 14px;
  height: 14px;
  flex-basis: 14px;
  margin: 0;
  color: inherit;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide.isActive {
  width: 24px;
  min-width: 24px;
  max-width: 24px;
  overflow: visible;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide.isActive .dshRemoteModeButton {
  flex: none;
  width: 24px;
  min-width: 24px;
  overflow: visible;
  padding: 0;
  color: var(--dsc-account-focus);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteExitLink {
  position: absolute;
  right: -3px;
  bottom: -3px;
  display: grid;
  width: 12px;
  min-width: 12px;
  height: 12px;
  place-items: center;
  padding: 0;
  border: 1px solid var(--dsc-account-danger-border);
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsc-account-card-fill);
  color: var(--dsc-account-danger);
  font-size: 0;
  line-height: 1;
  z-index: 4;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteExitLink::before {
  content: "×";
  font-size: 9px;
  line-height: 1;
}

/* The desktop updater is the last button in the account trigger row. The
   runtime marker keeps it separable from the connection indicator. */
body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update] {
  position: absolute;
  left: 8px;
  bottom: 7px;
  z-index: 3;
  display: inline-flex;
  width: 24px;
  min-width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--dsc-account-control-border);
  border-radius: 7px;
  background: var(--dsc-account-control-fill);
  box-shadow: inset 0 1px 0 var(--dsc-account-card-highlight);
  color: var(--dsc-account-focus);
  font-size: 0;
  pointer-events: auto;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update]:hover {
  border-color: var(--dsc-account-card-highlight);
  background: var(--dsc-account-control-hover);
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update] > span:not([aria-hidden="true"]) {
  display: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update] > [class*="_icon"] {
  display: grid;
  width: 14px;
  height: 14px;
  place-items: center;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
  margin: 0;
  padding: 6px 0 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  backdrop-filter: none;
  color-scheme: normal;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"]::before,
body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"]::after {
  display: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] > [class*="_settingsArea"] {
  order: 2;
  width: auto;
  padding-right: 0;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] > [class*="_footerActions"] {
  position: static;
  order: 1;
  display: flex;
  flex-direction: column;
  width: auto;
  height: auto;
  gap: 4px;
  justify-content: center;
  pointer-events: auto;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] button[data-signed-out] {
  display: flex;
  width: 36px;
  height: 36px;
  justify-content: center;
  gap: 0;
  padding: 0;
  border-radius: 12px;
  background: transparent;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] button[data-signed-out] [class*="_label"],
body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] button[data-signed-out]::after {
  display: none;
}

body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] {
  width: 24px;
  height: 24px;
}

/* The host hides the whole footer on a Windows titlebar rail. Our card needs
   display:grid in the expanded column, so restore that host decision here
   instead of forcing the account surface back into a hidden rail. */
[data-windows-titlebar] body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] {
  display: none;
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

@keyframes dsc-account-aurora {
  0% {
    background-position: 0% 25%, 100% 30%, 50% 100%;
  }
  55% {
    background-position: 45% 10%, 72% 65%, 40% 75%;
  }
  100% {
    background-position: 100% 50%, 25% 20%, 60% 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  body[data-dsh-deepclaude] [data-slot="sidebar"] [class*="_footArea"]::before {
    animation: none;
  }

  .dsc-account-settings,
  .dsc-account-action {
    transition: none;
  }
}
`

/** Account card in the footer: host identity, settings, feedback and sign-in/out. */
export const sidebarSettingsGearFeature: ThemeFeature = {
  id: 'sidebar-settings-gear',
  install(env) {
    const actions = env.host.sidebarFooterActions
    const launcher = env.host.settingsLauncher
    const account = env.host.accountCard
    if (actions === undefined || launcher === undefined) return
    if (account !== undefined) env.cleanup.add(account.syncContact())
    env.cleanup.add(mountStyle(env.document, 'data-dsc-sidebar-gear-style', STYLE))
    const labels = LABELS[themeLanguageOf(env.document)]
    const openMenuAction = (action: 'feedback' | 'account') => {
      void account?.openMenuAction(action).then(opened => {
        if (opened) return
        env.logger.error(
          'dsh-deepclaude: the host account menu action is unavailable',
          new Error(action),
        )
      }).catch(error => {
        env.logger.error('dsh-deepclaude: the host account menu action failed', error)
      })
    }
    env.cleanup.add(actions.register({
      id: 'dsh-deepclaude-settings-gear',
      order: 10,
      locale: 'dsh-deepclaude',
      component: ({ wide }) => createElement(AccountCardActions, {
        wide: wide === true,
        labels,
        onSettings: () => {
          if (!launcher.open()) {
            env.logger.error('dsh-deepclaude: the host settings dialog is unavailable', new Error('sidebar.settings'))
          }
        },
        onFeedback: () => openMenuAction('feedback'),
        onAccount: () => openMenuAction('account'),
        ...(env.host.theme === undefined ? {} : { theme: env.host.theme }),
      }),
    }))
  },
}
