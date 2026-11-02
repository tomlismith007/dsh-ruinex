import type { Disposer } from '../core/cleanup.ts'

export type SearchKind = 'session' | 'project' | 'schedule'

export interface SearchItem {
  readonly id: string
  readonly kind: SearchKind
  readonly title: string
  readonly subtitle?: string
}

export interface SearchSnapshot {
  readonly recent: readonly SearchItem[]
  readonly items: readonly SearchItem[]
}

/** Host catalogs the search surface reads. It keeps no copy of session state. */
export interface SearchPort {
  getSnapshot(): SearchSnapshot
  subscribe(listener: () => void): Disposer
  open(item: SearchItem): void
}

/** The sidebar entry the theme appends beside the host's own rows. */
export interface SearchSurfacePort {
  mountEntry(open: () => void): Disposer
}
