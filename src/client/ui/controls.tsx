import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'

export interface RowProps {
  readonly id: string
  readonly label: string
  readonly description?: string
  readonly children: ReactNode
}

export function Row({ id, label, description, children }: RowProps) {
  return (
    <div className="dsc-settings-row">
      <div className="dsc-settings-copy">
        <div className="dsc-settings-label" id={`${id}-label`}>{label}</div>
        {description === undefined ? null : <div className="dsc-settings-description">{description}</div>}
      </div>
      <div className="dsc-settings-control">{children}</div>
    </div>
  )
}

export interface SwitchProps {
  readonly id: string
  readonly label: string
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
}

export function Switch({ id, label, checked, onChange }: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      className="dsc-switch"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <span className="dsc-switch-thumb" aria-hidden="true" />
    </button>
  )
}

export interface SegmentOption<V extends string> {
  readonly value: V
  readonly label: string
}

export interface SegmentedControlProps<V extends string> {
  readonly id: string
  readonly label: string
  readonly value: V
  readonly options: readonly SegmentOption<V>[]
  readonly onChange: (value: V) => void
}

export function SegmentedControl<V extends string>({
  id, label, value, options, onChange,
}: SegmentedControlProps<V>) {
  const move = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const current = options.findIndex(option => option.value === value)
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown'
      ? 1
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const next = options[(current + step + options.length) % options.length]
    if (next === undefined) return
    onChange(next.value)
    event.currentTarget.querySelectorAll<HTMLButtonElement>('button')[options.indexOf(next)]?.focus()
  }

  return (
    <div
      id={id}
      className="dsc-segmented"
      role="radiogroup"
      aria-label={label}
      onKeyDown={move}
    >
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
