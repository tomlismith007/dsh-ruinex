/**
 * Composer memory runtime.
 *
 * Watches the New Session (hero) composer, snapshots what the user typed or
 * attached into the draft memory, and offers the snapshot back through a chip
 * when the page comes back empty. Text and attachments are replayed through the
 * composer's own input surfaces; the theme never touches host session state.
 */

import { CleanupScope } from '../../core/cleanup.ts'
import type { Disposer } from '../../core/cleanup.ts'
import type { ThemeLogger } from '../../activation.ts'
import { themeLanguageOf } from '../../core/locale.ts'
import { createSurfaceObserver } from '../../compat/surface-observer.ts'
import {
  applyComposerFiles,
  applyComposerText,
  composerText,
  dataTransferFiles,
  findHeroComposer,
  SESSION_ATTRIBUTE,
} from './composer-memory-dom.ts'
import type { HeroComposer } from './composer-memory-dom.ts'
import { chipShowsFallback, chipSignature, createChip, showChipFallback, updateChip } from './chip.ts'
import type { DraftChipModel, DraftChipState } from './chip.ts'
import { INITIAL_DRAFT_STATE, reduceDraft } from './draft-state.ts'
import type { DraftEffect, DraftEvent, DraftOffer, DraftState } from './draft-state.ts'
import { DRAFT_MEMORY_CLEARED_EVENT } from '../../../shared/constants.ts'
import type { DraftFile, DraftMemory } from './store.ts'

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

  let draftState: DraftState = INITIAL_DRAFT_STATE
  let hero: HeroComposer | undefined
  let chip: HTMLElement | undefined
  let signature = ''
  let capturedFiles: DraftFile[] = []
  let operation = 0
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let reconcileTimer: ReturnType<typeof setTimeout> | undefined

  const language = () => (themeLanguageOf(document) === 'zh' ? 'zh' : 'en')

  const error = (message: string, cause: unknown): void => {
    deps.logger?.error(`composer-memory: ${message}`, cause)
  }
  const lifecycle = new CleanupScope(cause => error('teardown failed', cause))
  const control = new AbortController()
  lifecycle.add(() => control.abort())

  const liveSessionId = (): string => findHeroComposer(document)?.sessionId ?? ''

  const removeChip = (): void => {
    if (chip !== undefined) chip.remove()
    chip = undefined
    signature = ''
  }

  const scheduleReconcile = (): void => {
    if (control.signal.aborted) return
    if (reconcileTimer !== undefined) clearTimeout(reconcileTimer)
    reconcileTimer = setTimeout(() => {
      reconcileTimer = undefined
      if (!control.signal.aborted) reconcile()
    }, RECONCILE_DELAY_MS)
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

  const baseFiles = (sessionId: string): readonly DraftFile[] => (
    draftState.stash?.sessionId === sessionId ? draftState.stash.files : []
  )

  const signatureOf = (text: string, files: readonly DraftFile[]): string => JSON.stringify([
    text,
    files.map(file => [file.name, file.size, file.lastModified, file.type]),
  ])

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

  const ageLabel = (elapsed: number): string => {
    const minutes = Math.floor(elapsed / 60_000)
    const zh = language() === 'zh'
    if (minutes < 1) return zh ? '刚刚' : 'just now'
    if (minutes < 60) return zh ? `${minutes} 分钟前` : `${minutes} min ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return zh ? `${hours} 小时前` : `${hours} h ago`
    return zh ? `${Math.floor(hours / 24)} 天前` : `${Math.floor(hours / 24)} d ago`
  }

  const modelFor = (state: DraftChipState, source: DraftOffer['source']): DraftChipModel => {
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
    return {
      state: 'unavailable',
      label: zh ? '恢复草稿' : 'Restore draft',
      meta: message,
      restoreLabel: zh ? '恢复' : 'Restore',
      discardLabel: zh ? '丢弃' : 'Discard',
      copyLabel: zh ? '复制' : 'Copy',
      restoreDisabled: true,
    }
  }

  const renderChip = (): HTMLElement | undefined => {
    if (control.signal.aborted) {
      removeChip()
      return undefined
    }
    const current = hero
    if (current === undefined) {
      removeChip()
      return undefined
    }
    if (chip !== undefined && !chip.isConnected) {
      chip = undefined
      signature = ''
    }
    if (chip !== undefined && chipShowsFallback(chip)) return chip
    if (draftState.status === 'restoring' || draftState.status === 'discarding') {
      removeChip()
      return undefined
    }

    const offer = draftState.offer
    const source = offer?.source ?? draftState.stash
    let model: DraftChipModel | undefined
    if (draftState.notice?.kind === 'attachmentsUnavailable') {
      model = unavailableModel(language() === 'zh' ? '附件暂不可用' : 'Attachments unavailable')
    } else if (offer !== undefined) {
      model = modelFor(offer.kind, offer.source)
    } else if (draftState.notice?.kind === 'fallback' && source !== undefined) {
      model = modelFor('full', source)
    }
    if (model === undefined) {
      removeChip()
      return undefined
    }

    if (chip === undefined) {
      chip = createChip(document, model, {
        onRestore: () => {
          const target = hero
          if (target === undefined) return
          operation += 1
          transact({
            type: 'restoreRequested',
            sessionId: draftState.sessionId,
            generation: draftState.generation,
            token: operation,
            editorEmpty: composerText(target.editor).trim() === '',
          })
        },
        onDiscard: () => {
          operation += 1
          transact({
            type: 'discardRequested',
            sessionId: draftState.sessionId,
            generation: draftState.generation,
            token: operation,
          })
        },
      })
      if (current.card.parentElement === current.frame) current.frame.insertBefore(chip, current.card)
      else current.frame.append(chip)
      signature = chipSignature(model)
      if (draftState.notice?.kind === 'fallback') showFallback(chip, draftState.notice.text)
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
    if (draftState.notice?.kind === 'fallback') showFallback(chip, draftState.notice.text)
    return chip
  }

  const showFallback = (target: HTMLElement, text: string): void => {
    showChipFallback(document, target, {
      text,
      copyLabel: language() === 'zh' ? '复制' : 'Copy',
      onCopy: () => void copyText(text),
    })
  }

  const applyTextEffect = async (effect: Extract<DraftEffect, { type: 'applyText' }>): Promise<void> => {
    const target = findHeroComposer(document)
    let applied = false
    if (target !== undefined && target.sessionId === effect.sessionId) {
      applied = await applyComposerText(document, target.editor, effect.text)
    }
    transact({
      type: 'restoreTextFinished',
      token: effect.token,
      generation: effect.generation,
      liveSessionId: liveSessionId(),
      applied,
    })
  }

  const applyFilesEffect = (effect: Extract<DraftEffect, { type: 'applyFiles' }>): void => {
    const target = findHeroComposer(document)
    const input = target?.fileInput
    const files = effect.files.map(asFile).filter((file): file is File => file !== undefined)
    const applied = target !== undefined
      && target.sessionId === effect.sessionId
      && input !== undefined
      && !input.disabled
      && files.length > 0
      && applyComposerFiles(document, input, files)
    transact({
      type: 'restoreFilesFinished',
      token: effect.token,
      generation: effect.generation,
      liveSessionId: liveSessionId(),
      applied,
    })
  }

  const executeEffect = async (effect: DraftEffect): Promise<void> => {
    if (effect.type === 'loadDrafts') {
      const loaded = await store.read(effect.sessionId)
      const latest = await store.latest()
      const live = findHeroComposer(document)
      transact({
        type: 'draftsLoaded',
        sessionId: effect.sessionId,
        generation: effect.generation,
        stash: loaded,
        latest,
        hasText: live?.sessionId === effect.sessionId && composerText(live.editor).trim() !== '',
        now: now(),
      })
      return
    }
    if (effect.type === 'write') {
      let success = true
      try {
        await store.write(effect.stash)
      } catch (failure) {
        success = false
        error('saving the draft failed', failure)
      }
      if (effect.revision !== undefined && effect.signature !== undefined) {
        transact({
          type: 'saveFinished',
          sessionId: effect.sessionId,
          generation: effect.generation,
          revision: effect.revision,
          success,
          stash: effect.stash,
          signature: effect.signature,
          updatedAt: now(),
        })
        if (success && draftState.save.pending !== undefined && !control.signal.aborted) scheduleSave()
      }
      return
    }
    if (effect.type === 'remove') {
      try {
        await store.remove(effect.sessionId)
      } catch (failure) {
        error('removing the draft failed', failure)
      }
      return
    }
    if (effect.type === 'applyText') {
      await applyTextEffect(effect)
      return
    }
    applyFilesEffect(effect)
  }

  const transact = (event: DraftEvent): readonly DraftEffect[] => {
    const transition = reduceDraft(draftState, event)
    draftState = transition.state
    renderChip()
    for (const effect of transition.effects) void executeEffect(effect)
    return transition.effects
  }

  const scheduleSave = (): void => {
    if (control.signal.aborted) return
    if (saveTimer !== undefined) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      saveTimer = undefined
      if (control.signal.aborted) return
      transact({
        type: 'saveDue',
        sessionId: draftState.sessionId,
        generation: draftState.generation,
      })
    }, SAVE_DELAY_MS)
  }

  const flushSave = (): void => {
    if (saveTimer !== undefined) {
      clearTimeout(saveTimer)
      saveTimer = undefined
    }
    if (draftState.save.pending === undefined || draftState.status === 'restoring') return
    transact({
      type: 'saveDue',
      sessionId: draftState.sessionId,
      generation: draftState.generation,
    })
  }

  const markChanged = (): void => {
    if (control.signal.aborted) return
    const current = hero
    if (current === undefined || current.sessionId !== draftState.sessionId) return
    if (draftState.status === 'restoring') return
    const text = composerText(current.editor)
    const files = mergeFiles(baseFiles(current.sessionId), capturedFiles)
    transact({
      type: 'changed',
      sessionId: current.sessionId,
      generation: draftState.generation,
      snapshot: { text, files },
      signature: signatureOf(text, files),
      updatedAt: now(),
    })
  }

  const enterSession = (next: HeroComposer): void => {
    hero = next
    capturedFiles = []
    if (saveTimer !== undefined) clearTimeout(saveTimer)
    saveTimer = undefined
    transact({
      type: 'sessionChanged',
      sessionId: next.sessionId,
      generation: draftState.generation + 1,
    })
  }

  const activeSessionId = (): string => {
    const body = document.querySelector<HTMLElement>('[data-phase="active"] [data-conversation-session]')
    return body?.getAttribute('data-conversation-session') ?? ''
  }

  const leaveHero = (previous: HeroComposer): void => {
    const text = composerText(previous.editor)
    const files = mergeFiles(baseFiles(previous.sessionId), capturedFiles)
    operation += 1
    transact({
      type: 'leftHero',
      sessionId: draftState.sessionId,
      generation: draftState.generation,
      snapshot: { text, files },
      signature: signatureOf(text, files),
      updatedAt: now(),
      engaged: activeSessionId() === previous.sessionId,
      token: operation,
    })
  }

  const reconcile = (): void => {
    if (control.signal.aborted) return
    const next = findHeroComposer(document)
    if (next === undefined) {
      if (hero !== undefined) {
        const previous = hero
        hero = undefined
        removeChip()
        leaveHero(previous)
      }
      return
    }
    if (hero === undefined || hero.sessionId !== next.sessionId) {
      if (hero !== undefined) {
        const previous = hero
        hero = undefined
        removeChip()
        leaveHero(previous)
      }
      enterSession(next)
      return
    }
    hero = next
    transact({
      type: 'observed',
      sessionId: draftState.sessionId,
      generation: draftState.generation,
      hasText: composerText(next.editor).trim() !== '',
      now: now(),
    })
  }

  const closest = (target: EventTarget | null, selector: string): Element | null => {
    const element = target as Element | null
    if (element === null || typeof element !== 'object' || typeof element.closest !== 'function') return null
    return element.closest(selector)
  }

  const onInput = (event: Event): void => {
    if (control.signal.aborted || draftState.status === 'restoring') return
    if (closest(event.target, '[data-composer-input]') === null) return
    markChanged()
    scheduleSave()
  }

  const onPaste = (event: Event): void => {
    if (control.signal.aborted || draftState.status === 'restoring') return
    const transfer = (event as ClipboardEvent).clipboardData
    if (transfer === null || transfer === undefined) return
    const files = dataTransferFiles(transfer)
    if (files.length === 0) return
    remember(files)
    markChanged()
    scheduleSave()
    scheduleReconcile()
  }

  const onDrop = (event: Event): void => {
    if (control.signal.aborted || draftState.status === 'restoring') return
    const transfer = (event as DragEvent).dataTransfer
    const files = dataTransferFiles(transfer)
    if (files.length === 0) return
    remember(files)
    markChanged()
    scheduleSave()
    scheduleReconcile()
  }

  const asFileInput = (target: EventTarget | null): HTMLInputElement | undefined => {
    const element = target as HTMLInputElement | null
    if (element === null || typeof element !== 'object') return undefined
    return element.tagName === 'INPUT' ? element : undefined
  }

  const onFileChange = (event: Event): void => {
    if (control.signal.aborted || draftState.status === 'restoring') return
    const input = asFileInput(event.target)
    if (input === undefined || input.type !== 'file') return
    const current = hero
    if (current === undefined || current.fileInput !== input || current.sessionId !== draftState.sessionId) return
    const picked = input.files === null ? [] : Array.from(input.files)
    capturedFiles = []
    remember(picked)
    transact({
      type: 'filesReplaced',
      sessionId: draftState.sessionId,
      generation: draftState.generation,
      files: capturedFiles,
    })
    markChanged()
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
    if (saveTimer !== undefined) clearTimeout(saveTimer)
    saveTimer = undefined
    transact({ type: 'cleared' })
    scheduleReconcile()
  }

  const observer = createSurfaceObserver(document, cause => error('observer failed', cause))
  if (observer !== null) {
    lifecycle.add(() => observer.dispose())
    lifecycle.add(observer.subscribe(records => {
      const relevant = records.some(record => record.type === 'childList'
        || (record.type === 'attributes'
          && (record.attributeName === 'data-phase' || record.attributeName === SESSION_ATTRIBUTE)))
      if (relevant) scheduleReconcile()
    }))
  }
  const listen = (type: string, listener: EventListener, capture = true): void => {
    document.addEventListener(type, listener, capture)
    lifecycle.add(() => document.removeEventListener(type, listener, capture))
  }
  listen('input', onInput)
  listen('compositionend', onInput)
  listen('paste', onPaste)
  listen('drop', onDrop)
  listen('change', onFileChange)
  listen('pointerdown', onPointerDown)
  listen('focusout', onFocusOut)
  listen('visibilitychange', onVisibilityChange, false)
  listen(DRAFT_MEMORY_CLEARED_EVENT, onDraftMemoryCleared)
  lifecycle.add(removeChip)
  lifecycle.add(() => {
    if (saveTimer !== undefined) clearTimeout(saveTimer)
    if (reconcileTimer !== undefined) clearTimeout(reconcileTimer)
    saveTimer = undefined
    reconcileTimer = undefined
  })
  scheduleReconcile()

  return () => {
    if (control.signal.aborted) return
    const closing = hero
    const snapshot = closing === undefined
      ? { text: '', files: [] }
      : {
        text: composerText(closing.editor),
        files: mergeFiles(baseFiles(closing.sessionId), capturedFiles),
      }
    control.abort()
    lifecycle.dispose()
    if (closing === undefined || draftState.sessionId === '') return
    operation += 1
    transact({
      type: 'teardownRequested',
      sessionId: draftState.sessionId,
      generation: draftState.generation,
      snapshot,
      signature: signatureOf(snapshot.text, snapshot.files),
      token: operation,
    })
  }
}
