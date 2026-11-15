import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { createComposerPortsForDirectory } from '../../compat/host/composer.ts'
import { mountStyle } from '../../core/cleanup.ts'
import type { SettingsPort } from '../../contracts/settings.ts'
import type { HostModelDirectory } from '../../contracts/composer-model.ts'
import { ModelPicker } from './ModelPicker.tsx'
import modelCss from './model-picker.css'

export interface ModelPickerMountOptions {
  readonly slot: HTMLElement
  readonly directory: HostModelDirectory
  readonly disabled?: boolean
}

export function mountModelPicker(options: ModelPickerMountOptions, settings?: SettingsPort): () => void {
  const document = options.slot.ownerDocument
  const styles = mountStyle(document, 'data-dsc-model-style', modelCss)
  const container = document.createElement('span')
  container.setAttribute('data-dsh-deepclaude-external-control', 'model-picker')
  options.slot.appendChild(container)
  const ports = createComposerPortsForDirectory(options.directory)
  const root = createRoot(container)
  root.render(createElement(ModelPicker, {
    port: ports.model,
    effort: ports.effort,
    document,
    ...(settings === undefined ? {} : { settings }),
    ...(options.disabled === true ? { disabled: true } : {}),
  }))
  ports.model.load?.()
  return () => {
    root.unmount()
    ports.dispose()
    container.remove()
    styles()
  }
}
