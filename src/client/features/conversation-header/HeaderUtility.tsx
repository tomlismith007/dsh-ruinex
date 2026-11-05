import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { observeThemeLanguage } from '../../core/locale.ts'
import type { ThemeLanguage } from '../../core/locale.ts'
import type { ConversationHeaderPort } from '../../contracts/conversation-header.ts'

export interface HeaderUtilityProps {
  readonly port: ConversationHeaderPort
  readonly document: Document
}

/**
 * The DeepSeek whale, traced from the DeepSeek-V2 logo (32 × 24 grid): body, tail
 * and fin. Drawn as one path set so the button inherits `currentColor`.
 */
const WHALE_PATHS = [
  'M1 11V9H2V7H4V5H7V4H12V5H15V4H18V5H17V7H19V9H21V11H24V15H23V18H21V20H19V22H16V23H10V22H7V21H5V19H3V17H2V14H1Z',
  'M23 12V8H22V5H23V2H24V4H26V5H27V7H28V6H30V5H32V8H31V10H29V11H27V14H25V16H22Z',
  'M17 17H19V18H21V19H24V20H26V21H23V22H20V21H18V20H17Z',
] as const

const COPY: Record<ThemeLanguage, {
  readonly label: string
  readonly build: string
  readonly support: string
  readonly platform: string
}> = {
  zh: { label: 'DeepSeek 主题状态', build: '构建', support: '支持', platform: '平台' },
  en: { label: 'DeepSeek theme status', build: 'Build', support: 'Support', platform: 'Platform' },
}

function WhaleIcon() {
  return (
    <svg viewBox="0 0 32 24" aria-hidden="true" focusable="false">
      {WHALE_PATHS.map(path => <path key={path} d={path} />)}
    </svg>
  )
}

export function HeaderUtility({ port, document }: HeaderUtilityProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const locale = useMemo(() => observeThemeLanguage(document), [document])
  const language = useSyncExternalStore(locale.subscribe, locale.getSnapshot, locale.getSnapshot)
  const copy = COPY[language]
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [document, open])

  return (
    <span className="dsc-header-utility" data-dsc-header-utility>
      <button
        ref={button}
        type="button"
        className="dsc-header-utility-button"
        aria-label={copy.label}
        title={copy.label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <WhaleIcon />
      </button>
      {open ? (
        <div className="dsc-header-popover" role="dialog" aria-label={copy.label}>
          <div className="dsc-header-row"><span>{copy.build}</span><span>{snapshot.build}</span></div>
          <div className="dsc-header-row"><span>{copy.support}</span><span>{snapshot.support}</span></div>
          <div className="dsc-header-row"><span>{copy.platform}</span><span>{snapshot.platform}</span></div>
        </div>
      ) : null}
    </span>
  )
}
