import type {
  ConfigFormPort,
  RuntimeHostContext,
} from './context.ts'
import { SETTINGS_ENTRY, asDisposer, service } from './context.ts'
import {
  DEFAULT_APPEARANCE,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_MODEL_SETTINGS,
  FEATURE_TOGGLES,
  MODEL_ORDER_ROW_MAX,
  MODEL_ORDER_ROWS_MAX,
  MODEL_ORDERS,
  QUICK_PROVIDERS_MAX,
} from '../../contracts/settings.ts'
import type {
  SettingsLauncherPort,
  SettingsPort,
  SettingsSectionPort,
  SettingsSnapshot,
  SettingsSurfacePort,
  SettingsTransaction,
  SettingsWriteResult,
} from '../../contracts/settings.ts'
import { persistMount } from '../../core/persistent.ts'
import {
  CLEAN_SETTINGS_TRANSACTION,
  reduceSettingsTransaction,
} from '../../core/settings-transaction.ts'

function normalizeSettings(source: unknown): SettingsSnapshot {
  const value = (source ?? {}) as {
    enabled?: unknown
    features?: Record<string, unknown>
    modelHoverOpen?: unknown
    quickProviders?: unknown
    modelOrder?: unknown
    modelOrderRows?: unknown
    modelDescriptions?: unknown
    modelRateBadges?: unknown
    accent?: unknown
    radius?: unknown
    font?: unknown
  }
  const storedFeatures = value.features ?? {}
  const features = {
    ...Object.fromEntries(
      Object.entries(storedFeatures).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'),
    ),
    ...Object.fromEntries(FEATURE_TOGGLES.map(toggle => [
      toggle.id,
      storedFeatures[toggle.id] === undefined ? DEFAULT_FEATURE_FLAGS[toggle.id] : storedFeatures[toggle.id] !== false,
    ])),
  }
  const list = (input: unknown, max: number, entryMax: number) => Array.isArray(input)
    ? [...new Set(input.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0 && entry.length <= entryMax))].slice(0, max)
    : []
  return {
    enabled: value.enabled !== false,
    features,
    modelHoverOpen: value.modelHoverOpen !== false,
    quickProviders: list(value.quickProviders, QUICK_PROVIDERS_MAX, 160),
    modelOrder: MODEL_ORDERS.includes(value.modelOrder as typeof MODEL_ORDERS[number])
      ? value.modelOrder as typeof MODEL_ORDERS[number]
      : DEFAULT_MODEL_SETTINGS.modelOrder,
    modelOrderRows: list(value.modelOrderRows, MODEL_ORDER_ROWS_MAX, MODEL_ORDER_ROW_MAX),
    modelDescriptions: value.modelDescriptions !== false,
    modelRateBadges: value.modelRateBadges !== false,
    accent: typeof value.accent === 'string' && /^#[0-9a-f]{6}$/i.test(value.accent)
      ? value.accent : DEFAULT_APPEARANCE.accent,
    radius: typeof value.radius === 'number' && Number.isFinite(value.radius)
      ? Math.max(0, Math.min(16, value.radius)) : DEFAULT_APPEARANCE.radius,
    font: typeof value.font === 'string' ? value.font.slice(0, 64) : DEFAULT_APPEARANCE.font,
  }
}

function sameSettings(left: SettingsSnapshot, right: SettingsSnapshot): boolean {
  return left.enabled === right.enabled
    && left.modelHoverOpen === right.modelHoverOpen
    && left.modelOrder === right.modelOrder
    && left.modelDescriptions === right.modelDescriptions
    && left.modelRateBadges === right.modelRateBadges
    && sameList(left.quickProviders, right.quickProviders)
    && sameList(left.modelOrderRows, right.modelOrderRows)
    && left.accent === right.accent
    && left.radius === right.radius
    && left.font === right.font
    && FEATURE_TOGGLES.every(toggle => left.features[toggle.id] === right.features[toggle.id])
}

function sameList(left: readonly string[], right: readonly string[]) {
  return left.length === right.length && left.every((entry, index) => entry === right[index])
}

