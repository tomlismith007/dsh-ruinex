import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { ThemeFeature } from '../../activation.ts'
import type { ComposerEffortPort, ComposerEffortSurfacePort } from '../../contracts/composer-effort.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { EffortSlider } from '../../ui/effort/EffortSlider.tsx'

const STYLE = `
.dsc-effort {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  height: var(--dsc-chip-height);
  min-width: 0;
  --dsc-effort-tier-text: var(--dsc-text);
}

/* Tier 0 is the strongest option and reuses the slider's end color; the tiers
   below it step through the light ladder, deepest tiers clamping to cyan. */
.dsc-effort[data-tier="0"] { --dsc-effort-tier-text: var(--dsc-accent); }
.dsc-effort[data-tier="1"] { --dsc-effort-tier-text: var(--dsc-effort-tier-orange); }
.dsc-effort[data-tier="2"] { --dsc-effort-tier-text: var(--dsc-effort-tier-yellow); }
.dsc-effort[data-tier="3"] { --dsc-effort-tier-text: var(--dsc-effort-tier-pink); }
.dsc-effort[data-tier="4"] { --dsc-effort-tier-text: var(--dsc-effort-tier-purple); }
.dsc-effort[data-tier="5"] { --dsc-effort-tier-text: var(--dsc-effort-tier-cyan); }

.dsc-effort-trigger {
  box-sizing: border-box;
  height: var(--dsc-chip-height);
  max-width: 96px;
  overflow: hidden;
  border: 0;
  border-radius: var(--dsc-chip-radius);
  padding: 0 7px;
  background: transparent;
  color: var(--dsc-effort-tier-text);
  font: 500 13px/20px var(--dsc-font-ui);
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.dsc-effort-trigger:hover,
.dsc-effort-trigger[aria-expanded="true"] {
  background: var(--dsc-hover);
}

.dsc-effort-trigger:disabled {
  opacity: 0.55;
  cursor: default;
}

.dsc-effort-trigger:disabled:hover {
  background: transparent;
}

body[data-dsh-deepclaude] [data-dsc-model-host] .dsc-effort-trigger {
  color: var(--dsc-effort-tier-text);
}

.dsc-effort-popover {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  z-index: 2147483647;
  box-sizing: border-box;
  width: min(264px, calc(100vw - 24px));
  padding: 12px 14px 11px;
  border: 1px solid var(--dsc-border);
  border-radius: var(--dsc-popover-radius);
  background: var(--dsc-surface);
  color: var(--dsc-text);
  box-shadow: var(--dsc-shadow-popover);
  font-family: var(--dsc-font-ui);
  transform-origin: bottom right;
  animation: dsc-effort-popover-in 140ms cubic-bezier(0.2, 0, 0, 1);
}

.dsc-effort-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 20px;
}

.dsc-effort-title {
  display: inline-flex;
  min-width: 0;
  align-items: baseline;
  gap: 6px;
  color: var(--dsc-text-secondary);
  font-size: 13px;
  font-weight: 400;
  line-height: 20px;
}

.dsc-effort-value {
  min-width: 0;
  overflow: hidden;
  color: var(--dsc-effort-tier-text);
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 160ms ease;
}

.dsc-effort-help-wrap {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
}

.dsc-effort-help {
  display: grid;
  width: 20px;
  height: 20px;
  margin: 0;
  padding: 2px;
  place-items: center;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsc-text-placeholder);
  cursor: help;
  transition: background-color 120ms ease, color 120ms ease, transform 120ms ease;
}

.dsc-effort-help:hover,
.dsc-effort-help:focus-visible {
  background: var(--dsc-hover);
  color: var(--dsc-text);
}

.dsc-effort-help:active {
  transform: scale(0.96);
}

.dsc-effort-help svg {
  width: 14px;
  height: 14px;
}

.dsc-effort-help-tip {
  position: absolute;
  right: -4px;
  bottom: calc(100% + 6px);
  z-index: 2;
  box-sizing: border-box;
  width: min(220px, calc(100vw - 24px));
  padding: 8px 10px;
  border: 1px solid var(--dsc-border);
  border-radius: 8px;
  background: var(--dsc-surface);
  box-shadow: var(--dsc-shadow-popover);
  color: var(--dsc-text-secondary);
  font-size: 11px;
  font-weight: 400;
  line-height: 16px;
  opacity: 0;
  visibility: hidden;
  transform: translateY(2px);
  pointer-events: none;
  transition: opacity 120ms ease, transform 120ms ease, visibility 120ms ease;
}

.dsc-effort-help-wrap:hover .dsc-effort-help-tip,
.dsc-effort-help-wrap:focus-within .dsc-effort-help-tip {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}

.dsc-effort-axis {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 15px;
  color: var(--dsc-text-placeholder);
  font-size: 11px;
  line-height: 16px;
}

.dsc-effort-track {
  position: relative;
  height: 32px;
  margin-top: 1px;
  border-radius: 10px;
  outline: none;
  cursor: ew-resize;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.dsc-effort-groove,
.dsc-effort-rail {
  position: absolute;
  top: 50%;
  height: 26px;
  margin-top: -13px;
  border-radius: 8px;
}

.dsc-effort-groove {
  left: 0;
  right: 0;
  background: var(--dsc-control);
}

.dsc-effort-rail {
  left: 0;
  right: 0;
  overflow: hidden;
}

.dsc-effort-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 8px 0 0 8px;
  background: color-mix(in srgb, var(--dsc-text) 26%, transparent);
  transition: width 180ms cubic-bezier(0.22, 0.61, 0.36, 1), background-color 160ms ease;
}

.dsc-effort[data-level="max"] .dsc-effort-fill {
  background:
    linear-gradient(
      90deg,
      color-mix(in srgb, var(--dsc-accent) 42%, var(--dsc-control)) 0%,
      color-mix(in srgb, var(--dsc-accent) 78%, var(--dsc-control)) 56%,
      var(--dsc-accent) 100%
    );
}

.dsc-effort-ticks {
  position: absolute;
  inset: 0 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
  transition: opacity 160ms ease;
}

.dsc-effort-tick {
  width: 4px;
  height: 4px;
  flex: none;
  border-radius: 50%;
  background: color-mix(in srgb, var(--dsc-text) 28%, transparent);
  transition: background-color 160ms ease;
}

.dsc-effort[data-level="max"] .dsc-effort-tick {
  background: color-mix(in srgb, var(--dsc-surface) 52%, transparent);
}

.dsc-effort[data-level="max"] .dsc-effort-ticks {
  opacity: 0;
}

.dsc-effort-pixels {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 8px;
  opacity: 0;
  mix-blend-mode: screen;
  pointer-events: none;
  animation: dsc-effort-pixels-in 240ms ease-out forwards;
}

.dsc-effort-travel {
  position: absolute;
  left: 8px;
  right: 8px;
  top: 0;
  bottom: 0;
  pointer-events: none;
}

.dsc-effort-knob {
  position: absolute;
  top: 50%;
  width: 16px;
  height: 30px;
  margin-top: -15px;
  margin-left: -8px;
  border-radius: 5px;
  background: var(--dsc-effort-knob);
  box-shadow:
    0 1px 3px var(--dsc-shadow),
    0 0 0 1px var(--dsc-border-strong);
  transform: scale(1);
  transition:
    left 180ms cubic-bezier(0.22, 0.61, 0.36, 1),
    transform 120ms ease,
    background-color 160ms ease,
    box-shadow 160ms ease;
  will-change: left;
}

.dsc-effort[data-level="max"] .dsc-effort-knob {
  background: color-mix(in srgb, var(--dsc-accent) 16%, var(--dsc-effort-knob));
  box-shadow:
    0 0 10px color-mix(in srgb, var(--dsc-accent) 48%, transparent),
    0 1px 3px var(--dsc-shadow),
    0 0 0 1px color-mix(in srgb, var(--dsc-accent) 35%, var(--dsc-border-strong));
}

.dsc-effort-track[data-dragging] {
  cursor: grabbing;
}

.dsc-effort-track[data-dragging] .dsc-effort-knob {
  transform: scale(1.08);
  transition:
    transform 120ms ease,
    background-color 160ms ease,
    box-shadow 160ms ease;
}

.dsc-effort-track[data-dragging] .dsc-effort-fill {
  transition: background-color 160ms ease;
}

.dsc-effort-track:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 2px;
}

.dsc-effort-help:focus-visible {
  outline: 2px solid var(--dsc-focus);
  outline-offset: 1px;
}

@keyframes dsc-effort-popover-in {
  from {
    opacity: 0;
    transform: translateY(3px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes dsc-effort-pixels-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dsc-effort-trigger,
  .dsc-effort-value,
  .dsc-effort-help,
  .dsc-effort-help-tip,
  .dsc-effort-fill,
  .dsc-effort-tick,
  .dsc-effort-knob {
    transition: none;
  }

  .dsc-effort-popover {
    animation: none;
  }

  .dsc-effort-pixels {
    animation: none;
    opacity: 1;
  }
}
`

export const composerEffortFeature: ThemeFeature = {
  id: 'composer-effort',
  install(env) {
    const port: ComposerEffortPort | undefined = env.host.composerEffort
    const surface: ComposerEffortSurfacePort | undefined = env.host.composerEffortSurface
    if (port === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-effort-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)
    env.cleanup.add(() => style.remove())

    // Some host builds merge effort into the model seat. The model feature
    // renders the control there; this feature only needs to publish the style.
    if (surface === undefined) return

    const container = env.document.createElement('span')
    container.setAttribute('data-dsc-effort-host', 'true')
    const root = createRoot(container)
    root.render(createElement(EffortSlider, { port, language: themeLanguageOf(env.document) }))

    let unmount: (() => void) | null = null
    try {
      unmount = surface.mount(container)
    } catch (error) {
      root.unmount()
      throw error
    }
    port.load?.()

    env.cleanup.add(() => {
      unmount?.()
      root.unmount()
    })
  },
}
