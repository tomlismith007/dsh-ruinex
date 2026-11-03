import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ComposerPermissionPort } from '../../contracts/composer-permissions.ts'
import type { ThemeLanguage } from '../../core/locale.ts'

export interface PermissionCardProps {
  readonly port: ComposerPermissionPort
  readonly language: ThemeLanguage
}

export function PermissionCard({ port, language }: PermissionCardProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const zh = language === 'zh'
  const riskLabel = (risk: 'low' | 'medium' | 'high') => {
    if (!zh) return risk
    return risk === 'low' ? '低' : risk === 'medium' ? '中' : '高'
  }

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      const view = root.current?.ownerDocument.defaultView
      if (view !== null && view !== undefined && target instanceof view.Node && root.current?.contains(target) === true) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [open])

  return (
    <span ref={root} className="dsc-permission" data-dsc-permission>
      <button
        ref={trigger}
        type="button"
        className="dsc-permission-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        title={snapshot.selected?.label ?? (zh ? '权限' : 'Permissions')}
        onClick={() => setOpen(value => !value)}
      >
        <span className="dsc-permission-trigger-label">{snapshot.selected?.label ?? (zh ? '权限' : 'Permissions')}</span>
      </button>
      {open ? (
        <div className="dsc-permission-popover" role="dialog" aria-label={zh ? '选择权限' : 'Permissions'}>
          {snapshot.options.map(option => (
            <button
              key={option.id}
              type="button"
              className="dsc-permission-row"
              data-risk={option.risk}
              aria-pressed={snapshot.selected?.id === option.id}
              onClick={() => {
                port.select(option)
                setOpen(false)
                trigger.current?.focus()
              }}
            >
              <span className="dsc-permission-label">{option.label}</span>
              <span className="dsc-permission-risk">{riskLabel(option.risk)}</span>
              <span className="dsc-permission-check" aria-hidden="true" />
              {option.description === undefined ? null : (
                <span className="dsc-permission-description">{option.description}</span>
              )}
            </button>
          ))}
        </div>
      ) : null}
    </span>
  )
}
