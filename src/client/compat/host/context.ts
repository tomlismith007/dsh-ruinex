/**
 * Shared structural types and probing helpers for the host-service adapter.
 *
 * Everything here is a read-only view of the host's public services; no theme
 * state lives in this module.
 */

export const SETTINGS_ENTRY = 'ui-skin-deepclaude'

export interface ConfigFormPort {
  getSnapshot(): { readonly value?: unknown }
  subscribe(listener: () => void): () => void
  set(field: string, value: unknown): unknown
}

export interface SessionRow {
  readonly displayTitle?: string
  readonly title?: string
  readonly updatedAt?: number
  readonly running?: boolean
  readonly blank?: boolean
  readonly origin?: string
}

export interface SessionList {
  readonly ids: readonly string[]
  readonly byId: Readonly<Record<string, SessionRow>>
  /** The host's active session id; changes when the reader switches sessions. */
  readonly current?: string | null
  readonly projectionsBySession?: Readonly<Record<string, {
    readonly values?: {
      readonly contextPressure?: {
        readonly contextWindow?: number
        readonly pressureTokens?: number
      }
    }
  }>>
}

export interface WorkspaceItem {
  readonly workspaceId: string
  readonly title: string
  readonly path: string
  readonly sessionIds: readonly string[]
}

export interface WorkspaceList {
  readonly items: readonly WorkspaceItem[]
  readonly pinnedSessionIds?: readonly string[]
}

export interface SessionStatus {
  readonly running?: boolean
  readonly pendingInteraction?: { readonly kind: string }
}

export interface ListStore<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

/** The live event feed a session binding exposes; only `subscribe` is used. */
export interface SessionBindingLike {
  readonly eventSource?: ListStore<unknown>
  readonly session?: {
    getSnapshot?(): { readonly subagent?: unknown; readonly blank?: boolean }
    readonly projections?: {
      faceOf?(key: string): ListStore<unknown>
    }
  }
}

/** The chat target a conversation binding exposes; read-only structural view. */
export interface ChatTargetLike {
  getSnapshot(): unknown
  subscribe(listener: () => void): () => void
}

/** One entry of the host's open-tab list; every field is read defensively. */
export interface RawSidebarTab {
  readonly sessionId?: string
  readonly tabId?: string
  readonly kind?: string
  readonly contentId?: string
}

/** The account snapshot the host publishes to the settings launcher. */
export interface HostAccountSnapshot {
  readonly view?: {
    readonly status?: string
  }
  readonly details?: {
    readonly profile?: {
      readonly status?: string
      readonly value?: {
        readonly name?: string
        readonly contact?: string
        readonly avatarUrl?: string
      }
    }
  }
}

export interface HostAccountUi {
  getSnapshot(): HostAccountSnapshot
}

/** The host's right-sidebar controller; only `openTab` is guaranteed. */
export interface RawSidebarRight {
  openTab?(kind: string, options?: unknown): void
  readonly openTabs?: ListStore<readonly RawSidebarTab[]>
  focus?(tabId: string): void
  close?(tabId: string): void
  toggleExpanded?(): void
  isExpanded?(): boolean
  float?(tabId: string, rect?: unknown): void
  dock?(paneId: string): void
}

/** The two `remote.session` calls `dsh-client-ui-open-in-app` drives. */
export interface RemoteWorkspacePaths {
  openWorkspacePath(request: {
    readonly path: string
    readonly action?: 'reveal'
  }): Promise<{ readonly ok?: boolean } | undefined>
  canOpenWorkspacePath?(): Promise<{ readonly ok?: boolean; readonly value?: boolean } | undefined>
}

