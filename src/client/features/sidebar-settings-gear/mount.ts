import { createElement } from 'react'
import { mountStyle } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { AccountCardActions } from './AccountCardActions.tsx'

const LABELS = {
  zh: {
    settings: '设置',
    themeGroup: '主题切换',
    themeLight: '浅色主题',
    themeDark: '深色主题',
    themeToDark: '切换到深色主题',
    themeToLight: '切换到浅色主题',
  },
  en: {
    settings: 'Settings',
    themeGroup: 'Theme',
    themeLight: 'Light theme',
    themeDark: 'Dark theme',
    themeToDark: 'Switch to dark theme',
    themeToLight: 'Switch to light theme',
  },
} as const

/**
 * Two-tier sculpted account dock card (Option B: 12px/8px Ruinex-native
 * concentric radii on a strict 4px rhythm, 81px total height):
 *
 * - `_footArea` uses a wrapping flex layout while flattening host structural
 *   wrappers (`_settingsArea`, `_triggerRow`, `_footerActions`) via
 *   `display: contents`, so every utility action (Updater, Remote, Settings)
 *   lands in the lower control tier regardless of host DOM ownership.
 * - Upper tier (`--dsc-account-horizon: 48px` = 4px pad + 40px identity row +
 *   4px gap): host `[data-inset="true"]` padding/border are explicitly zeroed
 *   so the identity row stays dead-centered and its hover box never crosses
 *   the hairline.
 * - Horizon hairline (`_footArea::before`) and day/night Canvas stage
 *   (`.dsc-account-stage`) both bind to `--dsc-account-horizon` so the stage
 *   fills the entire upper half flush to the 1px divider with zero gap.
 * - Lower tier (32px = 4px gap + 24px controls + 4px bottom pad): Light/Dark
 *   segmented switch on the left (`order: 10; margin-inline-end: auto`) and
 *   Updater (`order: 20`), Remote (`order: 30`), Settings (`order: 40`) on
 *   the right with uniform 24x24 boxes, 8px radii, and matching ink tone.
 * - Collapsed 48px icon rail: restores vertical flex stacks and degrades
 *   cleanly to transparent 32x32 icon buttons without the wide card shell.
 */
