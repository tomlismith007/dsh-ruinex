import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import type { ThemeMode, ThemePort } from '../../contracts/theme.ts'
import { KubaiIcon } from '../../ui/KubaiIcon.tsx'
import {
  cancelAccountCardChoreography,
  createThemeStageController,
  triggerAccountCardChoreography,
  type ThemeStageController,
} from './theme-stage.ts'

export interface AccountCardLabels {
  readonly settings: string
  readonly themeGroup: string
  readonly themeLight: string
  readonly themeDark: string
  readonly themeToDark: string
  readonly themeToLight: string
}

export interface AccountCardActionsProps {
  readonly wide?: boolean
  readonly labels: AccountCardLabels
  readonly onSettings: () => void
  readonly theme?: ThemePort
}

function SunSvg({ size }: { readonly size: number }) {
  return (
    <svg
      className="dsc-theme-svg-sun"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-dsc-theme-icon="sun"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="4" />
      <path
        data-move="rays"
        d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
      />
    </svg>
  )
}

function MoonSvg({ size }: { readonly size: number }) {
  return (
    <svg
      className="dsc-theme-svg-moon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-move="moon"
      data-dsc-theme-icon="moon"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </svg>
  )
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
      {theme === undefined ? null : (
        wide
          ? <WideThemeSwitch theme={theme} labels={labels} size={iconSize} />
          : <CollapsedThemeAction theme={theme} labels={labels} size={iconSize} />
      )}
      {settings}
    </div>
  )
}

function WideThemeSwitch({
  theme,
  labels,
  size,
}: {
  readonly theme: ThemePort
  readonly labels: AccountCardLabels
  readonly size: number
}) {
  const mode = useSyncExternalStore(theme.subscribe, theme.getMode, theme.getMode)
  const segRef = useRef<HTMLSpanElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageRef = useRef<ThemeStageController | null>(null)
  const prevModeRef = useRef<ThemeMode>(mode)
  const [footHost, setFootHost] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const foot = segRef.current?.closest<HTMLElement>('[class*="_footArea"]') ?? null
    setFootHost(foot)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (footHost === null || canvas === null) return
    const controller = createThemeStageController(canvas)
    stageRef.current = controller
    return () => {
      controller.destroy()
      if (stageRef.current === controller) stageRef.current = null
      cancelAccountCardChoreography(footHost)
    }
  }, [footHost])

  useEffect(() => {
    if (prevModeRef.current === mode) return
    prevModeRef.current = mode
    triggerAccountCardChoreography(footHost ?? segRef.current, mode, footHost !== null)
    stageRef.current?.play(mode)
  }, [mode, footHost])

  const choose = (next: ThemeMode) => {
    if (next === mode) return
    theme.setMode(next)
  }

  return (
    <>
      <span
        ref={segRef}
        className="dsc-theme-seg"
        role="group"
        aria-label={labels.themeGroup}
        data-dsc-account-action="theme"
        data-mode={mode}
      >
        <span className="dsc-theme-thumb" aria-hidden="true" />
        <button
          type="button"
          className="dsc-theme-option"
          data-mode="light"
          aria-label={labels.themeLight}
          title={labels.themeLight}
          aria-pressed={mode === 'light'}
          onClick={() => choose('light')}
        >
          <SunSvg size={size} />
        </button>
        <button
          type="button"
          className="dsc-theme-option"
          data-mode="dark"
          aria-label={labels.themeDark}
          title={labels.themeDark}
          aria-pressed={mode === 'dark'}
          onClick={() => choose('dark')}
        >
          <MoonSvg size={size} />
        </button>
      </span>
      {footHost === null
        ? null
        : createPortal(
          <div className="dsc-account-stage" data-dsc-account-stage aria-hidden="true">
            <canvas ref={canvasRef} className="dsc-account-stage-canvas" />
          </div>,
          footHost,
        )}
    </>
  )
}

function CollapsedThemeAction({
  theme,
  labels,
  size,
}: {
  readonly theme: ThemePort
  readonly labels: AccountCardLabels
  readonly size: number
}) {
  const mode = useSyncExternalStore(theme.subscribe, theme.getMode, theme.getMode)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const prevModeRef = useRef<ThemeMode>(mode)
  const label = mode === 'dark' ? labels.themeToLight : labels.themeToDark

  useEffect(() => {
    if (prevModeRef.current === mode) return
    prevModeRef.current = mode
    triggerAccountCardChoreography(buttonRef.current, mode, false)
  }, [mode])

  useEffect(() => () => {
    cancelAccountCardChoreography(buttonRef.current)
  }, [])

  return (
    <button
      ref={buttonRef}
      type="button"
      className="dsc-account-action dsc-account-theme"
      data-dsc-account-action="theme"
      data-mode={mode}
      aria-label={label}
      title={label}
      onClick={() => theme.setMode(mode === 'dark' ? 'light' : 'dark')}
    >
      {mode === 'dark' ? <MoonSvg size={size} /> : <SunSvg size={size} />}
    </button>
  )
}
