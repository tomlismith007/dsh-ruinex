import { useMemo, useSyncExternalStore } from 'react'
import { observeThemeLanguage } from '../../core/locale.ts'
import type { UsageSource } from './source.ts'
import { UsageHeatmap } from './Heatmap.tsx'

export interface UsageCardProps {
  /** The one poller both the card and the seat share. */
  readonly source: UsageSource
  /** Document whose `<html lang>` the labels follow. */
  readonly document: Document
}

/**
 * The card's live half: the snapshot the poller last published, read alongside
 * the page language, so a language switch relabels the card without a refetch.
 */
export function UsageCard({ source, document }: UsageCardProps) {
  const snapshot = useSyncExternalStore(source.subscribe, source.current, source.current)
  const locale = useMemo(() => observeThemeLanguage(document), [document])
  const language = useSyncExternalStore(locale.subscribe, locale.getSnapshot, locale.getSnapshot)
  /* No waiting shell: the mount layer only renders this card for a snapshot. */
  if (snapshot === null) return null
  return <UsageHeatmap snapshot={snapshot} language={language} now={snapshot.computedAt} />
}
