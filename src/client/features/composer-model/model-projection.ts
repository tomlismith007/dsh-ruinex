import { MODEL_ACCOUNT_GROUP, MODEL_OFFICIAL_GROUP } from './model-data.ts'
import type { ModelGroup } from '../../contracts/composer-model.ts'

/**
 * Project all non-empty host provider groups into one flat list, keeping the
 * official or account DeepSeek group first when present.
 */
export function visibleModelGroups(groups: readonly ModelGroup[]): ModelGroup[] {
  const nonEmpty = groups.filter(group => group.models.length > 0)
  const lead = nonEmpty.find(group => group.id === MODEL_OFFICIAL_GROUP)
    ?? nonEmpty.find(group => group.id === MODEL_ACCOUNT_GROUP)
    ?? null
  if (lead === null) return nonEmpty
  return [lead, ...nonEmpty.filter(group => group.id !== lead.id)]
}
