/**
 * Composer memory runtime.
 *
 * Watches the New Session (hero) composer, snapshots what the user typed or
 * attached into the draft memory, and offers the snapshot back through a chip
 * when the page comes back empty. Text and attachments are replayed through the
 * composer's own input surfaces; the theme never touches host session state.
 */

import type { Disposer } from '../../core/cleanup.ts'
import type { ThemeLogger } from '../../activation.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import {
  applyComposerFiles,
  applyComposerText,
  composerText,
  dataTransferFiles,
  findHeroComposer,
  watchComposer,
} from '../../compat/composer-memory-dom.ts'
import type { HeroComposer } from '../../compat/composer-memory-dom.ts'
import { chipShowsFallback, chipSignature, createChip, showChipFallback, updateChip } from './chip.ts'
import type { DraftChipModel, DraftChipState } from './chip.ts'
import { DRAFT_MEMORY_CLEARED_EVENT } from '../../../shared/constants.ts'
import { DRAFT_TTL_MS } from './store.ts'
import type { DraftFile, DraftMemory, DraftStash } from './store.ts'

const SAVE_DELAY_MS = 250
const RECONCILE_DELAY_MS = 60
const MAX_VISIT_FILES = 8

export interface ComposerMemoryDeps {
  readonly document: Document
  readonly store: DraftMemory
  readonly logger?: ThemeLogger
  readonly now?: () => number
}

