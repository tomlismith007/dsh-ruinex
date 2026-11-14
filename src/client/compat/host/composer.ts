import type { RuntimeHostContext } from './context.ts'
import { service } from './context.ts'
import type {
  ComposerModelPort,
  ComposerModelSurfacePort,
  ModelEntry,
  ModelSnapshot,
} from '../../contracts/composer-model.ts'
import type {
  ComposerEffortPort,
  ComposerEffortSurfacePort,
  EffortOption,
  EffortSnapshot,
} from '../../contracts/composer-effort.ts'
import type {
  ComposerPermissionPort,
  ComposerPermissionSurfacePort,
  PermissionOption,
  PermissionSnapshot,
} from '../../contracts/composer-permissions.ts'
import type {
  ComposerContextPort,
  ComposerContextSurfacePort,
  ContextRingSnapshot,
} from '../../contracts/composer-context.ts'
import { persistMount } from '../../core/persistent.ts'

export function activeSessionId(context: RuntimeHostContext, document: Document): string | null {
  const fromDom = document.querySelector<HTMLElement>('[data-conversation-session]')
    ?.getAttribute('data-conversation-session')
  if (fromDom !== null && fromDom !== undefined && fromDom !== '') return fromDom
  return service(context, 'uiSession')?.currentSessionId ?? null
}

function nativeModelLabel(document: Document): string | null {
  const label = document.querySelector<HTMLElement>('[data-slot="conversation.input.model.label"]')
    ?.textContent?.trim()
  if (label !== undefined && label !== '') return label
  const slot = document.querySelector<HTMLElement>('[data-slot="conversation.input.model"]')
  if (slot === null) return null
  const native = [...slot.children].find(child => !child.hasAttribute('data-dsc-model-host'))
  const text = native?.textContent?.trim()
  return text === undefined || text === '' ? null : text
}

type ModelDirectory = ReturnType<NonNullable<RuntimeHostContext['modelDirectories']>['directoryFor']>

interface DirectoryPort {
  directoryFor(): { sessionId: string; directory: ModelDirectory } | null
  subscribe(listener: () => void): () => void
  load(): void
}

interface DeferredDirectoryPort {
  current(): DirectoryPort | null
  isReady(): boolean
  load(): void
  subscribe(listener: () => void): () => void
  subscribeReady(listener: () => void): () => void
}

/**
 * The model and Effort ports read the same per-session directory. Resolving it,
 * following the active session and loading its catalog lives here once.
 */
export function createDirectoryPort(context: RuntimeHostContext, document: Document): DirectoryPort | null {
  const directories = service(context, 'modelDirectories')
  if (directories === undefined) return null
  const sessions = service(context, 'sessions')?.list
  const directoryFor = (): { sessionId: string; directory: ModelDirectory } | null => {
    const sessionId = activeSessionId(context, document)
    if (sessionId === null) return null
    try {
      return { sessionId, directory: directories.directoryFor(sessionId) }
    } catch {
      return null
    }
  }
  return {
    directoryFor,
    subscribe(listener) {
      let offDirectory: (() => void) | undefined
      let store: { getSnapshot(): unknown; subscribe(listener: () => void): () => void } | null = null
      const bind = () => {
        const next = directoryFor()?.directory.store ?? null
        if (next === store) return
        offDirectory?.()
        store = next
        offDirectory = next?.subscribe(listener)
      }
      bind()
      const offSessions = sessions?.subscribe(() => {
        bind()
        listener()
      })
      return () => {
        offSessions?.()
        offDirectory?.()
      }
    },
    load() {
      const directory = directoryFor()?.directory
      if (directory?.load !== undefined) void directory.load()
    },
  }
}

/**
 * The host now registers `modelDirectories` from a dedicated client plugin.
 * That service can arrive after this theme's first activation, so wait for it
 * through Cordis instead of treating one early miss as a permanent fallback.
 */
