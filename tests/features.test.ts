import test from 'node:test'
import assert from 'node:assert/strict'
import { ALWAYS_ON_VISUAL_FEATURE_IDS, BASE_FEATURES, FEATURES, VISUAL_FEATURES } from '../src/client/features/index.ts'
import { FEATURE_GROUPS, FEATURE_TOGGLES } from '../src/client/contracts/settings.ts'

test('feature ids are unique across the registry', () => {
  const ids = FEATURES.map(feature => feature.id)

  assert.equal(new Set(ids).size, ids.length)
})

test('every visual feature is either a settings toggle or declared always-on', () => {
  const toggleIds = new Set<string>(FEATURE_TOGGLES.map(toggle => toggle.id))

  for (const feature of VISUAL_FEATURES) {
    assert.ok(
      toggleIds.has(feature.id) || ALWAYS_ON_VISUAL_FEATURE_IDS.has(feature.id),
      `${feature.id} has no toggle and is not declared always-on`,
    )
  }
  for (const id of ALWAYS_ON_VISUAL_FEATURE_IDS) {
    assert.ok(VISUAL_FEATURES.some(feature => feature.id === id), `${id} is not a visual feature`)
  }
})

test('every toggle maps to exactly one visual feature', () => {
  const visualIds = new Set(VISUAL_FEATURES.map(feature => feature.id))
  const baseIds = new Set(BASE_FEATURES.map(feature => feature.id))
  const seen = new Set<string>()

  for (const toggle of FEATURE_TOGGLES) {
    assert.ok(visualIds.has(toggle.id), `${toggle.id} is not a visual feature`)
    assert.equal(baseIds.has(toggle.id), false, `${toggle.id} is a lifetime base feature`)
    assert.equal(seen.has(toggle.id), false, `${toggle.id} is listed twice`)
    seen.add(toggle.id)
  }

  assert.equal(seen.size + ALWAYS_ON_VISUAL_FEATURE_IDS.size, VISUAL_FEATURES.length)
})

test('every toggle lives in a declared subgroup with bilingual copy', () => {
  assert.equal(new Set(FEATURE_GROUPS.map(group => group.id)).size, FEATURE_GROUPS.length)
  assert.equal(new Set(FEATURE_GROUPS.map(group => group.index)).size, FEATURE_GROUPS.length)

  for (const toggle of FEATURE_TOGGLES) {
    const group = FEATURE_GROUPS.find(candidate => candidate.id === toggle.group)
    assert.ok(group, `${toggle.id} points at an unknown group`)
    assert.ok(
      group.subgroups.some(subgroup => subgroup.id === toggle.subgroup),
      `${toggle.id} points at an unknown subgroup`,
    )
    assert.ok(toggle.label.trim() !== '' && toggle.labelZh.trim() !== '')
    assert.ok(toggle.description.trim() !== '' && toggle.descriptionZh.trim() !== '')
  }
})