export function mountComposerMemory(deps: ComposerMemoryDeps): Disposer {
  const { document, store } = deps
  const now = deps.now ?? (() => Date.now())
  const view = document.defaultView
  if (view === null) return () => {}

  let disposed = false
  let hero: HeroComposer | undefined
  let chip: HTMLElement | undefined
  let signature = ''
  let entryStash: DraftStash | undefined
  let entryLatest: DraftStash | undefined
  let capturedFiles: DraftFile[] = []
  let interacted = false
  let restoring = false
  let notice: string | undefined
  let generation = 0
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let reconcileTimer: ReturnType<typeof setTimeout> | undefined
  let dirty = false
  let lastSavedSessionId = ''
  let lastSavedSignature = ''

  const language = () => (themeLanguageOf(document) === 'zh' ? 'zh' : 'en')

  const error = (message: string, cause: unknown): void => {
    deps.logger?.error(`composer-memory: ${message}`, cause)
  }

  const removeChip = (): void => {
    if (chip === undefined) return
    chip.remove()
    chip = undefined
    signature = ''
  }

  const scheduleReconcile = (): void => {
    if (disposed) return
    if (reconcileTimer !== undefined) clearTimeout(reconcileTimer)
    reconcileTimer = setTimeout(() => {
      reconcileTimer = undefined
      if (!disposed) reconcile()
    }, RECONCILE_DELAY_MS)
  }

  const scheduleSave = (): void => {
    if (disposed) return
    dirty = true
    if (saveTimer !== undefined) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      saveTimer = undefined
      void saveNow()
    }, SAVE_DELAY_MS)
  }

  const flushSave = (): void => {
    const pending = saveTimer !== undefined
    if (!pending && !dirty) return
    if (saveTimer !== undefined) {
      clearTimeout(saveTimer)
      saveTimer = undefined
    }
    void saveNow()
  }

  const mergeFiles = (base: readonly DraftFile[], extra: readonly DraftFile[]): DraftFile[] => {
    const merged: DraftFile[] = []
    for (const file of [...base, ...extra]) {
      if (merged.length >= MAX_VISIT_FILES) break
      if (merged.some(item => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) continue
      merged.push(file)
    }
    return merged
  }

  const remember = (incoming: readonly File[]): void => {
    for (const file of incoming) {
      if (capturedFiles.length >= MAX_VISIT_FILES) break
      if (file.size <= 0) continue
      if (capturedFiles.some(item => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) continue
      capturedFiles.push({
        name: file.name,
        type: file.type,
        lastModified: file.lastModified,
        size: file.size,
        blob: file,
      })
    }
  }

  // The host file input is the authoritative list once it changes: rebuild
  // instead of appending so a removed attachment cannot come back on restore.
  const rebuildFiles = (incoming: readonly File[]): void => {
    capturedFiles = []
    remember(incoming)
    if (entryStash !== undefined) entryStash = { ...entryStash, files: capturedFiles }
  }

  const baseFiles = (sessionId: string): readonly DraftFile[] => (
    entryStash?.sessionId === sessionId ? entryStash.files : []
  )

  const signatureOf = (text: string, files: readonly DraftFile[]): string => JSON.stringify([
    text,
    files.map(file => [file.name, file.size, file.lastModified, file.type]),
  ])

  const persist = async (sessionId: string, text: string, files: readonly DraftFile[]): Promise<boolean> => {
    try {
      if (text.trim() === '' && files.length === 0) {
        await store.remove(sessionId)
        if (!disposed && entryStash?.sessionId === sessionId && hero?.sessionId === sessionId) entryStash = undefined
        return true
      }
      const stash: DraftStash = { sessionId, text, files, updatedAt: now() }
      await store.write(stash)
      return true
    } catch (failure) {
      error('saving the draft failed', failure)
      return false
    }
  }

  const saveNow = async (): Promise<void> => {
    if (disposed || !dirty) return
    const current = hero
    if (current === undefined) return
    const live = findHeroComposer(document)
    if (live === undefined || live.sessionId !== current.sessionId) return
    const text = composerText(live.editor)
    const files = mergeFiles(baseFiles(current.sessionId), capturedFiles)
    const signature = signatureOf(text, files)
    if (current.sessionId === lastSavedSessionId && signature === lastSavedSignature) {
      dirty = false
      return
    }
    dirty = false
    const saved = await persist(current.sessionId, text, files)
    if (saved) {
      lastSavedSessionId = current.sessionId
      lastSavedSignature = signature
    } else {
      dirty = true
    }
  }

  const discard = async (): Promise<void> => {
    const current = hero
    if (current === undefined) return
    const source = offerSource(current.sessionId)
    if (source === undefined) return
    if (source.sessionId === current.sessionId) {
      await store.remove(source.sessionId)
      entryStash = undefined
    } else {
      entryLatest = undefined
    }
    notice = undefined
    interacted = true
    removeChip()
  }

  const offerSource = (sessionId: string): DraftStash | undefined => {
    if (entryStash !== undefined && entryStash.sessionId === sessionId) return entryStash
    if (entryLatest !== undefined) return entryLatest
    return undefined
  }

  const asFile = (file: DraftFile): File | undefined => {
    const Ctor = view.File
    if (Ctor === undefined) return undefined
    try {
      return new Ctor([file.blob], file.name, { type: file.type, lastModified: file.lastModified })
    } catch {
      return undefined
    }
  }

  const copyText = async (text: string): Promise<void> => {
    try {
      await view.navigator.clipboard?.writeText(text)
    } catch {
      // Clipboard access can be denied; the text stays visible in the panel.
    }
  }

  const finishRestore = async (source: DraftStash, sessionId: string): Promise<void> => {
    // A previous session's snapshot stays available there; only the draft of
    // the page we restored into is consumed.
    if (source.sessionId === sessionId) {
      try {
        await store.remove(source.sessionId)
      } catch (failure) {
        error('removing the restored draft failed', failure)
      }
      entryStash = undefined
    }
    entryLatest = undefined
    notice = undefined
    interacted = true
    removeChip()
  }

  const restore = async (source: DraftStash): Promise<void> => {
    const current = hero
    if (current === undefined || disposed) return
    const gen = generation
    restoring = true
    notice = undefined
    try {
      if (source.text.trim() !== '' && composerText(current.editor).trim() === '') {
        const applied = await applyComposerText(document, current.editor, source.text)
        if (disposed || generation !== gen) return
        if (!applied) {
          const existing = chip ?? renderChip()
          if (existing !== undefined) {
            showChipFallback(document, existing, {
              text: source.text,
              copyLabel: language() === 'zh' ? '复制' : 'Copy',
              onCopy: () => void copyText(source.text),
            })
          }
          interacted = true
          scheduleReconcile()
          return
        }
      }
      if (source.files.length > 0) {
        const live = findHeroComposer(document)
        const input = live?.fileInput ?? current.fileInput
        const files = source.files.map(asFile).filter((file): file is File => file !== undefined)
        const available = input !== undefined && !input.disabled && files.length > 0
        if (!available || !applyComposerFiles(document, input as HTMLInputElement, files)) {
          notice = language() === 'zh' ? '附件暂不可用' : 'Attachments unavailable'
          interacted = true
          renderChip()
          scheduleReconcile()
          return
        }
        capturedFiles = mergeFiles(capturedFiles, source.files)
      }
      await finishRestore(source, current.sessionId)
    } finally {
      restoring = false
    }
  }

  const ageLabel = (elapsed: number): string => {
    const minutes = Math.floor(elapsed / 60_000)
    const zh = language() === 'zh'
    if (minutes < 1) return zh ? '刚刚' : 'just now'
    if (minutes < 60) return zh ? `${minutes} 分钟前` : `${minutes} min ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return zh ? `${hours} 小时前` : `${hours} h ago`
    return zh ? `${Math.floor(hours / 24)} 天前` : `${Math.floor(hours / 24)} d ago`
  }

  const modelFor = (state: DraftChipState, source: DraftStash): DraftChipModel => {
    const zh = language() === 'zh'
    const parts: string[] = []
    if (source.text.trim() !== '') parts.push(zh ? '文字' : 'text')
    if (source.files.length > 0) {
      const count = source.files.length
      parts.push(zh ? `${count} 个附件` : `${count} ${count === 1 ? 'attachment' : 'attachments'}`)
    }
    if (state === 'previous') parts.push(ageLabel(now() - source.updatedAt))
    const labels: Record<DraftChipState, string> = {
      full: zh ? '恢复草稿' : 'Restore draft',
      attachments: zh ? '恢复附件' : 'Restore attachments',
      previous: zh ? '恢复上次草稿' : 'Restore last draft',
      unavailable: zh ? '恢复草稿' : 'Restore draft',
    }
    return {
      state,
      label: labels[state],
      meta: parts.join(' · '),
      restoreLabel: zh ? '恢复' : 'Restore',
      discardLabel: zh ? '丢弃' : 'Discard',
      copyLabel: zh ? '复制' : 'Copy',
      restoreDisabled: false,
    }
  }

  const unavailableModel = (message: string): DraftChipModel => {
    const zh = language() === 'zh'
    const labels: Record<DraftChipState, string> = {
      full: zh ? '恢复草稿' : 'Restore draft',
      attachments: zh ? '恢复附件' : 'Restore attachments',
      previous: zh ? '恢复上次草稿' : 'Restore last draft',
      unavailable: zh ? '恢复草稿' : 'Restore draft',
    }
    return {
      state: 'unavailable',
      label: labels.unavailable,
      meta: message,
      restoreLabel: zh ? '恢复' : 'Restore',
      discardLabel: zh ? '丢弃' : 'Discard',
      copyLabel: zh ? '复制' : 'Copy',
      restoreDisabled: true,
    }
  }

  const chipModel = (current: HeroComposer, hasText: boolean): DraftChipModel | undefined => {
    if (notice !== undefined) return unavailableModel(notice)
    if (restoring) return undefined
    if (!interacted && entryStash !== undefined && entryStash.sessionId === current.sessionId) {
      if (entryStash.files.length > 0) return modelFor(hasText ? 'attachments' : 'full', entryStash)
      if (!hasText) return modelFor('full', entryStash)
    }
    if (!interacted && !hasText && entryLatest !== undefined) return modelFor('previous', entryLatest)
    return undefined
  }

  const renderChip = (): HTMLElement | undefined => {
    if (disposed) return undefined
    const current = hero
    if (current === undefined) {
      removeChip()
      return undefined
    }
    if (chip !== undefined && !chip.isConnected) {
      chip = undefined
      signature = ''
    }
    // A copy fallback replaces the offer until the session changes.
    if (chip !== undefined && chipShowsFallback(chip)) return chip
    const hasText = composerText(current.editor).trim() !== ''
    const model = chipModel(current, hasText)
    if (model === undefined) {
      removeChip()
      return undefined
    }
    if (chip === undefined) {
      chip = createChip(document, model, {
        onRestore: () => {
          const source = offerSource(current.sessionId)
          if (source !== undefined) void restore(source)
        },
        onDiscard: () => void discard(),
      })
      if (current.card.parentElement === current.frame) current.frame.insertBefore(chip, current.card)
      else current.frame.append(chip)
      signature = chipSignature(model)
      return chip
    }
    if (!current.frame.contains(chip)) {
      if (current.card.parentElement === current.frame) current.frame.insertBefore(chip, current.card)
      else current.frame.append(chip)
    }
    const nextSignature = chipSignature(model)
    if (nextSignature !== signature) {
      updateChip(chip, model)
      signature = nextSignature
    }
    return chip
  }

  const enterSession = async (next: HeroComposer): Promise<void> => {
    generation += 1
    const gen = generation
    hero = next
    entryStash = undefined
    entryLatest = undefined
    capturedFiles = []
    dirty = false
    if (saveTimer !== undefined) clearTimeout(saveTimer)
    saveTimer = undefined
    interacted = false
    restoring = false
    notice = undefined
    removeChip()
    const loaded = await store.read(next.sessionId)
    if (disposed || generation !== gen) return
    entryStash = loaded
    const latest = await store.latest()
    if (disposed || generation !== gen) return
    entryLatest = latest !== undefined && latest.sessionId !== next.sessionId && now() - latest.updatedAt <= DRAFT_TTL_MS
      ? latest
      : undefined
    scheduleReconcile()
  }

  const activeSessionId = (): string => {
    const body = document.querySelector<HTMLElement>('[data-phase="active"] [data-conversation-session]')
    return body?.getAttribute('data-conversation-session') ?? ''
  }

  const leaveHero = (previous: HeroComposer, text: string, files: readonly DraftFile[]): void => {
    const engaged = activeSessionId() === previous.sessionId
    if (engaged) {
      void store.remove(previous.sessionId)
      return
    }
    void persist(previous.sessionId, text, files)
  }

  const reconcile = (): void => {
    if (disposed) return
    const next = findHeroComposer(document)
    if (next === undefined) {
      if (hero !== undefined) {
        const previous = hero
        const text = composerText(previous.editor)
        const files = mergeFiles(baseFiles(previous.sessionId), capturedFiles)
        hero = undefined
        removeChip()
        leaveHero(previous, text, files)
      }
      return
    }
    if (hero === undefined || hero.sessionId !== next.sessionId) {
      if (hero !== undefined) {
        const previous = hero
        const text = composerText(previous.editor)
        const files = mergeFiles(baseFiles(previous.sessionId), capturedFiles)
        hero = undefined
        removeChip()
        leaveHero(previous, text, files)
      }
      void enterSession(next)
      return
    }
    hero = next
    renderChip()
  }

  const closest = (target: EventTarget | null, selector: string): Element | null => {
    const element = target as Element | null
    if (element === null || typeof element !== 'object' || typeof element.closest !== 'function') return null
    return element.closest(selector)
  }

  const onInput = (event: Event): void => {
    if (disposed || restoring) return
    if (closest(event.target, '[data-composer-input]') === null) return
    interacted = true
    notice = undefined
    scheduleSave()
  }

  const onPaste = (event: Event): void => {
    if (disposed || restoring) return
    const transfer = (event as ClipboardEvent).clipboardData
    if (transfer === null || transfer === undefined) return
    const files = dataTransferFiles(transfer)
    if (files.length === 0) return
    interacted = true
    remember(files)
    scheduleSave()
    scheduleReconcile()
  }

  const onDrop = (event: Event): void => {
    if (disposed || restoring) return
    const transfer = (event as DragEvent).dataTransfer
    const files = dataTransferFiles(transfer)
    if (files.length === 0) return
    interacted = true
    remember(files)
    scheduleSave()
    scheduleReconcile()
  }

  const asFileInput = (target: EventTarget | null): HTMLInputElement | undefined => {
    const element = target as HTMLInputElement | null
    if (element === null || typeof element !== 'object') return undefined
    return element.tagName === 'INPUT' ? element : undefined
  }

  const onFileChange = (event: Event): void => {
    if (disposed || restoring) return
    const input = asFileInput(event.target)
    if (input === undefined || input.type !== 'file') return
    const current = hero
    if (current === undefined || current.fileInput !== input) return
    const picked = input.files === null ? [] : Array.from(input.files)
    interacted = true
    rebuildFiles(picked)
    scheduleSave()
    scheduleReconcile()
  }

  const onPointerDown = (): void => {
    flushSave()
  }

  const onFocusOut = (event: Event): void => {
    if (closest(event.target, '[data-composer-input]') === null) return
    flushSave()
  }

  const onVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') flushSave()
  }

  const onDraftMemoryCleared = (): void => {
    entryStash = undefined
    entryLatest = undefined
    notice = undefined
    if (saveTimer !== undefined) clearTimeout(saveTimer)
    saveTimer = undefined
    dirty = false
    lastSavedSessionId = ''
    lastSavedSignature = ''
    removeChip()
    scheduleReconcile()
  }

  const stopWatching = watchComposer(document, scheduleReconcile)
  document.addEventListener('input', onInput, true)
  document.addEventListener('compositionend', onInput, true)
  document.addEventListener('paste', onPaste, true)
  document.addEventListener('drop', onDrop, true)
  document.addEventListener('change', onFileChange, true)
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('focusout', onFocusOut, true)
  document.addEventListener('visibilitychange', onVisibilityChange)
  document.addEventListener(DRAFT_MEMORY_CLEARED_EVENT, onDraftMemoryCleared)
  scheduleReconcile()

  return () => {
    const closing = hero
    const closingText = closing === undefined ? '' : composerText(closing.editor)
    const closingFiles = closing === undefined ? [] : mergeFiles(baseFiles(closing.sessionId), capturedFiles)
    const closingDirty = dirty

    disposed = true
    if (saveTimer !== undefined) clearTimeout(saveTimer)
    if (reconcileTimer !== undefined) clearTimeout(reconcileTimer)
    saveTimer = undefined
    reconcileTimer = undefined
    stopWatching()
    document.removeEventListener('input', onInput, true)
    document.removeEventListener('compositionend', onInput, true)
    document.removeEventListener('paste', onPaste, true)
    document.removeEventListener('drop', onDrop, true)
    document.removeEventListener('change', onFileChange, true)
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('focusout', onFocusOut, true)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    document.removeEventListener(DRAFT_MEMORY_CLEARED_EVENT, onDraftMemoryCleared)
    removeChip()

    if (closing !== undefined) {
      void (async () => {
        if (closingDirty) await persist(closing.sessionId, closingText, closingFiles)
        try {
          await store.remove(closing.sessionId)
        } catch (failure) {
          error('removing the draft on teardown failed', failure)
        }
      })()
    }
  }
}
