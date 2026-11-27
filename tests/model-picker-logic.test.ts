import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { ModelGroup } from '../src/client/contracts/composer-model.ts'
import { MODEL_ACCOUNT_GROUP, MODEL_OFFICIAL_GROUP } from '../src/client/contracts/composer-model.ts'
import { levelOneSections, remainingGroups } from '../src/client/features/composer-model/model-projection.ts'
import { modelComparator } from '../src/client/features/composer-model/model-order.ts'
import {
  indexModelCopy,
  modelDescription,
  resolveModelBrand,
  resolveModelCopy,
} from '../src/client/features/composer-model/model-copy.ts'
import { ANONYMOUS_MODEL_MARK, BRAND_LOCKUPS } from '../src/client/features/composer-model/brand-assets.ts'
import { releaseTag } from '../src/client/features/composer-model/model-data.ts'
import { currentRate, formatCountdown } from '../src/client/features/composer-model/rate-schedule.ts'
import { matchProfile } from '../src/client/features/composer-model/rate-match.ts'
import type { RateProfile } from '../src/shared/peakrate.ts'

function group(id: string, models = 1): ModelGroup {
  return {
    id,
    name: id,
    models: Array.from({ length: models }, (_, index) => ({
      id: `${id}-${index}`,
      name: `${id} ${index}`,
    })),
  }
}

test('the first level keeps the official route first and quick providers in catalog order', () => {
  const groups = [group(MODEL_ACCOUNT_GROUP), group(MODEL_OFFICIAL_GROUP), group('zai')]
  assert.deepEqual(levelOneSections(groups, ['zai']).map(item => item.id), [MODEL_OFFICIAL_GROUP, 'zai'])
  assert.deepEqual(levelOneSections([group(MODEL_ACCOUNT_GROUP), group('zai')], ['zai']).map(item => item.id), [MODEL_ACCOUNT_GROUP, 'zai'])
  assert.deepEqual(levelOneSections([group(MODEL_ACCOUNT_GROUP), group('zai')], []).map(item => item.id), [MODEL_ACCOUNT_GROUP])
})

test('remaining groups never repeat a provider already on the first level', () => {
  const groups = [group('deepseek-official'), group('zai', 2), group('ocg')]
  const first = levelOneSections(groups, ['zai'])
  assert.deepEqual(remainingGroups(groups, first).map(item => item.id), ['ocg'])
})

test('the four model ordering modes follow their contracts', () => {
  const rows = [
    { id: 'unknown-b', name: 'Unknown B' },
    { id: 'known-b', name: 'Known B' },
    { id: 'unknown-a', name: 'Unknown A' },
    { id: 'known-a', name: 'Known A' },
  ]
  const brand = (id: unknown) => String(id).startsWith('known-') ? 'known' : null
  const ids = (order: 'id' | 'brand' | 'catalog' | 'custom', custom: string[] = []) => rows
    .slice()
    .sort(modelComparator(order, 'provider', custom, brand))
    .map(item => item.id)
  assert.deepEqual(ids('id'), ['known-a', 'known-b', 'unknown-a', 'unknown-b'])
  assert.deepEqual(ids('brand'), ['known-a', 'known-b', 'unknown-a', 'unknown-b'])
  assert.deepEqual(ids('catalog'), rows.map(item => item.id))
  assert.deepEqual(ids('custom', ['provider/unknown-b', 'provider/known-b']), ['unknown-b', 'known-b', 'known-a', 'unknown-a'])
})

test('model copy falls back from family to tier to host description', () => {
  const copy = indexModelCopy({
    version: 1,
    fallback: 'en',
    brands: { models: [{ match: 'deepseek', brand: 'deepseek' }] },
    families: [{
      match: 'deepseek.*flash',
      text: { zh: '快速模型', en: 'Fast model' },
    }],
    tiers: [{
      match: 'deepseek',
      text: { zh: 'DeepSeek', en: 'DeepSeek' },
    }],
  })
  assert.ok(copy)
  assert.equal(resolveModelCopy(copy, 'gateway', 'alias', 'DeepSeek Flash')?.en, 'Fast model')
  assert.equal(modelDescription(copy, 'gateway', {
    id: 'alias',
    name: 'DeepSeek Flash',
  }, 'en'), 'Fast model')
  assert.equal(modelDescription(copy, 'gateway', {
    id: 'other',
    name: 'Other',
    description: 'Host line',
  }, 'en'), 'Host line')
})

test('the vendored brand lockups are present and usable', () => {
  assert.ok(Object.keys(BRAND_LOCKUPS).length >= 28)
  assert.match(BRAND_LOCKUPS.deepseek?.svg ?? '', /^<svg/)
  assert.ok((BRAND_LOCKUPS.deepseek?.word.length ?? 0) > 0)
})

test('the official Flash release tag is tied to the host model id', () => {
  const flash = { id: 'deepseek-flash', name: 'DeepSeek V4.1 Flash' }
  assert.equal(releaseTag(MODEL_OFFICIAL_GROUP, flash), '1017')
  assert.equal(releaseTag(MODEL_ACCOUNT_GROUP, flash), '1017')
  assert.equal(releaseTag('magpie', flash), null)
})

