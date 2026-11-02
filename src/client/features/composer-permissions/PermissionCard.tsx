import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ComposerPermissionPort } from '../../contracts/composer-permissions.ts'

export interface PermissionCardProps {
  readonly port: ComposerPermissionPort
}

export function PermissionCard({ port }: PermissionCardProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open])

  return (
    <span className="dsc-permission" data-dsc-permission>
      <button
        ref={trigger}
        type="button"
        className="dsc-permission-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        {snapshot.selected?.label ?? 'Permissions'}
      </button>
      {open ? (
        <div className="dsc-permission-popover" role="dialog" aria-label="Permissions">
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
              <span className="dsc-permission-risk">{option.risk}</span>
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
