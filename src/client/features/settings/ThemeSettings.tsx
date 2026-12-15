import { Fragment, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { FEATURE_GROUPS, FEATURE_TOGGLES } from '../../contracts/settings.ts'
import { observeThemeLanguage } from '../../core/locale.ts'
import { clearDraftMemory, readDraftMemorySummary } from '../../core/draft-memory.ts'
import type { DraftMemorySummary } from '../../core/draft-memory.ts'
import { DRAFT_MEMORY_CLEARED_EVENT } from '../../../shared/constants.ts'
import type { SettingsPort, SettingsSnapshot } from '../../contracts/settings.ts'
import { Row, Toggle } from '../../ui/controls.tsx'
import type { ComposerModelPort } from '../../contracts/composer-model.ts'
import { ModelSettings } from './ModelSettings.tsx'

export interface DraftMemorySettingsPort {
  readSummary(): Promise<DraftMemorySummary | undefined>
  clear(): Promise<boolean>
}

export interface ThemeSettingsProps {
  readonly port: SettingsPort
  readonly document: Document
  readonly draftMemory?: DraftMemorySettingsPort
  readonly model?: ComposerModelPort
}

type DraftSummaryState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly count: number }
  | { readonly status: 'unavailable' }

type DraftActionState = 'idle' | 'confirming' | 'clearing' | 'cleared' | 'failed'

