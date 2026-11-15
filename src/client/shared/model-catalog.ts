import type { ModelEntry } from '../contracts/composer-model.ts'
import type { ModelOrder } from '../contracts/settings.ts'
import { MODEL_ACCOUNT_GROUP } from '../contracts/composer-model.ts'

export function modelGroupName(id: string, name: string | undefined, zh: boolean): string {
  if (id === MODEL_ACCOUNT_GROUP) return zh ? 'DeepSeek 账号' : 'DeepSeek Account'
  return name === undefined || name.trim() === '' ? id : name
}

export function byModelId(left: ModelEntry, right: ModelEntry) {
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0
}

export function modelComparator(
  order: ModelOrder,
  provider: string,
  rows: readonly string[],
  readBrand: (modelId: unknown, modelName: unknown) => string | null,
) {
  if (order === 'id') return byModelId
  if (order === 'catalog') return () => 0
  const rank = new Map(rows.map((row, at) => [row, at]))
  const place = (model: ModelEntry) => order === 'custom'
    ? rank.get(`${provider}/${model.id}`) ?? Number.MAX_SAFE_INTEGER
    : readBrand(model.id, model.name) === null ? 1 : 0
  return (left: ModelEntry, right: ModelEntry) => place(left) - place(right) || byModelId(left, right)
}

export function orderRowsFor(groups: readonly { readonly id: string, readonly models: readonly ModelEntry[] }[]) {
  return groups.flatMap(group => group.models.map(model => `${group.id}/${model.id}`))
}
