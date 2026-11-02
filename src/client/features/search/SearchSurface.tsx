import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { SearchItem, SearchKind, SearchPort } from '../../contracts/search.ts'

export interface SearchState {
  isOpen(): boolean
  subscribe(listener: () => void): () => void
}

export interface SearchSurfaceProps {
  readonly state: SearchState
  readonly port: SearchPort
  readonly onClose: () => void
}

type SearchTab = 'all' | SearchKind

const TABS: readonly { readonly id: SearchTab; readonly label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'session', label: 'Sessions' },
  { id: 'project', label: 'Projects' },
  { id: 'schedule', label: 'Scheduled' },
]

const KINDS: readonly SearchKind[] = ['session', 'project', 'schedule']
const KIND_LABEL: Readonly<Record<SearchKind, string>> = {
  session: 'Sessions',
  project: 'Projects',
  schedule: 'Scheduled',
}

function matches(item: SearchItem, query: string) {
  if (query === '') return true
  const needle = query.toLocaleLowerCase()
  return item.title.toLocaleLowerCase().includes(needle)
    || (item.subtitle?.toLocaleLowerCase().includes(needle) ?? false)
}

export function SearchSurface({ state, port, onClose }: SearchSurfaceProps) {
  const open = useSyncExternalStore(state.subscribe, state.isOpen, state.isOpen)
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const field = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<SearchTab>('all')
  const [active, setActive] = useState(0)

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

  useEffect(() => {
    setActive(0)
  }, [query, tab])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setTab('all')
    setActive(0)
  }, [open])

  if (!open) return null

  const trimmed = query.trim()
  const source = trimmed === '' && tab === 'all' ? snapshot.recent : snapshot.items
  const filtered = source.filter(item => (tab === 'all' || item.kind === tab) && matches(item, trimmed))
  const sections = (tab === 'all'
    ? KINDS.map(kind => ({ kind, label: KIND_LABEL[kind], items: filtered.filter(item => item.kind === kind) }))
    : [{ kind: tab, label: KIND_LABEL[tab], items: filtered }]
  ).filter(section => section.items.length > 0)
  const flat = sections.flatMap(section => section.items)
  const currentIndex = flat.length === 0 ? -1 : Math.min(active, flat.length - 1)
  const current = currentIndex === -1 ? null : flat[currentIndex] ?? null

  const choose = (item: SearchItem) => {
    port.open(item)
    onClose()
  }

  const onTabKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const index = TABS.findIndex(option => option.id === tab)
    const step = event.key === 'ArrowRight' ? 1 : -1
    const next = TABS[(index + step + TABS.length) % TABS.length]
    if (next === undefined) return
    setTab(next.id)
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[TABS.indexOf(next)]?.focus()
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (flat.length === 0) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((currentIndex + step + flat.length) % flat.length)
      return
    }
    if (event.key === 'Enter' && current !== null) {
      event.preventDefault()
      choose(current)
    }
  }

  return (
    <div className="dsc-search-overlay" data-dsc-search>
      <div className="dsc-search-dialog" role="dialog" aria-modal="true" aria-label="Search titles and recent items">
        <div className="dsc-search-head">
          <input
            ref={field}
            className="dsc-search-field"
            placeholder="Search titles"
            aria-label="Search titles"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls="dsc-search-results"
            aria-activedescendant={current === null ? undefined : `dsc-search-option-${currentIndex}`}
            value={query}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="dsc-search-close" aria-label="Close" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="dsc-search-tabs" role="tablist" aria-label="Search type" onKeyDown={onTabKey}>
          {TABS.map(option => (
            <button
              key={option.id}
              type="button"
              className="dsc-search-tab"
              role="tab"
              aria-selected={tab === option.id}
              aria-controls="dsc-search-results"
              onClick={() => setTab(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="dsc-search-list" id="dsc-search-results" role="listbox" aria-label="Search results">
          {flat.length === 0 ? (
            <div className="dsc-search-empty" role="status">{trimmed === '' ? 'No recent items' : 'No results'}</div>
          ) : sections.map(section => (
            <div key={section.kind} className="dsc-search-section" role="group" aria-label={section.label}>
              <div className="dsc-search-section-title">{section.label}</div>
              {section.items.map(item => {
                const index = flat.indexOf(item)
                return (
                  <button
                    key={`${item.kind}:${item.id}`}
                    id={`dsc-search-option-${index}`}
                    type="button"
                    className="dsc-search-item"
                    role="option"
                    aria-selected={index === currentIndex}
                    onClick={() => choose(item)}
                  >
                    <span className="dsc-search-title">{item.title}</span>
                    {item.subtitle === undefined ? null : <span className="dsc-search-subtitle">{item.subtitle}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
