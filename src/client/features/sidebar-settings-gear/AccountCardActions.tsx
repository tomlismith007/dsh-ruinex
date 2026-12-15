import { useSyncExternalStore } from 'react'
import type { ThemePort } from '../../contracts/theme.ts'

export interface AccountCardLabels {
  readonly settings: string
  readonly themeToDark: string
  readonly themeToLight: string
}

export interface AccountCardActionsProps {
  readonly wide?: boolean
  readonly labels: AccountCardLabels
  readonly onSettings: () => void
  readonly theme?: ThemePort
}

function GearIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg
      data-dsc-theme-icon="sun"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg
      data-dsc-theme-icon="moon"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20 15.4A8.5 8.5 0 0 1 8.6 4a8.5 8.5 0 1 0 11.4 11.4Z" />
    </svg>
  )
}

export function AccountCardActions({
  wide = false,
  labels,
  onSettings,
  theme,
}: AccountCardActionsProps) {
  const settings = (
    <button
      type="button"
      className={wide ? 'dsc-account-settings' : 'dsc-sidebar-gear'}
      aria-label={labels.settings}
      title={labels.settings}
      aria-haspopup="dialog"
      onClick={onSettings}
    >
      <GearIcon />
    </button>
  )
  if (!wide) return settings

  return (
    <div className="dsc-account-chrome" data-dsc-account-chrome>
      {theme === undefined ? null : <ThemeAction theme={theme} labels={labels} />}
      {settings}
    </div>
  )
}

function ThemeAction({
  theme,
  labels,
}: {
  readonly theme: ThemePort
  readonly labels: AccountCardLabels
}) {
  const mode = useSyncExternalStore(theme.subscribe, theme.getMode, theme.getMode)
  const label = mode === 'dark' ? labels.themeToLight : labels.themeToDark
  return (
    <button
      type="button"
      className="dsc-account-action dsc-account-theme"
      data-dsc-account-action="theme"
      aria-label={label}
      title={label}
      onClick={() => theme.setMode(mode === 'dark' ? 'light' : 'dark')}
    >
      {mode === 'dark' ? <MoonIcon /> : <SunIcon />}
    </button>
  )
}
