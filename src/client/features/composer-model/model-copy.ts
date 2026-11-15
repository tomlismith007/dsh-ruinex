import { BRAND_LOCKUPS } from './brand-assets.ts'
import { MODEL_COPY_FALLBACK_LOCALE, MODEL_COPY_ROUTE } from './model-data.ts'
import type { ModelEntry } from '../../contracts/composer-model.ts'

export type CopyPair = Readonly<Record<string, string>>

interface CopyRule {
  readonly re: RegExp
  readonly text?: CopyPair
}

interface BrandRule {
  readonly re: RegExp
  readonly brand: string
}

export interface ModelCopyIndex {
  readonly fallback: string
  readonly families: readonly CopyRule[]
  readonly tiers: readonly CopyRule[]
  readonly brandRules: readonly BrandRule[]
}

export interface BrandMatch {
  readonly id: string
  readonly svg: string
  readonly word: string
  readonly at: number
}

let index: ModelCopyIndex | null = null
let version = 0
let requested = false
let controller: AbortController | null = null
let consumers = 0
const listeners = new Set<() => void>()

function notify() {
  version += 1
  for (const listener of listeners) listener()
}

function textOf(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function table(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {}
}

function compileRules(value: unknown, withText: boolean): CopyRule[] {
  if (!Array.isArray(value)) return []
  const rules: CopyRule[] = []
  for (const item of value) {
    const rule = table(item)
    if (typeof rule.match !== 'string') continue
    try {
      rules.push({
        re: new RegExp(rule.match, 'i'),
        ...(withText && rule.text !== null && typeof rule.text === 'object'
          ? { text: Object.fromEntries(Object.entries(table(rule.text)).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) }
          : {}),
      })
    } catch {
      // The build validates the shipped copy; a malformed remote document loses the rule, not the picker.
    }
  }
  return rules
}

export function indexModelCopy(value: unknown): ModelCopyIndex | null {
  const document = table(value)
  if (document.version !== 1) return null
  const brands = table(document.brands)
  const rules: BrandRule[] = []
  if (Array.isArray(brands.models)) {
    for (const item of brands.models) {
      const rule = table(item)
      if (typeof rule.match !== 'string' || typeof rule.brand !== 'string') continue
      try {
        rules.push({ re: new RegExp(rule.match, 'i'), brand: rule.brand })
      } catch {
        // Same boundary as the copy rules above.
      }
    }
  }
  return {
    fallback: typeof document.fallback === 'string' && document.fallback !== ''
      ? document.fallback
      : MODEL_COPY_FALLBACK_LOCALE,
    families: compileRules(document.families, true),
    tiers: compileRules(document.tiers, true),
    brandRules: rules,
  }
}

export function modelCopyVersion() {
  return version
}

export function currentModelCopy() {
  return index
}

export function subscribeModelCopy(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function adopt(value: unknown): boolean {
  const next = indexModelCopy(value)
  if (next === null) return false
  index = next
  notify()
  return true
}

export function loadModelCopy() {
  if (index !== null || requested) return
  requested = true
  const fetchValue = globalThis.fetch
  if (typeof fetchValue !== 'function') {
    requested = false
    return
  }
  controller = new AbortController()
  const activeController = controller
  const route = new URL(MODEL_COPY_ROUTE, globalThis.location?.href ?? 'http://localhost/').toString()
  void fetchValue(route, {
    credentials: 'same-origin',
    headers: { accept: 'application/json' },
    signal: activeController.signal,
  }).then(async response => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json() as Promise<unknown>
  }).then(value => {
    if (controller !== activeController) return
    if (!adopt(value)) requested = false
  }, () => {
    if (controller === activeController) requested = false
  }).finally(() => {
    if (controller === activeController) controller = null
  })
}

export function stopModelCopy() {
  consumers = 0
  controller?.abort()
  controller = null
  requested = false
  index = null
  version += 1
}

export function retainModelCopy() {
  consumers += 1
  loadModelCopy()
  let active = true
  return () => {
    if (!active) return
    active = false
    consumers = Math.max(0, consumers - 1)
    if (consumers === 0) stopModelCopy()
  }
}

export function modelIdentity(modelId: unknown, modelName: unknown): string[] {
  const id = textOf(modelId).toLowerCase()
  const name = textOf(modelName).toLowerCase()
  return name === '' || name === id ? [id] : [id, name]
}

function claimedBy<T extends { re: RegExp }>(rules: readonly T[], candidates: readonly string[]) {
  for (const candidate of candidates) {
    for (const rule of rules) {
      if (rule.re.test(candidate)) return rule
    }
  }
  return null
}

export function resolveModelCopy(
  copy: ModelCopyIndex | null,
  groupId: string,
  modelId: unknown,
  modelName: unknown,
): CopyPair | null {
  if (copy === null) return null
  const identity = modelIdentity(modelId, modelName)
  const id = identity[0] ?? ''
  const aliases = identity.slice(1)
  const provider = groupId.toLowerCase()
  const family = claimedBy(copy.families, provider === '' ? [id, ...aliases] : [id, `${provider}/${id}`, ...aliases])
  if (family !== null) return family.text ?? null
  const tier = claimedBy(copy.tiers, [id, ...aliases])
  return tier?.text ?? null
}

export function resolveModelBrand(copy: ModelCopyIndex | null, modelId: unknown, modelName: unknown) {
  if (copy === null) return null
  return claimedBy(copy.brandRules, modelIdentity(modelId, modelName))?.brand ?? null
}

export function modelDescription(copy: ModelCopyIndex | null, groupId: string, model: ModelEntry, language: string) {
  const pair = resolveModelCopy(copy, groupId, model.id, model.name)
  const localized = pair?.[language] ?? pair?.[copy?.fallback ?? MODEL_COPY_FALLBACK_LOCALE]
  if (localized !== undefined && localized !== '') return localized
  return model.description ?? ''
}

export function modelBrand(modelId: unknown, modelName: unknown) {
  return resolveModelBrand(index, modelId, modelName)
}

export function brandMatch(brand: string | null, name: string): BrandMatch | null {
  if (brand === null) return null
  const lockup = BRAND_LOCKUPS[brand]
  if (lockup === undefined) return null
  const at = name.toLowerCase().indexOf(lockup.word.toLowerCase())
  return { id: brand, svg: lockup.svg, word: lockup.word, at }
}

export function normalizeModelId(value: unknown) {
  return textOf(value).toLowerCase().replace(/[^a-z0-9]/g, '')
}
