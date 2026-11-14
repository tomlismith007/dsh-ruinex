import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { mountStyle } from '../../core/cleanup.ts'
import type { ThemeFeature } from '../../activation.ts'
import type { ComposerModelPort, ComposerModelSurfacePort } from '../../contracts/composer-model.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { ModelPicker } from './ModelPicker.tsx'

const STYLE = `
[data-dsc-model-host] {
  display: inline-flex;
  flex: 1 1 auto;
  align-items: center;
  gap: var(--dsc-chip-gap);
  min-width: 96px;
  min-width: min(132px, 58cqw);
  max-width: 100%;
}

.dsc-model-picker {
  position: relative;
  display: inline-flex;
  flex: 1 1 auto;
  align-items: center;
  min-width: 56px;
  max-width: 100%;
}

body[data-dsh-deepclaude] .dsc-model-picker .dsc-model-trigger {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  max-width: min(280px, 100%);
  height: var(--dsc-chip-height);
  overflow: hidden;
  border: 0;
  border-radius: var(--dsc-chip-radius);
  padding: 0 6px;
  background: transparent;
  color: var(--dsc-text);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.dsc-model-label {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsc-model-label-compact {
  display: none;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsc-model-trigger:hover,
.dsc-model-trigger[aria-expanded="true"] {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

.dsc-model-popover {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  z-index: 2147483647;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1px;
  width: min(264px, calc(100vw - 24px));
  max-height: min(420px, 60vh);
  overflow: hidden;
  padding: 6px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-popover-radius);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: var(--dsc-shadow-popover);
  font-family: var(--dsc-font-ui);
  animation: dsc-popover-in 120ms cubic-bezier(0.2, 0, 0, 1);
}

.dsc-model-provider {
  display: grid;
  gap: 0;
  padding: 2px 0 4px;
}

.dsc-model-scroll {
  display: grid;
  flex: 1 1 auto;
  gap: 1px;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.dsc-model-search {
  box-sizing: border-box;
  flex: none;
  width: 100%;
  height: 28px;
  margin: 0 0 4px;
  padding: 0 8px;
  border: 0;
  border-bottom: 1px solid var(--dsc-border);
  border-radius: 0;
  background: transparent;
  color: var(--dsc-text);
  font: inherit;
  font-size: 13px;
  outline: none;
}

.dsc-model-search::placeholder {
  color: var(--dsc-text-placeholder);
  opacity: 1;
}

.dsc-model-picker .dsc-model-search:focus,
.dsc-model-picker .dsc-model-search:focus-visible {
  outline: none;
}

.dsc-model-empty {
  padding: 8px;
  color: var(--dsc-text-placeholder);
  font-size: 13px;
  line-height: 20px;
}

body[data-dsh-deepclaude] .dsc-model-popover .dsc-model-provider-name {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  width: max-content;
  height: 18px;
  margin: 4px 8px 2px;
  border: 0;
  border-radius: 5px;
  padding: 0 7px;
  background: var(--dsc-text);
  color: var(--dsc-surface);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0;
  line-height: 18px;
  text-align: start;
  cursor: pointer;
}

.dsc-model-provider-name::after {
  content: "";
  margin-left: 6px;
  width: 5px;
  height: 5px;
  flex: none;
  border-right: 1px solid currentColor;
  border-bottom: 1px solid currentColor;
  transform: rotate(45deg) translateY(-1px);
  opacity: 0.7;
}

.dsc-model-provider-name[aria-expanded="false"]::after {
  transform: rotate(-45deg) translateX(-1px);
}

.dsc-model-provider-name:hover {
  opacity: 0.82;
}

body[data-dsh-deepclaude] .dsc-model-popover .dsc-model-row {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) 14px;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  min-height: 24px;
  border: 0;
  border-radius: var(--dsc-chip-radius);
  padding: 2px 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  text-align: start;
  cursor: pointer;
}

.dsc-model-row::before {
  content: attr(data-icon);
  display: grid;
  width: 16px;
  height: 16px;
  place-items: center;
  border-radius: 4px;
  background: transparent;
  color: var(--dsc-text-secondary);
  font: 600 10px/1 var(--dsc-font-ui);
}

.dsc-model-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsc-model-check {
  width: 14px;
  height: 14px;
  flex: none;
}

.dsc-model-row:hover {
  background: var(--dsc-hover);
}

.dsc-model-row[aria-pressed="true"] {
  color: var(--dsc-text);
  font-weight: 500;
}

.dsc-model-row[aria-pressed="true"]::before {
  color: var(--dsc-text);
}

.dsc-model-row[aria-pressed="true"] .dsc-model-check {
  background: var(--dsc-accent);
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3.25 8.25 3 3 6.5-6.5'/%3E%3C/svg%3E") center / 14px 14px no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3.25 8.25 3 3 6.5-6.5'/%3E%3C/svg%3E") center / 14px 14px no-repeat;
}

.dsc-model-host-options {
  display: grid;
  gap: 3px;
  margin-top: 4px;
  padding-top: 5px;
  border-top: 1px solid var(--dsc-border);
}

.dsc-agent-team-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 32px;
  padding: 0 8px;
  border-radius: var(--dsc-chip-radius);
  color: var(--dsc-text);
  font-size: 13px;
  line-height: 20px;
}

.dsc-agent-team-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsc-agent-team-switch {
  position: relative;
  flex: none;
  box-sizing: border-box;
  width: 28px;
  height: 16px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--dsc-border);
  color: transparent;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.dsc-agent-team-switch > span {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--dsc-surface);
  box-shadow: 0 1px 2px rgb(0 0 0 / 18%);
  transition: transform 120ms ease;
}

.dsc-agent-team-switch[aria-checked="true"] {
  background: var(--dsc-accent);
}

.dsc-agent-team-switch[aria-checked="true"] > span {
  transform: translateX(12px);
}

.dsc-agent-team-switch:disabled {
  opacity: 0.45;
  cursor: default;
}

.dsc-agent-team-confirm {
  display: grid;
  gap: 8px;
  padding: 8px;
  border-radius: var(--dsc-chip-radius);
  background: var(--dsc-hover);
}

.dsc-agent-team-confirm-copy {
  display: grid;
  gap: 3px;
  color: var(--dsc-text-secondary);
  font-size: 11px;
  line-height: 16px;
}

.dsc-agent-team-confirm-copy strong {
  color: var(--dsc-text);
  font-size: 12px;
  font-weight: 600;
  line-height: 17px;
}

.dsc-agent-team-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.dsc-agent-team-actions button {
  height: 24px;
  padding: 0 9px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-chip-radius);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.dsc-agent-team-actions .dsc-agent-team-danger {
  border-color: transparent;
  background: var(--dsc-accent);
  color: var(--dsc-surface);
}

.dsc-agent-team-error {
  padding: 4px 8px;
  color: var(--dsc-danger);
  font-size: 11px;
  line-height: 16px;
}

.dsc-model-picker :focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

body[data-ds-dark-theme] .dsc-model-row[aria-pressed="true"] {
  background: var(--dsc-hover);
}

@container dsc-composer (max-width: 320px) {
  .dsc-model-trigger {
    padding-inline: 4px;
  }

  .dsc-model-label {
    display: none;
  }

  .dsc-model-label-compact {
    display: block;
  }

  .dsc-effort-trigger {
    max-width: 48px;
    padding-inline: 4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dsc-model-trigger {
    transition: none;
  }

  .dsc-model-popover {
    animation: none;
  }

  .dsc-agent-team-switch,
  .dsc-agent-team-switch > span {
    transition: none;
  }
}
`

export const composerModelFeature: ThemeFeature = {
  id: 'composer-model',
  install(env) {
    const port: ComposerModelPort | undefined = env.host.composerModel
    const surface: ComposerModelSurfacePort | undefined = env.host.composerModelSurface
    if (port === undefined || surface === undefined) return
    const effortEnabled = env.host.settings?.getSnapshot().features['composer-effort'] !== false
    const effort = effortEnabled ? env.host.composerEffort : undefined

    const removeStyle = mountStyle(env.document, 'data-dsc-model-style', STYLE)

    const container = env.document.createElement('span')
    container.setAttribute('data-dsc-model-host', 'true')
    const root = createRoot(container)
    root.render(createElement(ModelPicker, {
      port,
      language: themeLanguageOf(env.document),
      ...(effort === undefined ? {} : { effort }),
      ...(env.host.composerAgentTeam === undefined ? {} : { agentTeam: env.host.composerAgentTeam }),
    }))

    let unmount: (() => void) | null = null
    try {
      unmount = surface.mount(container)
    } catch (error) {
      root.unmount()
      removeStyle()
      throw error
    }
    port.load?.()

    env.cleanup.add(() => {
      unmount?.()
      root.unmount()
      removeStyle()
    })
  },
}