/** The subset of the DSH/Cordis context the theme's host adapter reads. */
export interface RuntimeHostContext {
  readonly configForms?: { get(id: string): ConfigFormPort | undefined }
  readonly sessions?: {
    readonly list?: ListStore<SessionList>
    binding?(id: string): SessionBindingLike | null
  }
  readonly uiConversation?: {
    binding(id: string): {
      target(name: string): ChatTargetLike | null
    } | null
  }
  readonly workspaces?: { readonly list?: ListStore<WorkspaceList> }
  readonly uiWorkspace?: {
    openSession?(id: string): void
    openWorkspace?(id: string): void
  }
  readonly layout?: {
    beginNavigation?(): void
    selectPanel?(id: string): void
  }
  readonly get?: (name: string) => unknown
  /** Wait for services that a host plugin registers after this client loads. */
  readonly inject?: (
    dependencies: readonly string[],
    run: (context: RuntimeHostContext) => (() => void) | void,
  ) => unknown
  readonly remote?: {
    readonly session?: RemoteWorkspacePaths
    readonly agentTeams?: {
      setEnabled?(
        sessionId: string,
        enabled: boolean,
      ): Promise<
        | { readonly ok: true; readonly value?: unknown }
        | { readonly ok: false; readonly error: { readonly code: string; readonly message: string } }
      >
    }
  }
  readonly sidebarRight?: RawSidebarRight
  readonly sidebarRightTabs?: { get?(kind: string): unknown }
  readonly accountUi?: HostAccountUi
  readonly theme?: {
    getTheme(): {
      readonly active?: { readonly colorScheme?: string }
    }
    setTheme(id: string): void
  }
  readonly on?: (event: string, listener: (...args: unknown[]) => void) => unknown
  readonly uiSession?: {
    readonly sessionStatus?: ListStore<ReadonlyMap<string, SessionStatus>>
    readonly currentSessionId?: string | null
    subscribe?(listener: () => void): () => void
  }
  readonly permissionPresets?: {
    getSnapshot(): {
      readonly options?: readonly {
        readonly id: string
        readonly label?: string
        readonly description?: string
        readonly risk?: 'low' | 'medium' | 'high'
      }[]
      readonly selected?: string
    }
    subscribe(listener: () => void): () => void
    select?(id: string): unknown
  }
  readonly modelDirectories?: {
    directoryFor(sessionId: string): {
      readonly store: ListStore<{
        readonly groups?: readonly {
          readonly id: string
          readonly name?: string
          readonly models: readonly {
            readonly id: string
            readonly name?: string
            readonly description?: string
            readonly reasoning?: {
              readonly efforts?: readonly { readonly id: string; readonly name: string }[]
              readonly defaultEffort?: string
            }
          }[]
        }[]
        readonly current?: {
          readonly provider: string
          readonly model: string
          readonly reasoningEffort?: string
        } | null
        readonly pending?: {
          readonly provider: string
          readonly model: string
          readonly reasoningEffort?: string
        } | null
        readonly error?: string | null
        readonly status?: 'idle' | 'loading' | 'ready' | 'selecting' | 'error'
      }>
      select(selection: {
        readonly provider: string
        readonly model: string
        readonly reasoningEffort?: string
      }): Promise<unknown> | unknown
      load?(): Promise<unknown>
    }
  }
  readonly locale?: {
    bind?(namespace: string): (key: string, params?: Record<string, string | number>) => string
    subscribe?(listener: () => void): () => void
  }
  readonly slots?: {
    entriesOfSlot(key: string): readonly {
      readonly options: {
        readonly id?: string
        readonly order?: number
        readonly label?: string | (() => string)
        readonly priority?: number
      }
      readonly component?: unknown
      readonly locale?: string
      inject?(sessionId?: string): Record<string, unknown>
    }[]
    entries?(key: string): readonly {
      readonly options: {
        readonly id?: string
        readonly order?: number
      }
      /** Owners may attach a shared store; the settings shell publishes its dialog. */
      readonly store?: SettingsShellStoreDecl
    }[]
    subscribe(key: string, listener: () => void): () => void
    inject?(name: string, register: () => unknown): unknown
    register?(options: Record<string, unknown>, component: unknown): unknown
  }
}

/** Structural view of the settings shell store `ui-settings-general` owns. */
export interface SettingsShellInstance {
  readonly actions?: { open?: () => void }
}
export interface SettingsShellHandle {
  create?(scopeKey?: string): SettingsShellInstance
}
export type SettingsShellStoreDecl = SettingsShellHandle | (() => SettingsShellHandle)

/** Read a Cordis service without requiring it in the client fiber's inject list. */
type ServiceName = Exclude<keyof RuntimeHostContext, 'get' | 'inject'>
export function service<K extends ServiceName>(context: RuntimeHostContext, name: K): RuntimeHostContext[K] | undefined {
  try {
    const get = context.get
    if (typeof get === 'function') {
      const value = get(name)
      if (value !== undefined) return value as RuntimeHostContext[K]
    }
    return context[name]
  } catch {
    return undefined
  }
}

export function asDisposer(registration: unknown): () => void {
  if (typeof registration === 'function') return registration as () => void
  if (registration !== null && typeof registration === 'object' && typeof (registration as { dispose?: unknown }).dispose === 'function') {
    return () => { (registration as { dispose: () => void }).dispose() }
  }
  return () => {}
}

/**
 * One lazy child-list observer per surface: the first subscriber starts it and
 * the last one disconnects it. Every surface shares this so the lifecycle
 * cannot drift between them.
 */
export function createLazySurfaceObserver(
  root: HTMLElement | null,
  document: Document,
): { subscribe(listener: () => void): () => void } {
  const view = document.defaultView as (Window & typeof globalThis) | null
  const listeners = new Set<() => void>()
  let observer: MutationObserver | null = null
  return {
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && root !== null && view !== null) {
        const next = new view.MutationObserver(() => {
          for (const item of listeners) item()
        })
        next.observe(root, { childList: true, subtree: true })
        observer = next
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          observer?.disconnect()
          observer = null
        }
      }
    },
  }
}