const STYLE = `
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] {
  --kl-bg: var(--dsc-account-bg);
  --dsc-account-pad: 4px;
  --dsc-account-row1-h: 40px;
  --dsc-account-split-gap: 4px;
  --dsc-account-horizon: calc(var(--dsc-account-pad) + var(--dsc-account-row1-h) + var(--dsc-account-split-gap));
  --dsc-account-ctrl-h: 24px;
  --dsc-account-radius: 12px;
  --dsc-account-inner-radius: 8px;
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  column-gap: 4px;
  row-gap: 0;
  box-sizing: border-box;
  width: 100%;
  margin: 8px 0 0;
  padding: var(--dsc-account-pad);
  border: 0;
  border-radius: var(--dsc-account-radius);
  background: var(--dsc-account-bg);
  color: var(--dsc-account-ink);
  box-shadow: var(--dsc-account-shadow);
  transform-origin: 34% 100%;
  transition: background-color 250ms ease-out, box-shadow 250ms ease-out;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"]::before {
  content: "";
  position: absolute;
  top: var(--dsc-account-horizon);
  left: 8px;
  right: 8px;
  height: 1px;
  background: var(--dsc-account-tint);
  pointer-events: none;
  z-index: 1;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] svg [data-move] {
  transform-box: fill-box;
  transform-origin: center;
}

.dsc-account-stage {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: var(--dsc-account-horizon, 48px);
  z-index: -1;
  overflow: hidden;
  border-radius: var(--dsc-account-radius, 12px) var(--dsc-account-radius, 12px) 0 0;
  pointer-events: none;
}

.dsc-account-stage-canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

/* Flatten host wrappers in wide mode so identity claims Row 1 and every utility
   control (Theme, Updater, Remote, Settings) aligns cleanly on Row 2 regardless
   of how many host slot/layout wrappers enclose Remote or the desktop updater. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] > [class*="_settingsArea"],
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [class*="_triggerRow"],
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] > [class*="_footerActions"],
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] :where(div, span):where(:not([data-inset="true"]):not(.dshRemoteSidebarEntry):not(.dsc-account-stage):has(.dshRemoteSidebarEntry, [data-dsc-account-update])) {
  display: contents;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [data-inset="true"] {
  order: 1;
  position: relative;
  z-index: 1;
  flex: 1 0 100%;
  width: 100%;
  min-width: 0;
  min-height: 0 !important;
  margin: 0 0 calc(var(--dsc-account-split-gap) + 1px + var(--dsc-account-split-gap)) !important;
  padding: 0 !important;
  border: 0 !important;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] > [class*="_settingsArea"] > button[data-signed-out],
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [class*="_triggerRow"] > button[data-signed-out] {
  order: 1;
  flex: 1 0 100%;
  margin: 0 0 calc(var(--dsc-account-split-gap) + 1px + var(--dsc-account-split-gap));
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  grid-template-rows: auto auto;
  column-gap: 8px;
  row-gap: 1px;
  align-content: center;
  align-items: center;
  justify-items: stretch;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  width: 100%;
  height: var(--dsc-account-row1-h);
  margin: 0;
  padding: 0 6px;
  border: 0;
  border-radius: var(--dsc-account-inner-radius);
  background: transparent;
  color: var(--dsc-account-ink);
  font-family: var(--dsc-font-ui);
  text-align: start;
  transition: background-color 150ms ease-out;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out]:hover {
  background: var(--dsc-account-tint);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out]:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] {
  grid-column: 1;
  grid-row: 1 / span 2;
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--dsc-border);
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsc-control);
  color: var(--dsc-muted);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_avatar"] svg {
  width: 15px;
  height: 15px;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] > svg {
  grid-column: 1;
  grid-row: 1 / span 2;
  width: 16px;
  height: 16px;
  justify-self: center;
  color: var(--dsc-muted);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out] [class*="_label"] {
  grid-column: 2;
  grid-row: 1;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  color: var(--dsc-account-ink);
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  letter-spacing: 0;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  text-overflow: ellipsis;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out][data-dsc-account-contact]:not([data-dsc-account-contact-only]) [class*="_label"] {
  font-size: 13px;
  line-height: 16px;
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
  color: var(--dsc-account-ink-muted);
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
  color: var(--dsc-account-ink);
  font-size: 13px;
  font-weight: 500;
  line-height: 17px;
}

.dsc-account-chrome {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dsc-account-chrome {
  display: contents;
}

/* Segmented Light/Dark theme switch (left side of the lower control tier). */
.dsc-theme-seg {
  order: 10;
  margin-inline-end: auto;
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  flex: none;
  border-radius: var(--dsc-account-inner-radius, 8px);
  background: var(--dsc-account-tint);
}

.dsc-theme-thumb {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 50%;
  border-radius: var(--dsc-account-inner-radius, 8px);
  background: var(--dsc-account-thumb);
  box-shadow: var(--dsc-account-thumb-shadow);
  transition:
    transform 320ms cubic-bezier(.32, .72, 0, 1),
    background-color 250ms ease-out,
    box-shadow 250ms ease-out;
  pointer-events: none;
}

.dsc-theme-seg[data-mode="dark"] .dsc-theme-thumb {
  transform: translateX(100%);
}

.dsc-theme-option {
  position: relative;
  display: grid;
  width: 30px;
  height: var(--dsc-account-ctrl-h, 24px);
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--dsc-account-inner-radius, 8px);
  background: none;
  color: var(--dsc-account-ink-muted);
  cursor: pointer;
  transition: color 200ms ease-out;
}

.dsc-theme-option:hover {
  color: var(--dsc-account-ink);
}

.dsc-theme-seg[data-mode="light"] .dsc-theme-option[data-mode="light"],
.dsc-theme-seg[data-mode="dark"] .dsc-theme-option[data-mode="dark"] {
  color: var(--dsc-account-ink);
}

.dsc-theme-option:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: -2px;
}

.dsc-theme-option svg {
  display: block;
  width: 15px;
  height: 15px;
}

.dsc-account-settings {
  order: 40;
}

.dsc-account-settings,
.dsc-account-action {
  position: relative;
  z-index: 1;
  display: inline-flex;
  width: var(--dsc-account-ctrl-h, 24px);
  height: var(--dsc-account-ctrl-h, 24px);
  flex: none;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--dsc-account-inner-radius, 8px);
  background: transparent;
  color: var(--dsc-account-ink-muted);
  cursor: pointer;
  transition: background-color 150ms ease-out, color 150ms ease-out;
}

.dsc-account-settings:hover,
.dsc-account-action:hover {
  background: var(--dsc-account-tint);
  color: var(--dsc-account-ink);
}

.dsc-account-settings:focus-visible,
.dsc-account-action:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: -1px;
}

.dsc-account-settings svg,
.dsc-account-action svg {
  display: block;
  width: 15px;
  height: 15px;
}

/* Remote standard entry: right-side utility button on Row 2 beside Settings. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry {
  order: 30;
  position: relative;
  z-index: 1;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide {
  order: 30;
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  width: auto;
  min-width: var(--dsc-account-ctrl-h);
  height: var(--dsc-account-ctrl-h);
  margin: 0 !important;
  padding: 0 !important;
  flex: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteModeButton {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--dsc-account-ctrl-h);
  min-width: var(--dsc-account-ctrl-h);
  height: var(--dsc-account-ctrl-h);
  min-height: var(--dsc-account-ctrl-h);
  gap: 0;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--dsc-account-inner-radius);
  background: transparent;
  color: var(--dsc-account-ink-muted) !important;
  transition: background-color 150ms ease-out, color 150ms ease-out;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteModeButton:hover {
  background: var(--dsc-account-tint);
  color: var(--dsc-account-ink) !important;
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
  top: 3px;
  right: 3px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsc-accent);
  pointer-events: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteExitLink {
  position: static;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--dsc-account-ctrl-h);
  min-width: var(--dsc-account-ctrl-h);
  height: var(--dsc-account-ctrl-h);
  padding: 0;
  border: 0;
  border-radius: var(--dsc-account-inner-radius);
  background: transparent;
  color: var(--dsc-account-ink-muted);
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

/* Desktop updater sits on Row 2 alongside Remote and Settings. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update] {
  order: 20;
  position: relative;
  z-index: 1;
  display: inline-flex;
  width: var(--dsc-account-ctrl-h);
  min-width: var(--dsc-account-ctrl-h);
  height: var(--dsc-account-ctrl-h);
  flex: none;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--dsc-account-inner-radius);
  background: transparent;
  color: var(--dsc-accent);
  font-size: 0;
  transition: background-color 150ms ease-out, color 150ms ease-out;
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

/* ============================================================================
   Collapsed 48px Icon Rail fallback (transparent vertical icon column)
   ============================================================================ */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] {
  --kl-bg: var(--dsc-sidebar);
  display: flex;
  flex-direction: column;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  width: 100%;
  min-height: 0;
  margin: 4px 0 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  transform-origin: center;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"]::before,
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dsc-account-stage {
  content: none;
  display: none;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] > [class*="_settingsArea"] {
  order: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: none;
  width: auto;
  padding: 0;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] [class*="_triggerRow"] {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: auto;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] [data-inset="true"] {
  order: 2;
  flex: none;
  width: auto;
  margin: 0 !important;
  padding: 0 !important;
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
  order: 2;
  flex: none;
  display: flex;
  width: 32px;
  height: 32px;
  justify-content: center;
  align-items: center;
  gap: 0;
  margin: 0;
  padding: 0;
  border-radius: 8px;
  background: transparent;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] [data-dsc-account-update] {
  order: 1;
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] button[data-signed-out]:hover {
  background: var(--dsc-hover);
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
  color: var(--dsc-muted);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] :is(.dsc-account-action, .dsc-sidebar-gear):hover {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] :is(.dsc-account-action, .dsc-sidebar-gear) svg {
  width: 16px;
  height: 16px;
}

/* Collapsed rail Remote entry: 32x32 centered icon button with 5px live blue dot. */
body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_collapsed"] [class*="_footArea"] .dshRemoteSidebarEntry {
  order: 0;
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
  corner-shape: round;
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
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"],
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] button[data-signed-out],
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteModeButton,
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] .dshRemoteSidebarEntry.isWide .dshRemoteExitLink,
  body[data-dsh-ruinex] [data-slot="sidebar"] [class*="_footArea"] [data-dsc-account-update],
  .dsc-theme-thumb,
  .dsc-theme-option,
  .dsc-account-settings,
  .dsc-account-action {
    transition: none;
  }
}
`

/** Account footer bar: host identity, optional contact subline, segmented theme toggle with day/night stage, and settings gear. */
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
