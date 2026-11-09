/**
 * DOM bridge for the New Session composer.
 *
 * Everything here is read-only observation plus replay through the composer's
 * own input surfaces: the text editor (contenteditable) and the file input the
 * host already renders. The theme never writes host session state; it only
 * delivers the same events a person would.
 */

import type { Disposer } from '../../core/cleanup.ts'

/** The host hooks the composer memory rides on. */
export const HERO_PHASE_SELECTOR = '[data-phase="hero"]'
export const SESSION_ATTRIBUTE = 'data-conversation-session'
export const COMPOSER_CARD_SELECTOR = '[data-composer-card]'
export const COMPOSER_INPUT_SELECTOR = '[data-composer-input]'
export const FILE_INPUT_SELECTOR = 'input[type="file"]'

export interface HeroComposer {
  readonly sessionId: string
  readonly card: HTMLElement
  /** The element that owns the card (the InputBar root); chips go before the card here. */
  readonly frame: HTMLElement
  readonly editor: HTMLElement
  readonly fileInput: HTMLInputElement | undefined
}

/**
 * Locate the live New Session composer. Returns undefined when the page is not
 * a hero page (settling/active) or the composer has no session binding yet.
 */
export function findHeroComposer(document: Document): HeroComposer | undefined {
  const root = document.querySelector<HTMLElement>(HERO_PHASE_SELECTOR)
  if (root === null) return undefined
  const body = root.querySelector<HTMLElement>(`[${SESSION_ATTRIBUTE}]`)
  const sessionId = body?.getAttribute(SESSION_ATTRIBUTE) ?? ''
  if (sessionId === '') return undefined
  const card = root.querySelector<HTMLElement>(COMPOSER_CARD_SELECTOR)
  if (card === null) return undefined
  const editor = card.querySelector<HTMLElement>(COMPOSER_INPUT_SELECTOR)
  if (editor === null) return undefined
  const fileInput = card.querySelector<HTMLInputElement>(FILE_INPUT_SELECTOR) ?? undefined
  return {
    sessionId,
    card,
    frame: card.parentElement ?? card,
    editor,
    fileInput,
  }
}

/** Newlines are the one thing contenteditable renders differently per browser. */
export function normalizeDraftText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\s+$/, '')
}

/** Text currently in the composer, without trailing whitespace. */
export function composerText(editor: HTMLElement): string {
  const inner = (editor as HTMLElement & { innerText?: string }).innerText
  const raw = typeof inner === 'string' ? inner : editor.textContent ?? ''
  return normalizeDraftText(raw)
}

/** Whitespace-insensitive containment check: robust across editor re-renders. */
function textLanded(actual: string, expected: string): boolean {
  const wanted = expected.replace(/\s+/g, '')
  if (wanted === '') return true
  return actual.replace(/\s+/g, '').includes(wanted)
}

export async function waitFor(predicate: () => boolean, timeoutMs: number): Promise<boolean> {
  if (predicate()) return true
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    await new Promise(resolve => setTimeout(resolve, 20))
    if (predicate()) return true
  }
  return predicate()
}

/** Files carried by a clipboard or drag payload, read synchronously. */
export function dataTransferFiles(transfer: DataTransfer | null | undefined): File[] {
  if (transfer === null || transfer === undefined) return []
  try {
    return Array.from(transfer.files ?? [])
  } catch {
    return []
  }
}

export function createDataTransfer(document: Document): DataTransfer | undefined {
  const Ctor = document.defaultView?.DataTransfer
  if (Ctor === undefined) return undefined
  try {
    return new Ctor()
  } catch {
    return undefined
  }
}

function createPaste(document: Document, transfer: DataTransfer | undefined): Event | undefined {
  const Ctor = document.defaultView?.ClipboardEvent
  if (Ctor === undefined) return undefined
  try {
    return new Ctor('paste', {
      clipboardData: transfer ?? null,
      bubbles: true,
      cancelable: true,
    })
  } catch {
    return undefined
  }
}

function execInsertText(document: Document, text: string): boolean {
  const command = (document as Document & {
    execCommand?: (commandId: string, showUI?: boolean, value?: string) => boolean
  }).execCommand
  if (typeof command !== 'function') return false
  try {
    return command.call(document, 'insertText', false, text)
  } catch {
    return false
  }
}

/**
 * Replay text into the composer the way a paste would. Prefers a synthetic
 * paste (the host's Lexical handler accepts it), then the browser insert
 * command, and reports whether the editor actually shows the text.
 */
export async function applyComposerText(document: Document, editor: HTMLElement, text: string): Promise<boolean> {
  const expected = normalizeDraftText(text)
  if (expected.trim() === '') return true
  const landed = () => textLanded(composerText(editor), expected)
  if (landed()) return true

  editor.focus()
  const transfer = createDataTransfer(document)
  if (transfer !== undefined) {
    try {
      transfer.setData('text/plain', expected)
    } catch {
      // The transfer still exists; the paste event carries it.
    }
    const event = createPaste(document, transfer)
    if (event !== undefined) {
      try {
        editor.dispatchEvent(event)
      } catch {
        // A rejected synthetic event falls through to the insert command.
      }
      if (await waitFor(landed, 600)) return true
    }
  }

  if (execInsertText(document, expected) && (await waitFor(landed, 400))) return true
  return landed()
}

/**
 * Replay files through the host's hidden file input. Returns false when the
 * input cannot accept a programmatic file list right now.
 */
export function applyComposerFiles(document: Document, input: HTMLInputElement, files: readonly File[]): boolean {
  if (files.length === 0) return true
  if (input.disabled) return false
  const transfer = createDataTransfer(document)
  if (transfer === undefined) return false
  for (const file of files) {
    try {
      transfer.items.add(file)
    } catch {
      return false
    }
  }
  const list = transfer.files
  if (list.length === 0) return false
  try {
    input.files = list
  } catch {
    return false
  }
  if (input.files === null || input.files.length === 0) return false
  const view = document.defaultView
  if (view === null) return false
  input.dispatchEvent(new view.Event('change', { bubbles: true }))
  return true
}

/**
 * Watch the conversation root for the hero phase, session id, and host-driven
 * text restores. One observer; disconnected by the returned disposer.
 */
export function watchComposer(document: Document, onChange: () => void): Disposer {
  const Observer = document.defaultView?.MutationObserver
  if (Observer === undefined) return () => {}
  const observer = new Observer(() => onChange())
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-phase', SESSION_ATTRIBUTE],
  })
  return () => observer.disconnect()
}
