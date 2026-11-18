import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CAPSULE_MIN,
  TITLE_FLOOR,
  corridorBudget,
  tabsBudget,
} from '../src/client/features/header-band/tabs-budget.ts'

/** The reviewed 1920px caption: corridor 1341, capsule 320, title 330. */
const WIDE = {
  corridor: 1341,
  capsuleWidth: 320,
  columnCenter: 1097.5,
  left: 295,
  rightStop: 1636,
  titleWidth: 330,
} as const

test('a short title keeps the capsule on the conversation column centre', () => {
  const budget = tabsBudget(WIDE)
  assert.ok(budget)
  assert.equal(budget.boxWidth, 1341)
  assert.equal(budget.capsuleWidth, 320)
  assert.equal(budget.capsuleLeft, 937.5)
  assert.equal(budget.titleMax, 634.5)
})

test('an overlong title slides the capsule only as far as the right stop', () => {
  const budget = tabsBudget({ ...WIDE, titleWidth: 1600 })
  assert.ok(budget)
  assert.equal(budget.capsuleLeft, 1308)
  assert.equal(budget.titleMax, 1005)
})

test('only the structural corridor floor hands the header back', () => {
  const floor = TITLE_FLOOR + CAPSULE_MIN + 8 * 2
  assert.equal(
    tabsBudget({ ...WIDE, corridor: floor - 1, rightStop: WIDE.left + floor - 1 }),
    null,
  )
  assert.ok(tabsBudget({ ...WIDE, corridor: floor, rightStop: WIDE.left + floor }))
})

test('a capsule the host has not folded yet is clamped, not handed back', () => {
  // The visible count only folds against the next measured box. Until then the
  // capsule must not flip the header back to the host row for a frame.
  const budget = tabsBudget({
    corridor: 300,
    capsuleWidth: 420,
    columnCenter: 400,
    left: 100,
    rightStop: 400,
    titleWidth: 200,
  })
  assert.ok(budget)
  assert.equal(budget.capsuleLeft, 108)
  assert.equal(budget.titleMax, 0)
})

test('a header without a tab row gives the title the whole corridor', () => {
  assert.deepEqual(corridorBudget(1341, 295), {
    boxWidth: 1341,
    center: 965.5,
    titleMax: 1341,
  })
  assert.equal(corridorBudget(0, 295), null)
})
