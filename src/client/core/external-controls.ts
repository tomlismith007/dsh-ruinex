import type { HostModelDirectory } from '../contracts/composer-model.ts'

export interface DeepClaudeControlMountMap {
  'model-picker': {
    readonly slot: HTMLElement
    readonly directory: HostModelDirectory
    readonly disabled?: boolean
  }
}

export type DeepClaudeControlId = Extract<keyof DeepClaudeControlMountMap, string>

export type DeepClaudeControlMounters = {
  readonly [Id in DeepClaudeControlId]: (options: DeepClaudeControlMountMap[Id]) => () => void
}

export interface DeepClaudeControlsApi {
  has(id: string): id is DeepClaudeControlId
  mount<Id extends DeepClaudeControlId>(id: Id, options: DeepClaudeControlMountMap[Id]): () => void
}

declare global {
  interface Window {
    __DSH_DEEPCLAUDE_CONTROLS__?: DeepClaudeControlsApi
  }
}

export function installExternalControls(controls: DeepClaudeControlMounters): () => void {
  const previous = window.__DSH_DEEPCLAUDE_CONTROLS__
  const active = new Set<() => void>()
  const has = (id: string): id is DeepClaudeControlId => Object.prototype.hasOwnProperty.call(controls, id)
  const api: DeepClaudeControlsApi = {
    has,
    mount(id, options) {
      if (!has(id)) throw new Error(`dsh-deepclaude: unknown external control "${id}"`)
      const mount = controls[id] as (options: DeepClaudeControlMountMap[DeepClaudeControlId]) => () => void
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
  window.__DSH_DEEPCLAUDE_CONTROLS__ = api
  return () => {
    for (const teardown of [...active]) teardown()
    if (window.__DSH_DEEPCLAUDE_CONTROLS__ !== api) return
    if (previous === undefined) delete window.__DSH_DEEPCLAUDE_CONTROLS__
    else window.__DSH_DEEPCLAUDE_CONTROLS__ = previous
  }
}
