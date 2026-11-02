import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ComposerModelPort } from '../../contracts/composer-model.ts'

export interface ModelPickerProps {
  readonly port: ComposerModelPort
}

export function ModelPicker({ port }: ModelPickerProps) {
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
          {snapshot.providers.map(provider => (
            <div className="dsc-model-provider" key={provider.id}>
              <div className="dsc-model-provider-name">{provider.name}</div>
              {provider.models.map(model => (
                <button
                  key={`${provider.id}:${model.id}`}
                  type="button"
                  className="dsc-model-row"
                  aria-pressed={snapshot.selected?.id === model.id && snapshot.selected?.provider === provider.id}
                  onClick={() => {
                    port.select(model)
                    setOpen(false)
                    button.current?.focus()
                  }}
                >
                  {model.name}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </span>
  )
}
