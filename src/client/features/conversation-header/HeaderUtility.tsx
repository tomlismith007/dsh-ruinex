import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ConversationHeaderPort } from '../../contracts/conversation-header.ts'

export interface HeaderUtilityProps {
  readonly port: ConversationHeaderPort
}

export function HeaderUtility({ port }: HeaderUtilityProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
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
  }, [open])

  return (
    <span className="dsc-header-utility" data-dsc-header-utility>
      <button
        ref={button}
        type="button"
        className="dsc-header-utility-button"
        aria-label="DeepSeek theme status"
        title="DeepSeek theme status"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        DeepSeek
      </button>
      {open ? (
        <div className="dsc-header-popover" role="dialog" aria-label="DeepSeek theme status">
          <div className="dsc-header-row"><span>Build</span><span>{snapshot.build}</span></div>
          <div className="dsc-header-row"><span>Support</span><span>{snapshot.support}</span></div>
          <div className="dsc-header-row"><span>Platform</span><span>{snapshot.platform}</span></div>
        </div>
      ) : null}
    </span>
  )
}