function createDeferredDirectoryPort(
  context: RuntimeHostContext,
  document: Document,
): DeferredDirectoryPort {
  const listeners = new Set<() => void>()
  const readyListeners = new Set<() => void>()
  let current: DirectoryPort | null = null
  let offDirectory: (() => void) | undefined
  let loadRequested = false
  let ready = false

  const notify = () => {
    for (const listener of [...listeners]) listener()
  }
  const notifyReady = () => {
    const next = current !== null
    if (next === ready) return
    ready = next
    for (const listener of [...readyListeners]) listener()
  }
  const attach = (next: DirectoryPort) => {
    offDirectory?.()
    current = next
    offDirectory = next.subscribe(notify)
    if (loadRequested) next.load()
    notify()
    notifyReady()
  }
  const detach = (target: DirectoryPort) => {
    if (current !== target) return
    offDirectory?.()
    offDirectory = undefined
    current = null
    notify()
    notifyReady()
  }
  const tryImmediate = () => {
    const next = createDirectoryPort(context, document)
    if (next !== null) attach(next)
  }

  if (typeof context.inject === 'function') {
    try {
      context.inject(['modelDirectories'], scope => {
        const next = createDirectoryPort(scope, document)
        if (next === null) return
        attach(next)
        return () => detach(next)
      })
    } catch {
      tryImmediate()
    }
  } else {
    tryImmediate()
  }

  return {
    current: () => current,
    isReady: () => current !== null,
    load() {
      loadRequested = true
      current?.load()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    subscribeReady(listener) {
      readyListeners.add(listener)
      return () => readyListeners.delete(listener)
    },
  }
}

function modelPortFromDirectory(port: DirectoryPort, document: Document): ComposerModelPort {
  const { directoryFor } = port
  const empty: ModelSnapshot = { providers: [], selected: null }
  const selectedBySession = new Map<string, ModelEntry>()
  let cache: { sessionId: string; source: unknown; value: ModelSnapshot } | null = null
  const read = (): ModelSnapshot => {
    const active = directoryFor()
    if (active === null) return empty
    const { sessionId, directory } = active
    const source = directory.store.getSnapshot()
    if (cache !== null && cache.sessionId === sessionId && cache.source === source) return cache.value
    const providers = (source.groups ?? []).map(group => ({
      id: group.id,
      name: group.name ?? group.id,
      models: group.models.map(model => ({ id: model.id, provider: group.id, name: model.name ?? model.id })),
    }))
    const current = source.current
    const listed: ModelEntry | null = current === null || current === undefined
      ? null
      : providers.flatMap(provider => provider.models)
        .find(model => model.provider === current.provider && model.id === current.model) ?? null
    const fallbackLabel = current === null || current === undefined
      ? nativeModelLabel(document)
      : null
    const selected: ModelEntry | null = listed
      ?? (current === null || current === undefined
        ? selectedBySession.get(sessionId)
          ?? (fallbackLabel === null ? null : { id: fallbackLabel, provider: '', name: fallbackLabel })
        : {
            id: current.model,
            provider: current.provider,
            name: current.model,
          })
    if (selected !== null) selectedBySession.set(sessionId, selected)
    const value: ModelSnapshot = { providers, selected }
    cache = { sessionId, source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe: port.subscribe,
    select(model) {
      void directoryFor()?.directory.select({ provider: model.provider, model: model.id })
    },
    load: port.load,
  }
}

function effortPortFromDirectory(port: DirectoryPort): ComposerEffortPort {
  const { directoryFor } = port
  const empty: EffortSnapshot = { options: [], selected: undefined }
  let cache: { source: unknown; value: EffortSnapshot } | null = null
  const read = (): EffortSnapshot => {
    const active = directoryFor()
    if (active === null) return empty
    const directory = active.directory
    const source = directory.store.getSnapshot()
    if (cache !== null && cache.source === source) return cache.value
    const current = source.current
    const model = current === null || current === undefined
      ? undefined
      : (source.groups ?? []).find(group => group.id === current.provider)
        ?.models.find(entry => entry.id === current.model)
    const options: EffortOption[] = (model?.reasoning?.efforts ?? []).map(effort => ({
      id: effort.id,
      name: effort.name,
    }))
    const selected = current === null || current === undefined
      ? undefined
      : current.reasoningEffort ?? model?.reasoning?.defaultEffort
    const value: EffortSnapshot = { options, selected }
    cache = { source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe: port.subscribe,
    select(effort) {
      const directory = directoryFor()?.directory
      if (directory === undefined) return
      const state = directory.store.getSnapshot()
      const current = state.current
      if (current === null || current === undefined) return
      void directory.select({
        provider: current.provider,
        model: current.model,
        ...(effort === undefined ? {} : { reasoningEffort: effort }),
      })
    },
    load: port.load,
  }
}

function deferredSurface(
  directory: DeferredDirectoryPort,
  mount: (element: HTMLElement) => () => void,
): { mount(element: HTMLElement): () => void } {
  return {
    mount(element) {
      let dispose: (() => void) | null = null
      const sync = () => {
        if (directory.isReady() && dispose === null) {
          dispose = mount(element)
        } else if (!directory.isReady() && dispose !== null) {
          dispose()
          dispose = null
        }
      }
      sync()
      const off = directory.subscribeReady(sync)
      return () => {
        off()
        dispose?.()
        dispose = null
      }
    },
  }
}

/**
 * Build the model and effort faces against one late-bound directory. The
 * surfaces stay dormant while the service is absent, leaving the host's own
 * controls visible; they take over only after `modelDirectories` arrives.
 */
export function createDeferredComposerPorts(
  context: RuntimeHostContext,
  document: Document,
): {
  readonly model: ComposerModelPort
  readonly modelSurface: ComposerModelSurfacePort
  readonly effort: ComposerEffortPort
  readonly effortSurface: ComposerEffortSurfacePort
} {
  const directory = createDeferredDirectoryPort(context, document)
  const emptyModel: ModelSnapshot = { providers: [], selected: null }
  const emptyEffort: EffortSnapshot = { options: [], selected: undefined }
  const modelListeners = new Set<() => void>()
  const effortListeners = new Set<() => void>()
  let bound: DirectoryPort | null = null
  let model: ComposerModelPort | null = null
  let effort: ComposerEffortPort | null = null
  let offModel: (() => void) | undefined
  let offEffort: (() => void) | undefined
  const notifyModel = () => {
    for (const listener of [...modelListeners]) listener()
  }
  const notifyEffort = () => {
    for (const listener of [...effortListeners]) listener()
  }
  const sync = () => {
    const next = directory.current()
    if (next === bound) return
    bound = next
    offModel?.()
    offEffort?.()
    model = next === null ? null : modelPortFromDirectory(next, document)
    effort = next === null ? null : effortPortFromDirectory(next)
    offModel = model?.subscribe(notifyModel)
    offEffort = effort?.subscribe(notifyEffort)
    notifyModel()
    notifyEffort()
  }
  directory.subscribe(sync)
  sync()

  return {
    model: {
      getSnapshot: () => model?.getSnapshot() ?? emptyModel,
      subscribe(listener) {
        modelListeners.add(listener)
        return () => modelListeners.delete(listener)
      },
      select(entry) {
        model?.select(entry)
      },
      load() {
        directory.load()
      },
    },
    modelSurface: deferredSurface(
      directory,
      element => createComposerModelSurface(document).mount(element),
    ),
    effort: {
      getSnapshot: () => effort?.getSnapshot() ?? emptyEffort,
      subscribe(listener) {
        effortListeners.add(listener)
        return () => effortListeners.delete(listener)
      },
      select(effortId) {
        effort?.select(effortId)
      },
      load() {
        directory.load()
      },
    },
    effortSurface: deferredSurface(
      directory,
      element => createComposerEffortSurface(document).mount(element),
    ),
  }
}

export function createComposerModelPort(context: RuntimeHostContext, document: Document): ComposerModelPort | null {
  const port = createDirectoryPort(context, document)
  return port === null ? null : modelPortFromDirectory(port, document)
}

export function createComposerModelSurface(document: Document): ComposerModelSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.input.model"]'), element, { hideNative: true })
    },
  }
}


