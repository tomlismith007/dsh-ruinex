import test from 'node:test'
import assert from 'node:assert/strict'
import { createSettingsPort } from '../src/client/compat/host/settings.ts'
import { DEFAULT_FEATURE_FLAGS, MODEL_ORDER_ROWS_MAX, QUICK_PROVIDERS_MAX } from '../src/client/contracts/settings.ts'

test('model settings have backward-compatible defaults and clamped persisted lists', async () => {
  let value: Record<string, unknown> = {
    enabled: true,
    features: DEFAULT_FEATURE_FLAGS,
  }
  const listeners = new Set<() => void>()
  const form = {
    getSnapshot: () => ({ value }),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(field: string, next: unknown) {
      value = { ...value, [field]: next }
      for (const listener of listeners) listener()
      return true
    },
  }
  const port = createSettingsPort(form)
  assert.equal(port.getSnapshot().modelHoverOpen, true)
  assert.equal(port.getSnapshot().modelOrder, 'id')
  assert.deepEqual(port.getSnapshot().quickProviders, [])
  assert.deepEqual(port.getSnapshot().modelOrderRows, [])
  assert.equal(port.getSnapshot().modelDescriptions, true)
  assert.equal(port.getSnapshot().modelRateBadges, true)

  const providers = Array.from({ length: QUICK_PROVIDERS_MAX + 5 }, (_, index) => `provider-${index}`)
  providers.push('provider-0', '')
  const rows = Array.from({ length: MODEL_ORDER_ROWS_MAX + 5 }, (_, index) => `provider/model-${index}`)
  await port.write({
    quickProviders: providers,
    modelOrderRows: rows,
    modelOrder: 'not-an-order' as never,
  })
  assert.equal(port.getSnapshot().quickProviders.length, QUICK_PROVIDERS_MAX)
  assert.equal(new Set(port.getSnapshot().quickProviders).size, QUICK_PROVIDERS_MAX)
  assert.equal(port.getSnapshot().quickProviders.includes(''), false)
  assert.equal(port.getSnapshot().modelOrderRows.length, MODEL_ORDER_ROWS_MAX)
  assert.equal(port.getSnapshot().modelOrder, 'id')
})
