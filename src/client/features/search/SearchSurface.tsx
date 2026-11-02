import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { SearchPort } from '../../contracts/search.ts'

export interface SearchState {
  isOpen(): boolean
  subscribe(listener: () => void): () => void
}

export interface SearchSurfaceProps {
  readonly state: SearchState
  readonly port: SearchPort
  readonly onClose: () => void
}

export function SearchSurface({ state, port, onClose }: SearchSurfaceProps) {
  const open = useSyncExternalStore(state.subscribe, state.isOpen, state.isOpen)
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) field.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="dsc-search-overlay" data-dsc-search>
      <div className="dsc-search-dialog" role="dialog" aria-modal="true" aria-label="Search">
        <div className="dsc-search-head">
          <input ref={field} className="dsc-search-field" placeholder="Search" aria-label="Search" />
          <button type="button" className="dsc-search-close" aria-label="Close" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="dsc-search-list" role="list" aria-label="Recent items">
          {snapshot.recent.length === 0 ? (
            <div className="dsc-search-empty">No recent items</div>
          ) : snapshot.recent.map(item => (
            <div key={`${item.kind}:${item.id}`} className="dsc-search-item" role="listitem">
              <span className="dsc-search-title">{item.title}</span>
              {item.subtitle === undefined ? null : <span className="dsc-search-subtitle">{item.subtitle}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
