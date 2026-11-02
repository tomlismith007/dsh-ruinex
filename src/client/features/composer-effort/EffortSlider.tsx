import { useSyncExternalStore } from 'react'
import type { ComposerEffortPort } from '../../contracts/composer-effort.ts'

export interface EffortSliderProps {
  readonly port: ComposerEffortPort
}

export function EffortSlider({ port }: EffortSliderProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  if (snapshot.options.length === 0) return null

  const index = Math.max(0, snapshot.options.findIndex(option => option.id === snapshot.selected))
  const current = snapshot.options[index]
  const max = snapshot.options.length - 1

  return (
    <span className="dsc-effort" data-dsc-effort data-level={index === max ? 'max' : 'normal'}>
      <input
        type="range"
        className="dsc-effort-slider"
        min={0}
        max={max}
        step={1}
        value={index}
        aria-label="Reasoning effort"
        aria-valuetext={current?.name ?? ''}
        onChange={event => {
          const next = snapshot.options[Number(event.currentTarget.value)]
          if (next !== undefined) port.select(next.id)
        }}
      />
      <span className="dsc-effort-caption" aria-hidden="true">{current?.name ?? ''}</span>
    </span>
  )
}
