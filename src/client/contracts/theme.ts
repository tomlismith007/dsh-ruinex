import type { Disposer } from '../core/cleanup.ts'

export type ThemeMode = 'light' | 'dark'

/** The host's resolved light/dark palette plus its preference write entry. */
export interface ThemePort {
  getMode(): ThemeMode
  setMode(mode: ThemeMode): void
  subscribe(listener: () => void): Disposer
}