test('rate matching resolves provider aliases and scheduling returns a live state', () => {
  const profile: RateProfile = {
    id: 'deepseek-v4',
    provider: 'DeepSeek',
    model: 'deepseek-v4',
    peakBadge: '2×',
    offPeakBadge: '1×',
    schedule: {
      timeZone: 'UTC',
      peakDays: [1, 2, 3, 4, 5],
      peakWindows: [{ start: '00:00', end: '12:00' }],
    },
  }
  assert.equal(matchProfile('deepseek-official', 'deepseek-flash', [profile])?.id, 'deepseek-v4')
  assert.equal(matchProfile('unknown', 'deepseek-flash', [profile]), undefined)
  const state = currentRate(profile, new Date('2026-11-16T02:00:00Z'))
  assert.equal(state.period, 'peak')
  assert.equal(state.badge, '2×')
  assert.equal(formatCountdown(state.minutesUntilSwitch), '10h')
})

test('holidays win over peak weekdays and dated campaigns win over both', () => {
  const holiday: RateProfile = {
    id: 'holiday-profile',
    provider: 'DeepSeek',
    model: 'deepseek-v4',
    peakBadge: '2×',
    offPeakBadge: '1×',
    schedule: {
      timeZone: 'UTC',
      peakDays: [1, 2, 3, 4, 5],
      peakWindows: [{ start: '00:00', end: '12:00' }],
      publicHolidayDates: ['2026-11-16'],
    },
  }
  const holidayState = currentRate(holiday, new Date('2026-11-16T02:00:00Z'))
  assert.equal(holidayState.period, 'offPeak')
  assert.equal(holidayState.badge, '1×')
  assert.equal(holidayState.nextPeriod, 'peak')
  assert.equal(formatCountdown(holidayState.minutesUntilSwitch), '22h')

  const campaign: RateProfile = {
    ...holiday,
    id: 'campaign-profile',
    campaignBadge: '0.5×',
    schedule: {
      ...holiday.schedule,
      overrides: [{
        period: 'campaign',
        periodName: 'launch',
        name: 'Launch',
        badge: '0.5×',
        days: [],
        windows: [{ start: '00:00', end: '00:00' }],
      }],
    },
  }
  const campaignState = currentRate(campaign, new Date('2026-11-16T02:00:00Z'))
  assert.equal(campaignState.period, 'campaign')
  assert.equal(campaignState.badge, '0.5×')
  assert.equal(campaignState.overrideName, 'Launch')
  assert.deepEqual([
    formatCountdown(0.4),
    formatCountdown(45),
    formatCountdown(80),
    formatCountdown(2 * 24 * 60 + 7 * 60),
    formatCountdown(Number.POSITIVE_INFINITY),
  ], ['<1m', '45m', '1h 20m', '2d 7h', ''])
})

test('all 43 brand lockups and synced model-descriptions rules classify new and distilled models accurately', () => {
  assert.equal(Object.keys(BRAND_LOCKUPS).length, 43)
  const raw = JSON.parse(readFileSync('src/client/features/composer-model/data/model-descriptions.json', 'utf8')) as unknown
  const copy = indexModelCopy(raw)
  assert.ok(copy)
  assert.equal(copy.brandRules.length, 41)
  assert.equal(copy.families.length, 105)
  for (const rule of copy.brandRules) {
    assert.ok(BRAND_LOCKUPS[rule.brand], `Missing lockup for rule brand "${rule.brand}"`)
  }
  assert.equal(resolveModelBrand(copy, 'nemotron-ultra-253b', 'Llama 3.1 Nemotron Ultra'), 'nvidia')
  assert.equal(resolveModelBrand(copy, 'solar-pro-2', 'Solar Pro 2'), 'upstage')
  assert.equal(resolveModelBrand(copy, 'ling-1t', 'Ling-1T'), 'ling')
  assert.equal(resolveModelBrand(copy, 'inkling-v1', 'Inkling'), 'thinkingmachines')
  assert.equal(resolveModelBrand(copy, 'lfm2-8b', 'LFM2 8B'), 'liquid')
  assert.equal(resolveModelBrand(copy, 'spark-x1', 'Spark X1'), 'spark')
  assert.equal(resolveModelBrand(copy, 'muse-spark', 'Muse Spark'), 'meta')
  assert.equal(resolveModelBrand(copy, 'codex-spark', 'Codex Spark'), 'openai')
  assert.equal(resolveModelBrand(copy, 'claude-sonnet-4-5', 'Claude Sonnet 4.5'), 'claude')
  assert.equal(resolveModelBrand(copy, 'qwen3-claude-distill', 'Qwen3 Claude Distill'), 'qwen')
  assert.match(ANONYMOUS_MODEL_MARK, /^<svg[^>]+viewBox="0 0 1\.45 1"/)
})
