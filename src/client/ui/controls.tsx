import type { MouseEvent, ReactNode } from 'react'

export interface RowProps {
  readonly id: string
  readonly label: string
  readonly children: ReactNode
  readonly className?: string
  readonly onActivate?: () => void
}

export function Row({ id, label, children, className, onActivate }: RowProps) {
  const activate = (event: MouseEvent<HTMLDivElement>) => {
    if (onActivate === undefined) return
    if ((event.target as Element).closest('button, a, input, select, textarea, [role="button"]') !== null) return
    onActivate()
  }

  return (
    <div
      className={['dsc-settings-row', onActivate === undefined ? '' : 'dsc-settings-row-action', className ?? '']
        .filter(Boolean)
        .join(' ')}
      onClick={onActivate === undefined ? undefined : activate}
    >
      <div className="dsc-settings-copy">
        <div className="dsc-settings-label" id={`${id}-label`}>{label}</div>
      </div>
      <div className="dsc-settings-control">{children}</div>
    </div>
  )
}

export interface ToggleProps {
  readonly id: string
  readonly label: string
  readonly checked: boolean
  readonly disabled?: boolean
  readonly onChange: (checked: boolean) => void
}

export function Toggle({ id, label, checked, disabled = false, onChange }: ToggleProps) {
  return (
    <button
      id={id}
      type="button"
      className="dsc-toggle"
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="dsc-toggle-knob" aria-hidden="true" />
    </button>
  )
}
