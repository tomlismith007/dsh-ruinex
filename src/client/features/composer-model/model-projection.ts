import { MODEL_ACCOUNT_GROUP, MODEL_OFFICIAL_GROUP } from './model-data.ts'
import type { ModelCurrentEntry, ModelGroup, ModelSelection } from '../../contracts/composer-model.ts'

export function levelOneSections(groups: readonly ModelGroup[], chosen: readonly string[]): ModelGroup[] {
  const nonEmpty = groups.filter(group => group.models.length > 0)
  const lead = nonEmpty.find(group => group.id === MODEL_OFFICIAL_GROUP)
    ?? nonEmpty.find(group => group.id === MODEL_ACCOUNT_GROUP)
    ?? null
  const sections: ModelGroup[] = []
  if (lead !== null) sections.push(lead)
  for (const group of nonEmpty) {
    if (group.id === MODEL_OFFICIAL_GROUP || group.id === lead?.id) continue
    if (chosen.includes(group.id)) sections.push(group)
  }
  return sections.length > 0 ? sections : nonEmpty
}

export function remainingGroups(groups: readonly ModelGroup[], shown: readonly ModelGroup[]) {
  const ids = new Set(shown.map(group => group.id))
  return groups.filter(group => group.models.length > 0 && !ids.has(group.id))
}

export function currentOutside(snapshot: {
  readonly groups: readonly ModelGroup[]
  readonly current: ModelSelection | null
  readonly currentEntry: ModelCurrentEntry | null
}, shown: readonly ModelGroup[]) {
  if (snapshot.current === null || snapshot.currentEntry === null) return null
  return shown.some(group => group.id === snapshot.current?.provider) ? null : snapshot.currentEntry
}

export function matchesModel(group: ModelGroup, model: { readonly id: string, readonly name: string }, query: string) {
  if (query === '') return true
  return `${model.name || model.id} ${model.id} ${group.name || group.id}`.toLocaleLowerCase().includes(query)
}