function fieldValue(settings: SettingsSnapshot, field: string): unknown {
  switch (field) {
    case 'enabled': return settings.enabled
    case 'features': return settings.features
    case 'modelHoverOpen': return settings.modelHoverOpen
    case 'quickProviders': return settings.quickProviders
    case 'modelOrder': return settings.modelOrder
    case 'modelOrderRows': return settings.modelOrderRows
    case 'modelDescriptions': return settings.modelDescriptions
    case 'modelRateBadges': return settings.modelRateBadges
    case 'accent': return settings.accent
    case 'radius': return settings.radius
    case 'font': return settings.font
    default: return undefined
  }
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return value !== null && typeof value === 'object' && 'then' in value
}

interface ManagedSettingsPort {
  readonly port: SettingsPort
  dispose(): void
}

function createManagedSettingsPort(form: ConfigFormPort): ManagedSettingsPort {
  let current = normalizeSettings(form.getSnapshot().value)
  const listeners = new Set<() => void>()
  let applying = 0
  let reported = false
  let revision = 0
  let transaction: SettingsTransaction = CLEAN_SETTINGS_TRANSACTION
  let writeTail: Promise<void> = Promise.resolve()

  const notify = () => {
    for (const listener of listeners) {
      try {
        listener()
      } catch (failure) {
        console.error('dsh-deepclaude: settings listener failed', failure)
      }
    }
  }
  const report = (failure: unknown) => {
    if (reported) return
    reported = true
    console.error('dsh-deepclaude: settings write failed', failure)
  }
  const commit = (next: SettingsSnapshot) => {
    if (sameSettings(current, next)) return
    current = next
    notify()
  }
  const syncFromForm = () => {
    if (applying > 0) return
    commit(normalizeSettings(form.getSnapshot().value))
  }
  const unsubscribe = form.subscribe(syncFromForm)

  const port: SettingsPort = {
    getSnapshot: () => current,
    getTransaction: () => transaction,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async write(patch): Promise<SettingsWriteResult> {
      const previous = writeTail
      let release = () => {}
      writeTail = new Promise<void>(resolve => { release = resolve })
      await previous
      try {
      const merged = {
        ...current,
        ...patch,
        features: patch.features === undefined ? current.features : { ...current.features, ...patch.features },
      }
      const next = normalizeSettings(merged)
      const fields: [string, unknown][] = []
      if (patch.enabled !== undefined) fields.push(['enabled', patch.enabled])
      // Persist the merged map, not the partial patch: a host that replaces the
      // object would otherwise drop every flag this write did not mention.
      if (patch.features !== undefined) fields.push(['features', next.features])
      if (patch.modelHoverOpen !== undefined) fields.push(['modelHoverOpen', patch.modelHoverOpen])
      if (patch.quickProviders !== undefined) fields.push(['quickProviders', patch.quickProviders])
      if (patch.modelOrder !== undefined) fields.push(['modelOrder', patch.modelOrder])
      if (patch.modelOrderRows !== undefined) fields.push(['modelOrderRows', patch.modelOrderRows])
      if (patch.modelDescriptions !== undefined) fields.push(['modelDescriptions', patch.modelDescriptions])
      if (patch.modelRateBadges !== undefined) fields.push(['modelRateBadges', patch.modelRateBadges])
      if (patch.accent !== undefined) fields.push(['accent', patch.accent])
      if (patch.radius !== undefined) fields.push(['radius', patch.radius])
      if (patch.font !== undefined) fields.push(['font', patch.font])

      const before = current
      const attempted: string[] = []
      let failedField = ''
      let failure: unknown
      revision += 1
      const writeRevision = revision
      transaction = reduceSettingsTransaction(transaction, {
        type: 'begin',
        revision: writeRevision,
        field: fields[0]?.[0] ?? '',
        before,
        after: next,
      })
      applying += 1
      for (const [field, value] of fields) {
        let result: unknown
        attempted.push(field)
        try {
          result = form.set(field, value)
        } catch (error) {
          failure = error
          failedField = field
          break
        }
        if (result === false) {
          failure = new Error(`the host settings form rejected ${field}`)
          failedField = field
          break
        }
        if (isThenable(result)) {
          try {
            if (await result === false) throw new Error(`the host settings form rejected ${field}`)
          } catch (error) {
            failure = error
            failedField = field
            break
          }
        }
        transaction = reduceSettingsTransaction(transaction, { type: 'fieldWritten', field })
      }

      if (failure !== undefined) {
        let rollbackFailure: unknown
        for (const field of [...attempted].reverse()) {
          try {
            const result = form.set(field, fieldValue(before, field))
            if (result === false || (isThenable(result) && await result === false)) {
              throw new Error(`the host settings form rejected restoring ${field}`)
            }
          } catch (error) {
            rollbackFailure = error
          }
        }
        applying -= 1
        report(failure)
        const host = normalizeSettings(form.getSnapshot().value)
        if (sameSettings(host, before)) {
          transaction = reduceSettingsTransaction(transaction, {
            type: 'rolledBack',
            revision: writeRevision,
            field: failedField,
          })
          current = before
          notify()
          return { status: 'rolledBack', field: failedField }
        }
        transaction = reduceSettingsTransaction(transaction, {
          type: 'diverged',
          revision: writeRevision,
          field: failedField,
          host,
          port: before,
        })
        current = host
        notify()
        return {
          status: 'diverged',
          field: failedField,
          host,
          port: before,
          failure: rollbackFailure ?? failure,
        }
      }
      applying -= 1
      transaction = reduceSettingsTransaction(transaction, {
        type: 'applied',
        revision: writeRevision,
      })
      current = next
      notify()
      return { status: 'applied' }
      } finally {
        release()
      }
    },
  }

  return {
    port,
    dispose() {
      unsubscribe()
      listeners.clear()
    },
  }
}

