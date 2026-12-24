import { createElement } from 'react'
import { mountStyle } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { AccountCardActions } from './AccountCardActions.tsx'

const LABELS = {
  zh: {
    settings: '设置',
    themeToDark: '切换到深色主题',
    themeToLight: '切换到浅色主题',
  },
  en: {
    settings: 'Settings',
    themeToDark: 'Switch to dark theme',
    themeToLight: 'Switch to light theme',
  },
} as const

/**
 * Clean, opaque, dual-theme single-row rounded account dock card (Scheme B).
 *
 * Keeps the host account identity (avatar + name/contact) on the left and aligns
 * every action button (Remote, desktop updater, Theme toggle, Settings gear) in
 * one horizontal row on the right with nested 6px inner radii inside the 12px
 * outer card (12px - 6px padding = 6px).
 */
const STYLE = `
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] {
  --kl-bg: var(--dsc-btn-surface);
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  box-sizing: border-box;
  width: 100%;
  min-height: 44px;
  margin: 6px 0 0;
  padding: 6px;
  border: 1px solid var(--dsc-btn-border);
  border-radius: var(--dsc-panel-radius, 12px);
  background: var(--dsc-btn-surface);
  box-shadow: var(--dsc-btn-shadow);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] > [class*="_settingsArea"] {
  order: 1;
  position: static;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  flex: 1 1 0;
  min-width: 0;
  width: auto;
  padding: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] > [class*="_footerActions"] {
  order: 2;
  position: static;
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
  flex: none;
  box-sizing: border-box;
  width: auto;
  min-width: 0;
  min-height: 0;
  height: auto;
  margin: 0;
  padding: 0;
  border-top: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [class*="_triggerRow"] {
  position: static;
  display: flex;
  align-items: center;
  width: 100%;
  min-width: 0;
  margin: 0;
  gap: 4px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [class*="_triggerRow"] > [data-inset="true"] {
  flex: 1 1 0;
  min-width: 0;
  margin-inline: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  grid-template-rows: auto auto;
  column-gap: 8px;
  row-gap: 1px;
  align-content: center;
  align-items: center;
  justify-items: stretch;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 0 6px 0 4px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
  text-align: start;
  transition: background-color 120ms ease;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out]:hover {
  background: var(--dsc-hover);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out]:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] {
  grid-column: 1;
  grid-row: 1 / span 2;
  display: inline-flex;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--dsc-border);
  border-radius: 50%;
  background: var(--dsc-control);
  color: var(--dsc-muted);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] svg {
  width: 14px;
  height: 14px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] > svg {
  grid-column: 1;
  grid-row: 1 / span 2;
  width: 15px;
  height: 15px;
  justify-self: center;
  color: var(--dsc-muted);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_label"] {
  grid-column: 2;
  grid-row: 1;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  color: var(--dsc-text);
  font-size: 13px;
  font-weight: 500;
  line-height: 17px;
  letter-spacing: 0;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  text-overflow: ellipsis;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out][data-dsc-account-contact]:not([data-dsc-account-contact-only]) [class*="_label"] {
  font-size: 12px;
  line-height: 15px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out][data-dsc-account-contact-only] [class*="_label"] {
  display: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out]:not([data-dsc-account-contact]) [class*="_label"] {
  grid-row: 1 / span 2;
  align-self: center;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out][data-dsc-account-contact]::after {
  content: attr(data-dsc-account-contact);
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  color: var(--dsc-muted);
  font-size: 11px;
  font-weight: 400;
  line-height: 14px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  text-overflow: ellipsis;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out][data-dsc-account-contact-only]::after {
  grid-row: 1 / span 2;
  align-self: center;
  color: var(--dsc-text);
  font-size: 13px;
  font-weight: 500;
  line-height: 17px;
}

.dsc-account-chrome {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dsc-account-chrome {
  display: contents;
}

.dsc-account-settings,
.dsc-account-action {
  display: inline-flex;
  width: 28px;
  height: 28px;
  flex: none;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-muted);
  cursor: pointer;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

.dsc-account-settings:hover,
.dsc-account-action:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

.dsc-account-settings:focus-visible,
.dsc-account-action:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

.dsc-account-settings svg,
.dsc-account-action svg {
  display: block;
  width: 15px;
  height: 15px;
}

/* Remote standard entry: inline 28px icon button aligned with Theme & Settings. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  width: auto;
  min-width: 28px;
  height: 28px;
  margin: 0 !important;
  padding: 0 !important;
  flex: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteModeButton {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  min-width: 28px;
  height: 28px;
  min-height: 28px;
  gap: 0;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-muted) !important;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteModeButton:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text) !important;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide :is(
  .dshRemoteSidebarLabel,
  .dshRemoteUpdateSuffix
) {
  display: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteComputerIcon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  flex-basis: 15px;
  margin: 0;
  color: inherit !important;
  opacity: 0.76;
  transition: opacity 120ms ease;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteModeButton:hover .dshRemoteComputerIcon,
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide.isActive .dshRemoteComputerIcon {
  opacity: 1;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteComputerIcon svg {
  display: block;
  width: 15px;
  height: 15px;
  color: inherit;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide.isActive .dshRemoteModeButton {
  flex: none;
  color: var(--dsc-accent) !important;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide.isActive .dshRemoteModeButton:hover {
  background: var(--dsc-accent-soft);
  color: var(--dsc-accent) !important;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide.isActive .dshRemoteModeButton::after {
  content: "";
  position: absolute;
  top: 5px;
  right: 5px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dsc-accent);
  pointer-events: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteExitLink {
  position: static;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  min-width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-muted);
  font-size: 0;
  line-height: 1;
  transition: background-color 120ms ease, color 120ms ease;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteExitLink:hover {
  background: var(--dsc-danger-hover);
  color: var(--dsc-danger);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteExitLink::before {
  content: "×";
  font-size: 13px;
  line-height: 1;
}

/* The desktop updater sits inline in the single-row card beside the other icons. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update] {
  position: static;
  display: inline-flex;
  width: 28px;
  min-width: 28px;
  height: 28px;
  flex: none;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-accent);
  font-size: 0;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update]:hover {
  background: var(--dsc-accent-soft);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update] > span:not([aria-hidden="true"]) {
  display: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update] > [class*="_icon"] {
  display: grid;
  width: 15px;
  height: 15px;
  place-items: center;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] {
  --kl-bg: var(--dsc-sidebar);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
  min-height: 0;
  margin: 4px 0 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] > [class*="_settingsArea"] {
  order: 2;
  flex: none;
  width: auto;
  padding: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] > [class*="_footerActions"] {
  order: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: auto;
  min-height: 0;
  height: auto;
  gap: 4px;
  margin: 0;
  padding: 0;
  border-top: 0;
  justify-content: center;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] button[data-signed-out] {
  display: flex;
  width: 32px;
  height: 32px;
  justify-content: center;
  align-items: center;
  gap: 0;
  padding: 0;
  border-radius: 8px;
  background: transparent;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] button[data-signed-out] [class*="_label"],
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] button[data-signed-out]::after {
  display: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] {
  width: 24px;
  height: 24px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] :is(.dsc-account-action, .dsc-sidebar-gear, [data-dsc-account-update]) {
  width: 32px;
  min-width: 32px;
  height: 32px;
  border-radius: 8px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] :is(.dsc-account-action, .dsc-sidebar-gear) svg {
  width: 16px;
  height: 16px;
}

/* Collapsed rail Remote entry: 32x32 centered icon button with 5px live blue dot. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  width: 32px;
  margin: 0 !important;
  padding: 0 !important;
  flex: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry .dshRemoteModeButton {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  min-width: 32px;
  height: 32px;
  min-height: 32px;
  gap: 0;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsc-muted) !important;
  transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1), color 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry .dshRemoteModeButton:hover {
  background: var(--dsc-hover);
  color: var(--dsc-text) !important;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry :is(
  .dshRemoteSidebarLabel,
  .dshRemoteUpdateSuffix,
  .dshRemoteExitLink
) {
  display: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry .dshRemoteComputerIcon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  margin: 0;
  color: inherit !important;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry .dshRemoteComputerIcon svg {
  display: block;
  width: 16px;
  height: 16px;
  color: inherit;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry.isActive .dshRemoteModeButton {
  color: var(--dsc-accent) !important;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry.isActive .dshRemoteModeButton:hover {
  background: var(--dsc-accent-soft);
  color: var(--dsc-accent) !important;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry.isActive .dshRemoteModeButton::after {
  content: "";
  position: absolute;
  top: 6px;
  right: 6px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dsc-accent);
  pointer-events: none;
}

/* Keep the host's hidden footer when the 48px Windows rail is inactive (or in
   narrow drawer mode), and restore the full footer dock when the rail is active. */
[data-windows-titlebar] body[data-dsh-ruinex]:not([data-dsc-sidebar-rail="true"]) [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"],
[data-windows-titlebar] body[data-dsh-ruinex] [data-slot="root"] > div[data-sidebar-drawer] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] {
  display: none;
}

[data-windows-titlebar] body[data-dsh-ruinex][data-dsc-sidebar-rail="true"] [data-slot="root"] > div[data-sidebar-collapsed="true"]:not([data-sidebar-drawer]) [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] {
  display: flex !important;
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

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] .dsc-sidebar-gear {
  width: 32px;
  height: 32px;
  border-radius: 8px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dsc-sidebar-gear svg {
  display: block;
  width: 16px;
  height: 16px;
}

@media (prefers-reduced-motion: reduce) {
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out],
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteModeButton,
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteExitLink,
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update],
  .dsc-account-settings,
  .dsc-account-action {
    transition: none;
  }
}
`

/** Account footer bar: host identity, optional contact subline, theme toggle and settings gear. */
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
    env.cleanup.add(actions.register({
      id: 'dsh-ruinex-settings-gear',
      order: 10,
      locale: 'dsh-ruinex',
      component: ({ wide }) => createElement(AccountCardActions, {
        wide: wide === true,
        labels,
        onSettings: () => {
          if (!launcher.open()) {
            env.logger.error('dsh-ruinex: the host settings dialog is unavailable', new Error('sidebar.settings'))
          }
        },
        ...(env.host.theme === undefined ? {} : { theme: env.host.theme }),
      }),
    }))
  },
}
