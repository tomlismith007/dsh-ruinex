import { useSyncExternalStore } from 'react'
import type { ThemePort } from '../../contracts/theme.ts'
import { KubaiIcon } from '../../ui/KubaiIcon.tsx'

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

export function AccountCardActions({
  wide = false,
  labels,
  onSettings,
  theme,
}: AccountCardActionsProps) {
  const iconSize = wide ? 15 : 16
  const settings = (
    <button
      type="button"
      className={wide ? 'dsc-account-settings' : 'dsc-sidebar-gear'}
      aria-label={labels.settings}
      title={labels.settings}
      aria-haspopup="dialog"
      onClick={onSettings}
    >
      <KubaiIcon name="settings" size={iconSize} />
    </button>
  )
  if (!wide && theme === undefined) return settings

  return (
    <div className="dsc-account-chrome" data-dsc-account-chrome>
      {theme === undefined ? null : <ThemeAction theme={theme} labels={labels} size={iconSize} />}
      {settings}
    </div>
  )
}

function ThemeAction({
  theme,
  labels,
  size,
}: {
  readonly theme: ThemePort
  readonly labels: AccountCardLabels
  readonly size: number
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
      <KubaiIcon
        name={mode === 'dark' ? 'moon' : 'sun'}
        size={size}
        themeIcon={mode === 'dark' ? 'moon' : 'sun'}
      />
    </button>
  )
}
