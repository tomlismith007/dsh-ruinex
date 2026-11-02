import { useSyncExternalStore } from 'react'
import type { ComposerContextPort } from '../../contracts/composer-context.ts'

export interface ContextRingProps {
  readonly port: ComposerContextPort
}

export function ContextRing({ port }: ContextRingProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  if (snapshot === null || snapshot.window <= 0) return null
  const ratio = Math.max(0, Math.min(1, snapshot.used / snapshot.window))
  const percent = Math.round(ratio * 100)
  const circumference = 2 * Math.PI * 8
  return (
    <span
      className="dsc-context-ring"
      data-dsc-context-ring
      role="img"
      aria-label={`Context ${percent}%`}
      title={`Context ${percent}%`}
    >
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <circle className="dsc-context-track" cx="10" cy="10" r="8" fill="none" strokeWidth="2" />
        <circle
          className="dsc-context-value"
          cx="10"
          cy="10"
          r="8"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          transform="rotate(-90 10 10)"
        />
      </svg>
    </span>
  )
}
