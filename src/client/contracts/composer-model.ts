import type { Disposer } from '../core/cleanup.ts'

export interface ModelReasoningEffort {
  readonly id: string
  readonly name: string
}

export interface ModelReasoning {
  readonly defaultEffort?: string
  readonly efforts: readonly ModelReasoningEffort[]
}

export interface ModelEntry {
  readonly id: string
  readonly name: string
  readonly description?: string
  readonly reasoning?: ModelReasoning
}

export interface ModelGroup {
  readonly id: string
  readonly name: string
  readonly models: readonly ModelEntry[]
}

export interface ModelSelection {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

export interface ModelCurrentEntry {
  readonly group: ModelGroup
  readonly model: ModelEntry
}

export type ModelCatalogPhase =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'selecting'
  | 'error'

export interface ModelSnapshot {
  readonly sessionId: string | null
  readonly phase: ModelCatalogPhase
  readonly groups: readonly ModelGroup[]
  readonly current: ModelSelection | null
  readonly currentEntry: ModelCurrentEntry | null
  readonly pending: ModelSelection | null
  readonly error: string | null
}

export type ModelSelectResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string }

/** Host model directory face; selection is written through the host service. */
export interface ComposerModelPort {
  getSnapshot(): ModelSnapshot
  subscribe(listener: () => void): Disposer
  select(selection: ModelSelection): Promise<ModelSelectResult>
  load?(): void
}

/** The structural directory an external controller may mount against. */
export interface HostModelDirectory {
  readonly store?: {
    getSnapshot(): unknown
    subscribe(listener: () => void): Disposer
  }
  load?(): Promise<unknown> | undefined
  select?(selection: ModelSelection): Promise<unknown> | unknown
}

/** The host model seat the theme replaces while its picker is mounted. */
export interface ComposerModelSurfacePort {
  mount(element: HTMLElement): Disposer
}

/** Whether the theme may draw in the host's model seat right now. */
export interface ModelSeatPort {
  available(): boolean
  subscribe(listener: () => void): Disposer
}

/** One third-party entry registered into `conversation.input.model.options`. */
export interface ModelMenuOptionEntry {
  readonly id: string
  readonly component: unknown
  readonly props: Readonly<Record<string, unknown>>
  readonly t?: (key: string, params?: Record<string, string | number>) => string
}

export interface ModelMenuOptionsSnapshot {
  readonly sessionId: string | null
  readonly entries: readonly ModelMenuOptionEntry[]
}

/** Third-party model-menu option rows excluding `agent-team`. */
export interface ComposerModelOptionsPort {
  getSnapshot(): ModelMenuOptionsSnapshot
  subscribe(listener: () => void): Disposer
}

export const MODEL_ACCOUNT_GROUP = 'deepseek-account'
export const MODEL_OFFICIAL_GROUP = 'deepseek-official'

export function modelEntryOf(
  groups: readonly ModelGroup[],
  current: ModelSelection | null,
): ModelCurrentEntry | null {
  if (current === null) return null
  const group = groups.find(candidate => candidate.id === current.provider)
  if (group === undefined) return null
  const model = group.models.find(candidate => candidate.id === current.model)
  return model === undefined ? null : { group, model }
}
