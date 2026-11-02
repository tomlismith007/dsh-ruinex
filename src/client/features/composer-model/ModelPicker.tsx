import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { ComposerModelPort } from '../../contracts/composer-model.ts'

export interface ModelPickerProps {
  readonly port: ComposerModelPort
}

export function ModelPicker({ port }: ModelPickerProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const button = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    search.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open])

  const needle = query.trim().toLocaleLowerCase()
  const providers = snapshot.providers.map(provider => ({
    ...provider,
    models: provider.models.filter(model => needle === ''
      || model.name.toLocaleLowerCase().includes(needle)
      || provider.name.toLocaleLowerCase().includes(needle)),
  })).filter(provider => provider.models.length > 0)
  const visible = providers.flatMap(provider => (
    needle !== '' || !collapsed.has(provider.id) ? provider.models : []
  ))

  const chooseFirst = () => {
    const first = visible[0]
    if (first === undefined) return
    port.select(first)
    setOpen(false)
    button.current?.focus()
  }

  const onSearchKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    chooseFirst()
  }

  const toggleProvider = (id: string) => {
    const next = new Set(collapsed)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setCollapsed(next)
  }

  return (
    <span className="dsc-model-picker" data-dsc-model-picker>
      <button
        ref={button}
        type="button"
        className="dsc-model-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        {snapshot.selected?.name ?? 'Model'}
      </button>
      {open ? (
        <div className="dsc-model-popover" role="dialog" aria-label="Model picker">
          <input
            ref={search}
            className="dsc-model-search"
            placeholder="Search models"
            aria-label="Search models"
            value={query}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={onSearchKey}
          />
          {providers.length === 0 ? <div className="dsc-model-empty">No models</div> : providers.map(provider => {
            const expanded = needle !== '' || !collapsed.has(provider.id)
            return (
              <div className="dsc-model-provider" key={provider.id}>
                <button
                  type="button"
                  className="dsc-model-provider-name"
                  aria-expanded={expanded}
                  onClick={() => toggleProvider(provider.id)}
                >
                  {provider.name}
                </button>
                {expanded ? provider.models.map(model => (
                  <button
                    key={`${provider.id}:${model.id}`}
                    type="button"
                    className="dsc-model-row"
                    data-icon={model.icon ?? model.name.charAt(0).toUpperCase()}
                    aria-pressed={snapshot.selected?.id === model.id && snapshot.selected?.provider === provider.id}
                    onClick={() => {
                      port.select(model)
                      setOpen(false)
                      button.current?.focus()
                    }}
                  >
                    {model.name}
                  </button>
                )) : null}
              </div>
            )
          })}
        </div>
      ) : null}
    </span>
  )
}