export function createComposerEffortPort(context: RuntimeHostContext, document: Document): ComposerEffortPort | null {
  const port = createDirectoryPort(context, document)
  return port === null ? null : effortPortFromDirectory(port)
}

export function createComposerEffortSurface(document: Document): ComposerEffortSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.input.effort"]'), element, { hideNative: true })
    },
  }
}


export function createComposerPermissionPort(context: RuntimeHostContext): ComposerPermissionPort | null {
  const presets = service(context, 'permissionPresets')
  if (presets === undefined || presets.select === undefined) return null
  let cache: { source: unknown; value: PermissionSnapshot } | null = null
  const read = (): PermissionSnapshot => {
    const source = presets.getSnapshot()
    if (cache !== null && cache.source === source) return cache.value
    const options: PermissionOption[] = (source.options ?? []).map(option => ({
      id: option.id,
      label: option.label ?? option.id,
      risk: option.risk ?? 'medium',
      ...(option.description === undefined ? {} : { description: option.description }),
    }))
    const selected = options.find(option => option.id === source.selected) ?? null
    const value: PermissionSnapshot = { options, selected }
    cache = { source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe: listener => presets.subscribe(listener),
    select(option) {
      void presets.select?.(option.id)
    },
  }
}

export function createComposerPermissionSurface(document: Document): ComposerPermissionSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.input.permission"]'), element, { hideNative: true })
    },
  }
}


export function createComposerContextPort(context: RuntimeHostContext, document: Document): ComposerContextPort | null {
  const sessions = service(context, 'sessions')?.list
  if (sessions === undefined) return null
  const uiSession = service(context, 'uiSession') as
    | { currentSessionId?: string | null; subscribe?: (listener: () => void) => () => void }
    | undefined
  let cache: { sessionId: string; source: unknown; value: ContextRingSnapshot | null } | null = null
  const read = (): ContextRingSnapshot | null => {
    const source = sessions.getSnapshot()
    /* The DOM attribute wins, then uiSession, then the list's own current id.
       The list snapshot is also the subscription, so a switch that changes
       either id invalidates the cache. */
    const sessionId = activeSessionId(context, document) ?? source.current ?? null
    if (sessionId === null) return null
    if (cache !== null && cache.sessionId === sessionId && cache.source === source) return cache.value
    const pressure = source.projectionsBySession?.[sessionId]?.values?.contextPressure
    const window = pressure?.contextWindow
    const value = window === undefined || window <= 0
      ? null
      : { used: Math.max(0, pressure?.pressureTokens ?? 0), window }
    cache = { sessionId, source, value }
    return value
  }
  return {
    getSnapshot: read,
    subscribe(listener) {
      const offSessions = sessions.subscribe(listener)
      const offSession = uiSession?.subscribe?.(listener)
      return () => {
        offSession?.()
        offSessions()
      }
    },
  }
}

export function createComposerContextSurface(document: Document): ComposerContextSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.input.context"]'), element, { hideNative: true })
    },
  }
}