export function createSettingsPort(form: ConfigFormPort): SettingsPort {
  return createManagedSettingsPort(form).port
}

export interface DeferredSettingsPorts {
  readonly settings?: SettingsPort
  readonly settingsSurface?: SettingsSurfacePort
  readonly settingsSection?: SettingsSectionPort
}

/**
 * Bind `configForms` immediately when present, or defer through `ctx.inject`
 * when `dsh-client-ui-settings` activates after this plugin (DSH 0.2.3+ waits
 * for `remote` and `remote.settings` before providing `configForms`).
 */
export function createDeferredSettingsPorts(
  context: RuntimeHostContext,
  document: Document,
): DeferredSettingsPorts {
  const immediate = service(context, 'configForms')?.get(SETTINGS_ENTRY)
  if (immediate !== undefined) {
    const section = createSettingsSectionPort(context)
    return {
      settings: createSettingsPort(immediate),
      settingsSurface: createSettingsSurface(document),
      ...(section === undefined ? {} : { settingsSection: section }),
    }
  }

  if (typeof context.inject !== 'function') return {}

  const baseSection = createSettingsSectionPort(context)
  const fallbackSnapshot = normalizeSettings(undefined)
  const listeners = new Set<() => void>()
  const availability = new Set<(ready: boolean) => void>()
  let current = fallbackSnapshot
  let inner: ManagedSettingsPort | null = null
  let innerUnsub: (() => void) | undefined
  let injectDisposer: (() => void) | undefined
  let attached = false

  const notify = () => {
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch (failure) {
        console.error('dsh-deepclaude: settings listener failed', failure)
      }
    }
  }

  const notifyAvailability = (ready: boolean) => {
    for (const listener of [...availability]) {
      try {
        listener(ready)
      } catch (failure) {
        console.error('dsh-deepclaude: settings availability listener failed', failure)
      }
    }
  }

  const detachInner = (expected?: ManagedSettingsPort) => {
    if (inner === null) return
    if (expected !== undefined && inner !== expected) return
    const target = inner
    inner = null
    innerUnsub?.()
    innerUnsub = undefined
    target.dispose()
    notifyAvailability(false)
  }

  const attach = () => {
    if (attached) return
    attached = true
    try {
      injectDisposer = asDisposer(context.inject?.(['configForms'], scope => {
        const forms = service(scope, 'configForms') ?? service(context, 'configForms')
        const form = forms?.get(SETTINGS_ENTRY)
        if (form === undefined) return
        detachInner()
        const managed = createManagedSettingsPort(form)
        inner = managed
        innerUnsub = managed.port.subscribe(() => {
          current = managed.port.getSnapshot()
          notify()
        })
        const next = managed.port.getSnapshot()
        const changed = !sameSettings(current, next)
        current = next
        if (changed) notify()
        notifyAvailability(true)

        let cleaned = false
        const teardown = () => {
          if (cleaned) return
          cleaned = true
          detachInner(managed)
        }
        const effect = (scope as unknown as { effect?: (run: () => () => void, label?: string) => unknown }).effect
        if (typeof effect === 'function') {
          effect.call(scope, () => teardown, 'dsh-deepclaude: deferred settings')
        }
        return teardown
      }))
    } catch {
      attached = false
      injectDisposer = undefined
    }
  }

  const detachIfIdle = () => {
    if (listeners.size > 0 || availability.size > 0) return
    attached = false
    detachInner()
    const stop = injectDisposer
    injectDisposer = undefined
    stop?.()
  }

  const settings: SettingsPort = {
    getSnapshot: () => inner !== null ? inner.port.getSnapshot() : current,
    getTransaction: () => inner !== null ? inner.port.getTransaction() : CLEAN_SETTINGS_TRANSACTION,
    subscribe(listener) {
      listeners.add(listener)
      attach()
      return () => {
        listeners.delete(listener)
        detachIfIdle()
      }
    },
    async write(patch) {
      if (inner !== null) return inner.port.write(patch)
      const direct = service(context, 'configForms')?.get(SETTINGS_ENTRY)
      if (direct !== undefined) {
        const managed = createManagedSettingsPort(direct)
        try {
          const result = await managed.port.write(patch)
          const next = managed.port.getSnapshot()
          if (!sameSettings(current, next)) {
            current = next
            notify()
          }
          return result
        } finally {
          managed.dispose()
        }
      }
      return { status: 'rolledBack', field: Object.keys(patch)[0] ?? '' }
    },
  }

  const settingsSection: SettingsSectionPort | undefined = baseSection === undefined
    ? undefined
    : {
        register(options) {
          let unregister: (() => void) | null = null
          const sync = (ready: boolean) => {
            if (ready) {
              if (unregister === null) unregister = baseSection.register(options)
            } else if (unregister !== null) {
              const stop = unregister
              unregister = null
              stop()
            }
          }
          availability.add(sync)
          attach()
          if (inner !== null) sync(true)
          return () => {
            availability.delete(sync)
            sync(false)
            detachIfIdle()
          }
        },
      }

  return {
    settings,
    settingsSurface: createSettingsSurface(document),
    ...(settingsSection === undefined ? {} : { settingsSection }),
  }
}

