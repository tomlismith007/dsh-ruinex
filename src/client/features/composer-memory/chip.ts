/**
 * The restore chip and its copy fallback.
 *
 * The chip is pure presentation: the runtime owns all state and calls back
 * through the handlers. Keeping the DOM here lets the visual tests and the
 * settings page share one shape.
 */

export const CHIP_ATTRIBUTE = 'data-dsc-draft-memory'

export type DraftChipState = 'full' | 'attachments' | 'previous' | 'unavailable'

export interface DraftChipModel {
  readonly state: DraftChipState
  readonly label: string
  readonly meta: string
  readonly restoreLabel: string
  readonly discardLabel: string
  readonly copyLabel: string
  readonly restoreDisabled: boolean
}

export interface DraftChipHandlers {
  readonly onRestore: () => void
  readonly onDiscard: () => void
}

interface ChipPart {
  readonly chip: HTMLElement
  readonly label: HTMLElement
  readonly meta: HTMLElement
  readonly restore: HTMLButtonElement
  readonly discard: HTMLButtonElement
}

const parts = new WeakMap<HTMLElement, ChipPart>()

function button(document: Document, className: string, action: string, label: string): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = className
  element.setAttribute('data-dsc-draft-action', action)
  element.textContent = label
  return element
}

function applyModel(part: ChipPart, model: DraftChipModel): void {
  part.chip.setAttribute('data-state', model.state)
  part.label.textContent = model.label
  part.meta.textContent = model.meta
  part.restore.textContent = model.restoreLabel
  part.restore.disabled = model.restoreDisabled
  if (model.restoreDisabled) part.restore.setAttribute('aria-disabled', 'true')
  else part.restore.removeAttribute('aria-disabled')
  part.discard.textContent = model.discardLabel
}

function build(document: Document, model: DraftChipModel, handlers: DraftChipHandlers, className: string): ChipPart {
  const chip = document.createElement('div')
  chip.className = className
  chip.setAttribute(CHIP_ATTRIBUTE, '')
  chip.setAttribute('role', 'group')

  const text = document.createElement('span')
  text.className = 'dsc-draft-chip-text'
  const label = document.createElement('span')
  label.className = 'dsc-draft-chip-label'
  const meta = document.createElement('span')
  meta.className = 'dsc-draft-chip-meta'
  text.append(label, meta)

  const actions = document.createElement('span')
  actions.className = 'dsc-draft-chip-actions'
  const restore = button(document, 'dsc-draft-chip-button dsc-draft-chip-restore', 'restore', model.restoreLabel)
  const discard = button(document, 'dsc-draft-chip-button dsc-draft-chip-discard', 'discard', model.discardLabel)
  restore.addEventListener('click', event => {
    event.preventDefault()
    event.stopPropagation()
    handlers.onRestore()
  })
  discard.addEventListener('click', event => {
    event.preventDefault()
    event.stopPropagation()
    handlers.onDiscard()
  })
  actions.append(restore, discard)
  chip.append(text, actions)

  const part: ChipPart = { chip, label, meta, restore, discard }
  parts.set(chip, part)
  applyModel(part, model)
  return part
}

export function createChip(document: Document, model: DraftChipModel, handlers: DraftChipHandlers): HTMLElement {
  return build(document, model, handlers, 'dsc-draft-chip').chip
}

export function updateChip(chip: HTMLElement, model: DraftChipModel): void {
  const part = parts.get(chip)
  if (part === undefined) return
  applyModel(part, model)
}

/** Stable identity so reconciliation only touches the DOM when it changed. */
export function chipSignature(model: DraftChipModel): string {
  return [
    model.state,
    model.label,
    model.meta,
    model.restoreLabel,
    model.discardLabel,
    model.restoreDisabled ? '1' : '0',
  ].join('\u0001')
}

/**
 * When replaying text fails, show the draft verbatim with a copy button. The
 * stash stays put so nothing is lost; the user can still copy it out.
 */
export function showChipFallback(
  document: Document,
  chip: HTMLElement,
  options: { readonly text: string; readonly copyLabel: string; readonly onCopy: () => void },
): void {
  if (chip.querySelector('[data-dsc-draft-fallback]') !== null) return
  chip.setAttribute('data-state', 'fallback')
  const fallback = document.createElement('div')
  fallback.className = 'dsc-draft-chip-fallback'
  fallback.setAttribute('data-dsc-draft-fallback', '')
  const pre = document.createElement('pre')
  pre.className = 'dsc-draft-chip-pre'
  pre.textContent = options.text
  const copy = button(document, 'dsc-draft-chip-button dsc-draft-chip-copy', 'copy', options.copyLabel)
  copy.addEventListener('click', event => {
    event.preventDefault()
    event.stopPropagation()
    options.onCopy()
  })
  fallback.append(pre, copy)
  chip.append(fallback)
}

export function chipShowsFallback(chip: HTMLElement): boolean {
  return chip.querySelector('[data-dsc-draft-fallback]') !== null
}
