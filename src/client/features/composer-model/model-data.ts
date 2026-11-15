import { MODEL_ACCOUNT_GROUP, MODEL_OFFICIAL_GROUP } from '../../contracts/composer-model.ts'
import type { ModelEntry } from '../../contracts/composer-model.ts'
export { modelGroupName } from '../../shared/model-catalog.ts'

export { MODEL_ACCOUNT_GROUP, MODEL_OFFICIAL_GROUP }

export const MODEL_COPY_ROUTE = '/api/dsh-deepclaude/model-descriptions.json'
export const MODEL_COPY_FALLBACK_LOCALE = 'en'
export const MODEL_DEFAULT_EFFORT_LABEL = 'Default'

export function modelDefaultEffort(model: ModelEntry | undefined): string | undefined {
  return model?.reasoning?.defaultEffort
}

export function releaseTag(provider: string, model: ModelEntry): string | null {
  if (provider !== MODEL_OFFICIAL_GROUP && provider !== MODEL_ACCOUNT_GROUP) return null
  return model.id === 'deepseek-flash' ? '1017' : null
}