export function ThemeSettings({ port, document, draftMemory, model }: ThemeSettingsProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const transaction = useSyncExternalStore(port.subscribe, port.getTransaction, port.getTransaction)
  const locale = useMemo(() => observeThemeLanguage(document), [document])
  const language = useSyncExternalStore(locale.subscribe, locale.getSnapshot, locale.getSnapshot)
  const zh = language === 'zh'
  const copy = zh ? {
    section: 'DeepClaude 主题设置',
    title: 'DeepClaude',
    enabled: '启用主题',
    active: '已启用',
    inactive: '已暂停',
    draftLabel: '本机草稿',
    draftChecking: '检查中…',
    draftUnavailable: '不可用',
    draftNone: '无草稿',
    draftCount: (count: number) => `${count} 份`,
    clearDrafts: '清除…',
    confirmClearWithCount: (count: number) => `清除 ${count} 份`,
    confirmTitle: '清除全部本机草稿？',
    cancel: '取消',
    retryClear: '重试',
    clearing: '清除中…',
    draftsCleared: '已清除',
    draftsFailed: '清除失败，请重试',
    saveFailed: '保存失败，已还原。',
    saveDiverged: '保存失败，部分值未能还原。',
    hostLabel: '宿主',
    themeLabel: '主题',
    featuresLabel: '功能开关',
  } : {
    section: 'DeepClaude theme settings',
    title: 'DeepClaude',
    enabled: 'Enable theme',
    active: 'Active',
    inactive: 'Paused',
    draftLabel: 'Drafts on this device',
    draftChecking: 'Checking…',
    draftUnavailable: 'Unavailable',
    draftNone: 'None',
    draftCount: (count: number) => `${count} draft${count === 1 ? '' : 's'}`,
    clearDrafts: 'Clear…',
    confirmClearWithCount: (count: number) => `Clear ${count}`,
    confirmTitle: 'Clear all drafts on this device?',
    cancel: 'Cancel',
    retryClear: 'Retry',
    clearing: 'Clearing…',
    draftsCleared: 'Cleared',
    draftsFailed: 'Clear failed. Try again.',
    saveFailed: 'Save failed; the previous value is still in effect.',
    saveDiverged: 'Save failed; some values could not be restored.',
    hostLabel: 'Host',
    themeLabel: 'Theme',
    featuresLabel: 'Features',
  }

  const sections = FEATURE_GROUPS.map(group => ({
    group,
    toggles: FEATURE_TOGGLES.filter(toggle => toggle.group === group.id),
  }))
  const [draftSummary, setDraftSummary] = useState<DraftSummaryState>({ status: 'loading' })
  const [draftAction, setDraftAction] = useState<DraftActionState>('idle')
  const divergence: string[] = []

  if (transaction.status === 'diverged') {
    const pair = (label: string, hostValue: string, portValue: string) => {
      if (hostValue !== portValue) divergence.push(`${label}: ${copy.hostLabel} ${hostValue} · ${copy.themeLabel} ${portValue}`)
    }
    pair(copy.enabled, transaction.host.enabled ? copy.active : copy.inactive, transaction.port.enabled ? copy.active : copy.inactive)
    const featureIds = new Set([...Object.keys(transaction.host.features), ...Object.keys(transaction.port.features)])
    if ([...featureIds].some(id => transaction.host.features[id] !== transaction.port.features[id])) {
      const enabled = (features: Readonly<Record<string, boolean>>) =>
        Object.keys(features).filter(id => features[id] === true).sort().join(', ') || '—'
      divergence.push(`${copy.featuresLabel}: ${copy.hostLabel} ${enabled(transaction.host.features)} · ${copy.themeLabel} ${enabled(transaction.port.features)}`)
    }
  }

  const draftMemoryPort = useMemo<DraftMemorySettingsPort>(() => draftMemory ?? {
    readSummary: () => readDraftMemorySummary(document.defaultView?.indexedDB),
    clear: () => clearDraftMemory(document.defaultView?.indexedDB),
  }, [document, draftMemory])

  useEffect(() => {
    let live = true
    const read = async () => {
      const summary = await draftMemoryPort.readSummary().catch(() => undefined)
      if (!live) return
      setDraftSummary(summary === undefined
        ? { status: 'unavailable' }
        : { status: 'ready', count: summary.count })
    }
    void read()
    const onCleared = () => { void read() }
    document.addEventListener(DRAFT_MEMORY_CLEARED_EVENT, onCleared)
    return () => {
      live = false
      document.removeEventListener(DRAFT_MEMORY_CLEARED_EVENT, onCleared)
    }
  }, [document, draftMemoryPort])

  useEffect(() => {
    if (draftAction !== 'cleared') return
    const timer = window.setTimeout(() => setDraftAction('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [draftAction])

  const persist = (patch: Partial<SettingsSnapshot>) => {
    void port.write(patch).catch(() => undefined)
  }

  const clearDrafts = async () => {
    if (draftSummary.status !== 'ready' || draftSummary.count === 0) return
    setDraftAction('clearing')
    try {
      const cleared = await draftMemoryPort.clear()
      if (!cleared) {
        setDraftAction('failed')
        return
      }
      const CustomEventType = document.defaultView?.CustomEvent ?? CustomEvent
      document.dispatchEvent(new CustomEventType(DRAFT_MEMORY_CLEARED_EVENT))
      setDraftSummary({ status: 'ready', count: 0 })
      setDraftAction('cleared')
    } catch {
      setDraftAction('failed')
    }
  }

  const draftCount = draftSummary.status === 'ready' ? draftSummary.count : 0
  const draftMeta = draftAction === 'cleared'
    ? copy.draftsCleared
    : draftAction === 'clearing'
      ? copy.clearing
      : draftAction === 'failed'
        ? copy.draftsFailed
        : draftAction === 'confirming'
          ? copy.confirmTitle
        : draftSummary.status === 'loading'
          ? copy.draftChecking
          : draftSummary.status === 'unavailable'
            ? copy.draftUnavailable
            : draftCount === 0
              ? copy.draftNone
              : copy.draftCount(draftCount)

  const draftRow = (
    <Row id="dsc-clear-drafts" label={copy.draftLabel} className="dsc-settings-draft-row">
      <div
        className="dsc-settings-draft"
        aria-busy={draftAction === 'clearing' ? 'true' : undefined}
      >
        <span
          className="dsc-settings-draft-meta"
          role={draftAction === 'failed' ? 'alert' : 'status'}
          aria-live={draftAction === 'failed' ? 'assertive' : 'polite'}
        >
          {draftMeta}
        </span>
        {draftAction === 'idle' && draftSummary.status === 'ready' && draftCount > 0 ? (
          <button
            type="button"
            className="dsc-settings-text-button dsc-settings-button-danger"
            id="dsc-clear-drafts"
            aria-label={`${copy.clearDrafts} ${copy.draftLabel}`}
            onClick={() => setDraftAction('confirming')}
          >
            {copy.clearDrafts}
          </button>
        ) : null}
        {draftAction === 'confirming' && draftSummary.status === 'ready' && draftCount > 0 ? (
          <div className="dsc-settings-confirm" role="group" aria-label={copy.confirmTitle}>
            <button
              type="button"
              className="dsc-settings-action-button"
              onClick={() => setDraftAction('idle')}
            >
              {copy.cancel}
            </button>
            <button
              type="button"
              className="dsc-settings-action-button dsc-settings-action-danger"
              id="dsc-clear-drafts"
              aria-label={`${copy.confirmTitle} ${copy.confirmClearWithCount(draftCount)}`}
              onClick={() => void clearDrafts()}
            >
              {copy.confirmClearWithCount(draftCount)}
            </button>
          </div>
        ) : null}
        {draftAction === 'failed' ? (
          <button
            type="button"
            className="dsc-settings-text-button dsc-settings-button-danger"
            onClick={() => void clearDrafts()}
          >
            {copy.retryClear}
          </button>
        ) : null}
      </div>
    </Row>
  )

  return (
    <section className="dsc-settings" data-dsc-settings aria-label={copy.section}>
      <header className="dsc-settings-header">
        <h1 className="dsc-settings-title">{copy.title}</h1>
        <div className="dsc-settings-master" data-dsc-settings-master>
          <span className="dsc-settings-master-copy">
            <span className="dsc-settings-master-label">{copy.enabled}</span>
            <span className="dsc-settings-master-state" role="status" aria-live="polite">
              {snapshot.enabled ? copy.active : copy.inactive}
            </span>
          </span>
          <Toggle
            id="dsc-enabled"
            label={copy.enabled}
            checked={snapshot.enabled}
            onChange={enabled => persist({ enabled })}
          />
        </div>
      </header>

      {transaction.status === 'rolledBack' || transaction.status === 'diverged' ? (
        <div className="dsc-settings-error" role="alert">
          {transaction.status === 'diverged' ? copy.saveDiverged : copy.saveFailed}
          {transaction.status === 'diverged' && divergence.length > 0 ? <div>{divergence.join(' · ')}</div> : null}
        </div>
      ) : null}

      <div className="dsc-settings-sections">
        {sections.map(section => (
          <section
            className="dsc-settings-section"
            id={`dsc-section-${section.group.id}`}
            data-group={section.group.id}
            key={section.group.id}
          >
            <h2 className="dsc-settings-group-title">{zh ? section.group.labelZh : section.group.label}</h2>
            <div className="dsc-settings-list">
              {section.toggles.map(toggle => {
                const label = zh ? toggle.labelZh : toggle.label
                const on = snapshot.features[toggle.id] !== false
                return (
                  <Fragment key={toggle.id}>
                    <Row
                      id={`dsc-feature-${toggle.id}`}
                      label={label}
                      onActivate={() => persist({
                        features: { ...snapshot.features, [toggle.id]: !on },
                      })}
                    >
                      <Toggle
                        id={`dsc-feature-${toggle.id}`}
                        label={label}
                        checked={on}
                        onChange={checked => persist({
                          features: { ...snapshot.features, [toggle.id]: checked },
                        })}
                      />
                    </Row>
                    {toggle.id === 'composer-model' && on ? (
                      <ModelSettings
                        port={port}
                        snapshot={snapshot}
                        document={document}
                        zh={zh}
                        {...(model === undefined ? {} : { model })}
                      />
                    ) : null}
                  </Fragment>
                )
              })}
              {section.group.id === 'data' ? draftRow : null}
            </div>
          </section>
        ))}
      </div>
    </section>
  )
}
