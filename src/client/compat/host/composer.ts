import type { RuntimeHostContext } from './context.ts'
import { service } from './context.ts'
import type {
  ComposerModelOptionsPort,
  ComposerModelPort,
  ComposerModelSurfacePort,
  ModelGroup,
  HostModelDirectory,
  ModelMenuOptionEntry,
  ModelMenuOptionsSnapshot,
  ModelSelectResult,
  ModelSelection,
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

const MODEL_SLOT_SELECTOR = '[data-slot="conversation.input.model"]'
const COMPOSER_CARD_SELECTOR = '[data-composer-card]'
const SIDEBAR_CHAT_SELECTOR = '[data-sidebar-chat]'

export function activeSessionId(context: RuntimeHostContext, document: Document): string | null {
  const fromDom = document.querySelector<HTMLElement>('[data-conversation-session]')
    ?.getAttribute('data-conversation-session')
  if (fromDom !== null && fromDom !== undefined && fromDom !== '') return fromDom
  return service(context, 'uiSession')?.currentSessionId ?? null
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
      const uiSession = service(context, 'uiSession')
      const offUiSession = uiSession?.subscribe?.(() => {
        bind()
        listener()
      })
      const offSessions = sessions?.subscribe(() => {
        bind()
        listener()
      })
      return () => {
        offUiSession?.()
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

const EMPTY_MODEL: ModelSnapshot = {
  sessionId: null,
  phase: 'idle',
  groups: [],
  current: null,
  currentEntry: null,
  pending: null,
  error: null,
}

const EMPTY_EFFORT: EffortSnapshot = { options: [], selected: undefined }

interface RawModelSource {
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
  readonly current?: unknown
  readonly pending?: unknown
  readonly error?: unknown
  readonly status?: unknown
}

function modelsOf(source: RawModelSource): ModelGroup[] {
  return (source.groups ?? []).map(group => ({
    id: group.id,
    name: group.name ?? group.id,
    models: group.models.map(model => ({
      id: model.id,
      name: model.name ?? model.id,
      ...(model.description === undefined ? {} : { description: model.description }),
      ...(model.reasoning === undefined ? {} : {
        reasoning: {
          ...(model.reasoning.defaultEffort === undefined ? {} : { defaultEffort: model.reasoning.defaultEffort }),
          efforts: (model.reasoning.efforts ?? []).map(effort => ({ id: effort.id, name: effort.name })),
        },
      }),
    })),
  }))
}

function selectionOf(value: unknown): ModelSelection | null {
  if (value === null || typeof value !== 'object') return null
  const candidate = value as { provider?: unknown; model?: unknown; reasoningEffort?: unknown }
  if (typeof candidate.provider !== 'string' || typeof candidate.model !== 'string') return null
  return {
    provider: candidate.provider,
    model: candidate.model,
    ...(typeof candidate.reasoningEffort === 'string' ? { reasoningEffort: candidate.reasoningEffort } : {}),
  }
}

function currentEntryOf(groups: readonly ModelGroup[], current: ModelSelection | null) {
  if (current === null) return null
  const group = groups.find(candidate => candidate.id === current.provider)
  if (group === undefined) return null
  const model = group.models.find(candidate => candidate.id === current.model)
  return model === undefined ? null : { group, model }
}

function phaseOf(status: unknown): ModelSnapshot['phase'] {
  return status === 'idle' || status === 'loading' || status === 'ready' || status === 'selecting' || status === 'error'
    ? status
    : 'ready'
}

function selectResultOf(value: unknown): ModelSelectResult {
  if (value !== null && typeof value === 'object' && 'ok' in value) {
    const result = value as {
      ok?: unknown
      error?: { message?: unknown }
      value?: unknown
    }
    if (result.ok === false) {
      return {
        ok: false,
        message: typeof result.error?.message === 'string' ? result.error.message : 'Model selection failed',
      }
    }
  }
  return { ok: true }
}

function createModelProjection(activeDirectory: () => DirectoryPort | null) {
  let sessionId: string | null = null
  let source: unknown = null
  let lastGood: ModelSnapshot | null = null
  let model: ModelSnapshot = EMPTY_MODEL
  let effort: EffortSnapshot = EMPTY_EFFORT

  const read = () => {
    const active = activeDirectory()
    if (active === null) {
      sessionId = null
      source = null
      lastGood = null
      model = EMPTY_MODEL
      effort = EMPTY_EFFORT
      return
    }
    const resolved = active.directoryFor()
    if (resolved === null) {
      lastGood = null
      model = EMPTY_MODEL
      effort = EMPTY_EFFORT
      return
    }
    const store = (resolved.directory as { store?: { getSnapshot(): unknown } }).store
    if (store === undefined) {
      lastGood = null
      model = EMPTY_MODEL
      effort = EMPTY_EFFORT
      return
    }
    const nextSource = store.getSnapshot() as RawModelSource
    if (resolved.sessionId !== sessionId) {
      sessionId = resolved.sessionId
      lastGood = null
      source = null
    }
    if (nextSource === source) return
    source = nextSource
    const groups = modelsOf(nextSource)
    const current = selectionOf(nextSource.current)
    const currentEntry = currentEntryOf(groups, current)
    const raw: ModelSnapshot = {
      sessionId: resolved.sessionId,
      phase: phaseOf(nextSource.status),
      groups,
      current,
      currentEntry,
      pending: selectionOf(nextSource.pending),
      error: typeof nextSource.error === 'string' && nextSource.error !== '' ? nextSource.error : null,
    }
    if (currentEntry !== null) lastGood = { ...raw, phase: 'ready' }
    const held = lastGood
    model = held === null
      ? raw
      : {
          ...held,
          sessionId: resolved.sessionId,
          phase: raw.phase,
          pending: raw.pending,
          error: raw.error,
        }
    const reasoning = model.currentEntry?.model.reasoning
    const selected = model.current === null
      ? undefined
      : model.current.reasoningEffort ?? reasoning?.defaultEffort
    const options: EffortOption[] = (reasoning?.efforts ?? []).map(level => ({ id: level.id, name: level.name }))
    effort = { options, selected }
  }

  return {
    model: () => {
      read()
      return model
    },
    effort: () => {
      read()
      return effort
    },
    async select(selection: ModelSelection): Promise<ModelSelectResult> {
      const directory = activeDirectory()?.directoryFor()?.directory
      if (directory === undefined) return { ok: false, message: 'Model directory unavailable' }
      try {
        return selectResultOf(await directory.select(selection))
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : String(error) }
      }
    },
    load() {
      activeDirectory()?.load()
    },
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
  readonly dispose: () => void
} {
  const directory = createDeferredDirectoryPort(context, document)
  const projection = createModelProjection(() => directory.current())
  const modelListeners = new Set<() => void>()
  const effortListeners = new Set<() => void>()
  const notifyModel = () => {
    for (const listener of [...modelListeners]) listener()
  }
  const notifyEffort = () => {
    for (const listener of [...effortListeners]) listener()
  }
  const offDirectory = directory.subscribe(() => {
    notifyModel()
    notifyEffort()
  })

  return {
    model: {
      getSnapshot: projection.model,
      subscribe(listener) {
        modelListeners.add(listener)
        return () => modelListeners.delete(listener)
      },
      select: projection.select,
      load() {
        directory.load()
      },
    },
    modelSurface: deferredSurface(
      directory,
      element => createComposerModelSurface(document).mount(element),
    ),
    effort: {
      getSnapshot: projection.effort,
      subscribe(listener) {
        effortListeners.add(listener)
        return () => effortListeners.delete(listener)
      },
      async select(effortId) {
        const state = projection.model()
        if (state.current === null) return
        await projection.select({
          provider: state.current.provider,
          model: state.current.model,
          ...(effortId === undefined ? {} : { reasoningEffort: effortId }),
        })
      },
      load() {
        directory.load()
      },
    },
    effortSurface: deferredSurface(
      directory,
      element => createComposerEffortSurface(document).mount(element),
    ),
    dispose: offDirectory,
  }
}

export function createComposerModelPort(context: RuntimeHostContext, document: Document): ComposerModelPort | null {
  const port = createDirectoryPort(context, document)
  if (port === null) return null
  const projection = createModelProjection(() => port)
  const listeners = new Set<() => void>()
  port.subscribe(() => {
    for (const listener of [...listeners]) listener()
  })
  return {
    getSnapshot: projection.model,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    select: projection.select,
    load() {
      projection.load()
    },
  }
}

function primaryModelSlot(document: Document): HTMLElement | null {
  const cards = document.querySelectorAll<HTMLElement>(COMPOSER_CARD_SELECTOR)
  for (const card of cards) {
    if (card.closest(SIDEBAR_CHAT_SELECTOR) !== null) continue
    const slot = card.querySelector<HTMLElement>(MODEL_SLOT_SELECTOR)
    if (slot !== null) return slot
  }
  const slots = document.querySelectorAll<HTMLElement>(MODEL_SLOT_SELECTOR)
  for (const slot of slots) {
    if (slot.closest(SIDEBAR_CHAT_SELECTOR) === null) return slot
  }
  return null
}

export function createComposerModelSurface(document: Document): ComposerModelSurfacePort {
  return {
    mount(element) {
      return persistMount(() => primaryModelSlot(document), element, { hideNative: true })
    },
  }
}


export function createComposerEffortPort(context: RuntimeHostContext, document: Document): ComposerEffortPort | null {
  const port = createDirectoryPort(context, document)
  if (port === null) return null
  const projection = createModelProjection(() => port)
  const listeners = new Set<() => void>()
  port.subscribe(() => {
    for (const listener of [...listeners]) listener()
  })
  return {
    getSnapshot: projection.effort,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    select(effortId) {
      const state = projection.model()
      if (state.current === null) return
      void projection.select({
        provider: state.current.provider,
        model: state.current.model,
        ...(effortId === undefined ? {} : { reasoningEffort: effortId }),
      })
    },
    load() {
      projection.load()
    },
  }
}

export function createComposerEffortSurface(document: Document): ComposerEffortSurfacePort {
  return {
    mount(element) {
      return persistMount(() => document.querySelector<HTMLElement>('[data-slot="conversation.input.effort"]'), element, { hideNative: true })
    },
  }
}

export function createComposerPortsForDirectory(directory: HostModelDirectory): {
  readonly model: ComposerModelPort
  readonly effort: ComposerEffortPort
  readonly dispose: () => void
} {
  const active: DirectoryPort = {
    directoryFor: () => ({ sessionId: 'external', directory: directory as ModelDirectory }),
    subscribe(listener) {
      return directory.store?.subscribe(listener) ?? (() => {})
    },
    load() {
      const pending = directory.load?.()
      if (pending !== undefined) void pending
    },
  }
  const projection = createModelProjection(() => active)
  const modelListeners = new Set<() => void>()
  const effortListeners = new Set<() => void>()
  const off = active.subscribe(() => {
    for (const listener of [...modelListeners]) listener()
    for (const listener of [...effortListeners]) listener()
  })
  return {
    model: {
      getSnapshot: projection.model,
      subscribe(listener) {
        modelListeners.add(listener)
        return () => modelListeners.delete(listener)
      },
      select: projection.select,
      load() {
        projection.load()
      },
    },
    effort: {
      getSnapshot: projection.effort,
      subscribe(listener) {
        effortListeners.add(listener)
        return () => effortListeners.delete(listener)
      },
      select(effortId) {
        const state = projection.model()
        if (state.current === null) return
        void projection.select({
          provider: state.current.provider,
          model: state.current.model,
          ...(effortId === undefined ? {} : { reasoningEffort: effortId }),
        })
      },
      load() {
        projection.load()
      },
    },
    dispose: off,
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

/**
 * The context port the composer ring consumes.
 *
 * Like the model directory, the host's `sessions` catalog is registered after
 * this client loads. Creating the port at activation would return `null` and
 * the ring feature would never install, so hold one port for the plugin's
 * lifetime and attach the real reading once the catalog exists.
 */
export function createDeferredComposerContextPort(
  context: RuntimeHostContext,
  document: Document,
): ComposerContextPort {
  const listeners = new Set<() => void>()
  let inner: ComposerContextPort | null = null
  let offInner: (() => void) | undefined

  const notify = () => {
    for (const listener of [...listeners]) listener()
  }
  const detach = () => {
    offInner?.()
    offInner = undefined
    inner = null
  }
  const adopt = (next: ComposerContextPort | null) => {
    detach()
    if (next === null) {
      notify()
      return
    }
    inner = next
    offInner = next.subscribe(notify)
    notify()
  }
  const tryImmediate = () => {
    try {
      adopt(createComposerContextPort(context, document))
    } catch {
      adopt(null)
    }
  }

  if (typeof context.inject === 'function') {
    try {
      context.inject(['sessions'], scope => {
        adopt(createComposerContextPort(scope, document))
        return () => adopt(null)
      })
    } catch {
      tryImmediate()
    }
  } else {
    tryImmediate()
  }

  return {
    getSnapshot: () => inner?.getSnapshot() ?? null,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

const MODEL_OPTIONS_SLOT_KEY = 'conversation.input.model.options'
const DRAWN_BY_PICKER = new Set(['agent-team'])

export function createComposerModelOptionsPort(
  context: RuntimeHostContext,
  document: Document,
): ComposerModelOptionsPort | undefined {
  const slots = service(context, 'slots')
  if (slots === undefined || typeof slots.entriesOfSlot !== 'function') return undefined
  const sessions = service(context, 'sessions')?.list
  const uiSession = service(context, 'uiSession')
  const locale = service(context, 'locale')
  let slotVersion = 0
  let localeVersion = 0
  let cache: {
    readonly sessionId: string | null
    readonly slotVersion: number
    readonly localeVersion: number
    readonly snapshot: ModelMenuOptionsSnapshot
  } | null = null

  const read = (): ModelMenuOptionsSnapshot => {
    const sessionId = activeSessionId(context, document)
    if (
      cache !== null
      && cache.sessionId === sessionId
      && cache.slotVersion === slotVersion
      && cache.localeVersion === localeVersion
    ) {
      return cache.snapshot
    }
    const entries: ModelMenuOptionEntry[] = []
    if (sessionId !== null) {
      try {
        for (const entry of slots.entriesOfSlot(MODEL_OPTIONS_SLOT_KEY)) {
          const id = entry.options.id
          if (id === undefined || DRAWN_BY_PICKER.has(id) || entry.component === undefined) continue
          let props: Record<string, unknown> = {}
          try {
            props = entry.inject?.(sessionId) ?? {}
          } catch {
            props = {}
          }
          const t = entry.locale !== undefined && typeof locale?.bind === 'function'
            ? locale.bind(entry.locale)
            : undefined
          entries.push({
            id,
            component: entry.component,
            props,
            ...(t === undefined ? {} : { t }),
          })
        }
      } catch {
        // Ignore a malformed or unavailable slot registry.
      }
    }
    const snapshot: ModelMenuOptionsSnapshot = { sessionId, entries }
    cache = { sessionId, slotVersion, localeVersion, snapshot }
    return snapshot
  }

  return {
    getSnapshot: read,
    subscribe(listener) {
      let offSlot: (() => void) | undefined
      let offEvent: (() => void) | undefined
      let offUiSession: (() => void) | undefined
      let offSessions: (() => void) | undefined
      let offLocale: (() => void) | undefined
      const onSlot = () => {
        slotVersion += 1
        listener()
      }
      try {
        offSlot = slots.subscribe?.(MODEL_OPTIONS_SLOT_KEY, onSlot)
      } catch {
        // Older slot registries expose only the context event.
      }
      try {
        const result = context.on?.('slots/changed', onSlot)
        offEvent = typeof result === 'function' ? result as () => void : undefined
      } catch {
        // Optional on older hosts.
      }
      try {
        offUiSession = uiSession?.subscribe?.(listener)
      } catch {
        // Optional session bridge.
      }
      try {
        offSessions = sessions?.subscribe(listener)
      } catch {
        // Optional session store.
      }
      try {
        offLocale = locale?.subscribe?.(() => {
          localeVersion += 1
          listener()
        })
      } catch {
        // Optional locale subscription.
      }
      return () => {
        offSlot?.()
        offEvent?.()
        offUiSession?.()
        offSessions?.()
        offLocale?.()
      }
    },
  }
}