export function createSettingsSectionPort(context: RuntimeHostContext): SettingsSectionPort | undefined {
  const slots = service(context, 'slots')
  if (slots === undefined || typeof slots.inject !== 'function' || typeof slots.register !== 'function') return undefined
  return {
    register(options) {
      return asDisposer(slots.inject?.('settings.section', () => slots.register?.({
        name: 'settings.section',
        id: options.id,
        order: options.order ?? 20,
        label: options.label,
        locale: options.locale ?? 'dsh-deepclaude',
      }, options.component)))
    },
  }
}

export function createSettingsLauncherPort(context: RuntimeHostContext): SettingsLauncherPort | undefined {
  const slots = service(context, 'slots')
  const entries = slots?.entries
  if (entries === undefined) return undefined
  return {
    open() {
      try {
        const declaration = entries.call(slots, 'sidebar.settings')[0]?.store
        if (declaration === undefined) return false
        const handle = typeof declaration === 'function' ? declaration() : declaration
        const actions = handle.create?.().actions
        if (actions === undefined || typeof actions.open !== 'function') return false
        actions.open()
        return true
      } catch {
        return false
      }
    },
  }
}
/**
 * Reach the settings dialog the host already owns. `sidebar.settings` carries
 * the shell store whose `create()` returns the singleton instance, so opening
 * through it respects every close/select path the host wires up.
 */
function visibleSettingsHost(document: Document): HTMLElement | null {
  const selectors = [
    '[data-slot="settings.section"]',
    '[role="dialog"][data-shortcut-modal="settings"] [data-slot="settings.section"]',
    '[role="dialog"][data-shortcut-modal="settings"] main',
    '[role="dialog"][data-shortcut-modal="settings"]',
  ]
  for (const selector of selectors) {
    const host = document.querySelector<HTMLElement>(selector)
    if (host === null || !host.isConnected) continue
    const view = document.defaultView
    if (view !== null) {
      const style = view.getComputedStyle(host)
      if (style.display === 'none' || style.visibility === 'hidden') continue
    }
    return host
  }
  return null
}

export function createSettingsSurface(document: Document): SettingsSurfacePort {
  let reported = false
  return {
    mount(element) {
      if (visibleSettingsHost(document) === null) {
        if (!reported) {
          reported = true
          console.error('dsh-deepclaude: settings fallback has no visible host')
        }
        return () => {}
      }
      return persistMount(() => visibleSettingsHost(document), element)
    },
  }
}
