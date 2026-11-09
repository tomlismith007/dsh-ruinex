import type {
  ConfigFormPort,
  RuntimeHostContext,
} from './context.ts'
import { asDisposer, service } from './context.ts'
import {
  DEFAULT_APPEARANCE,
  DEFAULT_FEATURE_FLAGS,
  FEATURE_TOGGLES,
} from '../../contracts/settings.ts'
import type {
  SettingsLauncherPort,
  SettingsPort,
  SettingsSectionPort,
  SettingsSnapshot,
  SettingsSurfacePort,
} from '../../contracts/settings.ts'
import { persistMount } from '../../core/persistent.ts'

function normalizeSettings(source: unknown): SettingsSnapshot {
  const value = (source ?? {}) as {
    enabled?: unknown
    density?: unknown
    features?: Record<string, unknown>
    accent?: unknown
    radius?: unknown
    font?: unknown
  }
  return {
    enabled: value.enabled !== false,
    density: value.density === 'compact' ? 'compact' : 'comfortable',
    features: Object.fromEntries(FEATURE_TOGGLES.map(toggle => [toggle.id, value.features?.[toggle.id] === undefined ? DEFAULT_FEATURE_FLAGS[toggle.id] : value.features[toggle.id] !== false])),
    accent: typeof value.accent === 'string' && /^#[0-9a-f]{6}$/i.test(value.accent)
      ? value.accent : DEFAULT_APPEARANCE.accent,
    radius: typeof value.radius === 'number' && Number.isFinite(value.radius)
      ? Math.max(0, Math.min(16, value.radius)) : DEFAULT_APPEARANCE.radius,
    font: typeof value.font === 'string' ? value.font.slice(0, 64) : DEFAULT_APPEARANCE.font,
  }
}

function sameSettings(left: SettingsSnapshot, right: SettingsSnapshot): boolean {
  return left.enabled === right.enabled
    && left.density === right.density
    && left.accent === right.accent
    && left.radius === right.radius
    && left.font === right.font
    && FEATURE_TOGGLES.every(toggle => left.features[toggle.id] === right.features[toggle.id])
}

export function createSettingsPort(form: ConfigFormPort): SettingsPort {
  let current = normalizeSettings(form.getSnapshot().value)
  const listeners = new Set<() => void>()
  let applying = 0
  let reported = false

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
  form.subscribe(syncFromForm)

  return {
    getSnapshot: () => current,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async write(patch) {
      const next: SettingsSnapshot = {
        ...current,
        ...patch,
        features: patch.features === undefined ? current.features : { ...current.features, ...patch.features },
      }
      const fields: [string, unknown][] = []
      if (patch.enabled !== undefined) fields.push(['enabled', patch.enabled])
      if (patch.density !== undefined) fields.push(['density', patch.density])
      // Persist the merged map, not the partial patch: a host that replaces the
      // object would otherwise drop every flag this write did not mention.
      if (patch.features !== undefined) fields.push(['features', next.features])
      if (patch.accent !== undefined) fields.push(['accent', patch.accent])
      if (patch.radius !== undefined) fields.push(['radius', patch.radius])
      if (patch.font !== undefined) fields.push(['font', patch.font])

      const pending: Promise<unknown>[] = []
      let failure: unknown
      applying += 1
      try {
        for (const [field, value] of fields) {
          let result: unknown
          try {
            result = form.set(field, value)
          } catch (error) {
            failure = error
            break
          }
          if (result === false) {
            failure = new Error(`the host settings form rejected ${field}`)
            break
          }
          if (result !== null && typeof result === 'object' && 'then' in result) {
            pending.push(Promise.resolve(result as PromiseLike<unknown>).then(resolved => {
              if (resolved === false) throw new Error(`the host settings form rejected ${field}`)
              return resolved
            }))
          }
        }
        if (failure === undefined && pending.length > 0) await Promise.all(pending)
      } catch (error) {
        failure = error
      } finally {
        applying -= 1
      }

      if (failure !== undefined) {
        report(failure)
        return false
      }
      commit(next)
      return true
    },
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
