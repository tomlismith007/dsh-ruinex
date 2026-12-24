import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { observeThemeLanguage } from '../../core/locale.ts'
import type { ThemeLanguage } from '../../core/locale.ts'
import type { SettingsLauncherPort, SettingsPort } from '../../contracts/settings.ts'
import type { UsageSource } from '../../shared/usage-source.ts'
import { copyOf } from '../../ui/usage/copy.ts'
import { UsageNarrowCard } from '../../ui/usage/NarrowCard.tsx'

export interface HeaderUtilityProps {
  readonly document: Document
  readonly settings?: SettingsPort
  readonly settingsLauncher?: SettingsLauncherPort
  readonly usageSource?: UsageSource
}

/**
 * Official DeepSeek whale emblem path (24 × 24 source coordinates, cropped to
 * 0 2.5 24 18.5). Uses `currentColor` so the button renders in official
 * DeepSeek blue when enabled and muted monochrome when paused.
 */
const DEEPSEEK_WHALE_PATH =
  'M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z'

const COPY: Record<ThemeLanguage, {
  readonly label: string
  readonly title: string
  readonly toggleLabel: string
  readonly active: string
  readonly paused: string
  readonly openSettings: string
}> = {
  zh: {
    label: 'Ruinex 插件状态',
    title: 'Ruinex',
    toggleLabel: '启用插件',
    active: '已启用',
    paused: '已暂停',
    openSettings: '打开插件设置',
  },
  en: {
    label: 'Ruinex plugin status',
    title: 'Ruinex',
    toggleLabel: 'Enable plugin',
    active: 'Enabled',
    paused: 'Paused',
    openSettings: 'Open plugin settings',
  },
}

const noSubscribe = () => () => {}

function DeepSeekWhaleIcon() {
  return (
    <svg viewBox="0 2.5 24 18.5" aria-hidden="true" focusable="false">
      <path d={DEEPSEEK_WHALE_PATH} />
    </svg>
  )
}

export function HeaderUtility({ document, settings, settingsLauncher, usageSource }: HeaderUtilityProps) {
  const enabled = useSyncExternalStore(
    settings?.subscribe ?? noSubscribe,
    () => settings?.getSnapshot().enabled !== false,
    () => settings?.getSnapshot().enabled !== false,
  )
  const snapshot = useSyncExternalStore(
    usageSource?.subscribe ?? noSubscribe,
    () => usageSource?.current() ?? null,
    () => usageSource?.current() ?? null,
  )
  const locale = useMemo(() => observeThemeLanguage(document), [document])
  const language = useSyncExternalStore(locale.subscribe, locale.getSnapshot, locale.getSnapshot)
  const copy = COPY[language]
  const usageCopy = useMemo(() => copyOf(language), [language])
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    usageSource?.setActive(open && enabled)
    return () => {
      usageSource?.setActive(false)
    }
  }, [usageSource, open, enabled])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      button.current?.focus()
    }
    const onPointerDown = (event: Event) => {
      const target = event.target
      if (target !== null && typeof target === 'object' && 'nodeType' in target && root.current?.contains(target as Node)) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('mousedown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('mousedown', onPointerDown, true)
    }
  }, [document, open])

  const togglePlugin = () => {
    if (settings === undefined) return
    void settings.write({ enabled: !enabled }).catch(() => undefined)
  }

  const showUsage = enabled && snapshot !== null

  return (
    <span ref={root} className="dsc-header-utility" data-dsc-header-utility>
      <button
        ref={button}
        type="button"
        className="dsc-header-utility-button"
        data-active={enabled ? 'true' : 'false'}
        aria-label={copy.label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <DeepSeekWhaleIcon />
      </button>
      {open ? (
        <div
          className="dsc-header-popover"
          role="dialog"
          aria-label={copy.label}
          data-has-usage={showUsage ? 'true' : 'false'}
        >
          <div className="dsc-header-popover-section dsc-header-popover-head">
            <span className="dsc-header-popover-brand" data-active={enabled ? 'true' : 'false'}>
              <DeepSeekWhaleIcon />
              <span className="dsc-header-popover-title">{copy.title}</span>
            </span>
            <span className="dsc-header-popover-badge" data-active={enabled ? 'true' : 'false'}>
              {enabled ? copy.active : copy.paused}
            </span>
          </div>
          {showUsage ? (
            <div className="dsc-header-popover-section dsc-header-popover-usage">
              <UsageNarrowCard
                snapshot={snapshot}
                copy={usageCopy}
                language={language}
                now={snapshot.computedAt}
                waiting={false}
                pending={snapshot.pending > 0}
                recovery={snapshot.recovery ?? null}
                showRows={false}
              />
            </div>
          ) : null}
          <div className="dsc-header-popover-section dsc-header-popover-controls">
            <div
              className={['dsc-header-row', settings === undefined ? '' : 'dsc-header-row-action'].filter(Boolean).join(' ')}
              onClick={settings === undefined ? undefined : event => {
                if ((event.target as Element).closest('button') !== null) return
                togglePlugin()
              }}
            >
              <span>{copy.toggleLabel}</span>
              <button
                type="button"
                role="switch"
                className="dsc-header-toggle"
                aria-label={copy.toggleLabel}
                aria-checked={enabled}
                disabled={settings === undefined}
                onClick={togglePlugin}
              >
                <span className="dsc-header-toggle-knob" aria-hidden="true" />
              </button>
            </div>
            {settingsLauncher !== undefined ? (
              <button
                type="button"
                className="dsc-header-popover-link"
                onClick={() => {
                  setOpen(false)
                  settingsLauncher.open()
                }}
              >
                {copy.openSettings}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </span>
  )
}
