import { Component, createElement } from 'react'
import type { ComponentType, ReactNode } from 'react'
import type { ModelMenuOptionEntry } from '../../contracts/composer-model.ts'

class OptionBoundary extends Component<{ readonly id: string; readonly children?: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidCatch(error: unknown) {
    console.warn(`dsh-deepclaude: model menu option "${this.props.id}" failed to render:`, error)
  }

  override render() {
    return this.state.failed ? null : this.props.children
  }
}

export interface PluginOptionRowProps {
  readonly entry: ModelMenuOptionEntry
  readonly sessionId: string
  readonly locked: boolean
  readonly dismiss: () => void
  readonly reportFailure: (message: string) => void
  readonly openPane: () => void
}

/**
 * Render one third-party `conversation.input.model.options` entry inside an
 * error boundary, matching the host menu's slot contract.
 */
export function PluginOptionRow({
  entry,
  sessionId,
  locked,
  dismiss,
  reportFailure,
  openPane,
}: PluginOptionRowProps) {
  const ComponentClass = entry.component as ComponentType<Record<string, unknown>>
  const props: Record<string, unknown> = {
    ...entry.props,
    sessionId,
    locked,
    dismiss,
    reportFailure,
    openPane,
    ...(entry.t === undefined ? {} : { t: entry.t }),
  }
  return (
    <div className="dsc-model-plugin-option" data-option-id={entry.id}>
      <OptionBoundary key={`${sessionId}:${entry.id}`} id={entry.id}>
        {createElement(ComponentClass, props)}
      </OptionBoundary>
    </div>
  )
}
