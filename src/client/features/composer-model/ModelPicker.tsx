import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { ComposerModelPort } from '../../contracts/composer-model.ts'
import type { ComposerEffortPort } from '../../contracts/composer-effort.ts'
import type { ThemeLanguage } from '../../core/locale.ts'
import { EffortSlider } from '../composer-effort/EffortSlider.tsx'

export interface ModelPickerProps {
  readonly port: ComposerModelPort
  readonly language: ThemeLanguage
  readonly effort?: ComposerEffortPort
}

function shortModelName(name: string): string {
  const trimmed = name.trim()
  if (trimmed === '') return ''
  const providerSuffix = trimmed.search(/\s+[·•]\s+/u)
  if (providerSuffix > 0) return trimmed.slice(0, providerSuffix)
  const slash = trimmed.lastIndexOf('/')
  return slash >= 0 && slash < trimmed.length - 1 ? trimmed.slice(slash + 1) : trimmed
}

function compactModelName(name: string): string {
  const short = shortModelName(name)
  const parts = short.split(/\s+/u).filter(Boolean)
  return parts.length >= 3 && parts[0]!.length > 4
    ? parts.slice(1).join(' ')
    : short
}

export function ModelPicker({ port, language, effort }: ModelPickerProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const root = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const zh = language === 'zh'

  useEffect(() => {
    if (!open) return
    search.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      button.current?.focus()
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

  const focusRow = (position: 'first' | 'last') => {
    const rows = [...(root.current?.querySelectorAll<HTMLButtonElement>('.dsc-model-row') ?? [])]
    const target = position === 'first' ? rows[0] : rows[rows.length - 1]
    target?.focus()
  }

  const onSearchKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      chooseFirst()
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    focusRow(event.key === 'ArrowDown' ? 'first' : 'last')
  }

  const toggleProvider = (id: string) => {
    const next = new Set(collapsed)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setCollapsed(next)
  }

  return (
    <>
      <span ref={root} className="dsc-model-picker" data-dsc-model-picker>
        <button
          ref={button}
          type="button"
          className="dsc-model-trigger"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={snapshot.selected === null
            ? (zh ? '选择模型' : 'Select model')
            : `${zh ? '模型' : 'Model'}: ${snapshot.selected.name}`}
          title={snapshot.selected?.name ?? (zh ? '模型' : 'Model')}
          onClick={() => setOpen(value => !value)}
        >
          <span className="dsc-model-label">
            {snapshot.selected === null
              ? (zh ? '模型' : 'Model')
              : shortModelName(snapshot.selected.name)}
          </span>
          <span className="dsc-model-label-compact" aria-hidden="true">
            {snapshot.selected === null
              ? (zh ? '模型' : 'Model')
              : compactModelName(snapshot.selected.name)}
          </span>
        </button>
        {open ? (
          <div className="dsc-model-popover" role="dialog" aria-label={zh ? '选择模型' : 'Model picker'}>
            <input
              ref={search}
              className="dsc-model-search"
              placeholder={zh ? '搜索模型' : 'Search models'}
              aria-label={zh ? '搜索模型' : 'Search models'}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={onSearchKey}
            />
            {providers.length === 0 ? <div className="dsc-model-empty">{zh ? '暂无模型' : 'No models'}</div> : providers.map(provider => {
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
                      data-provider={provider.id}
                      aria-pressed={snapshot.selected?.id === model.id && snapshot.selected?.provider === provider.id}
                      title={model.name}
                      onClick={() => {
                        port.select(model)
                        setOpen(false)
                        button.current?.focus()
                      }}
                    >
                      <span className="dsc-model-name">{model.name}</span>
                      <span className="dsc-model-check" aria-hidden="true" />
                    </button>
                  )) : null}
                </div>
              )
            })}
          </div>
        ) : null}
      </span>
      {effort === undefined ? null : <EffortSlider port={effort} language={language} />}
    </>
  )
}
