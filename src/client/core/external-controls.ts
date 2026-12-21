import type { HostModelDirectory } from '../contracts/composer-model.ts'

export interface RuinexControlMountMap {
  'model-picker': {
    readonly slot: HTMLElement
    readonly directory: HostModelDirectory
    readonly disabled?: boolean
  }
}

export type RuinexControlId = Extract<keyof RuinexControlMountMap, string>

export type RuinexControlMounters = {
  readonly [Id in RuinexControlId]: (options: RuinexControlMountMap[Id]) => () => void
}

export interface RuinexControlsApi {
  has(id: string): id is RuinexControlId
  mount<Id extends RuinexControlId>(id: Id, options: RuinexControlMountMap[Id]): () => void
}

declare global {
  interface Window {
    __DSH_RUINEX_CONTROLS__?: RuinexControlsApi
  }
}

export function installExternalControls(controls: RuinexControlMounters): () => void {
  const previous = window.__DSH_RUINEX_CONTROLS__
  const active = new Set<() => void>()
  const has = (id: string): id is RuinexControlId => Object.prototype.hasOwnProperty.call(controls, id)
  const api: RuinexControlsApi = {
    has,
    mount(id, options) {
      if (!has(id)) throw new Error(`dsh-ruinex: unknown external control "${id}"`)
      const mount = controls[id] as (options: RuinexControlMountMap[RuinexControlId]) => () => void
      const stop = mount(options)
      let disposed = false
      const teardown = () => {
        if (disposed) return
        disposed = true
        active.delete(teardown)
        stop()
      }
      active.add(teardown)
      return teardown
    },
  }
  window.__DSH_RUINEX_CONTROLS__ = api
  return () => {
    for (const teardown of [...active]) teardown()
    if (window.__DSH_RUINEX_CONTROLS__ !== api) return
    if (previous === undefined) delete window.__DSH_RUINEX_CONTROLS__
    else window.__DSH_RUINEX_CONTROLS__ = previous
  }
}
