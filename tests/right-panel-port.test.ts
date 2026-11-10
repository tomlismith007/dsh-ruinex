import assert from 'node:assert/strict'
import test from 'node:test'
import { buildExpected, joinDeepened, transform } from '../scripts/lib/right-panel-port.mjs'

test('the port rewrite renames the reference namespace', () => {
  const reference = 'html[data-dsh-ccd-style="true"] { --ccd-pane: 1 } [data-ccd-pane]'
  assert.equal(transform(reference), 'body[data-dsh-deepclaude] { --dsc-rp-pane: 1 } [data-dsc-pane]')
})

test('a moved file imports its siblings one level deeper, once', () => {
  assert.equal(joinDeepened("import './x.ts'"), "import './x.ts'")
  assert.equal(joinDeepened("from '../core/x.ts'"), "from '../../core/x.ts'")
  assert.equal(joinDeepened("from '../../core/x.ts'"), "from '../../core/x.ts'")
})

test('a documented deviation is part of the ported text', () => {
  const entry = ['compat/files-pane.ts', 'features/right-panel/files-pane.ts'] as const
  const { text } = buildExpected("import { hostSelectors } from './host-dom.ts';\n", entry)
  assert.match(text, /from '\.\.\/\.\.\/compat\/host-dom\.ts';/)
})

test('a moved anchor is reported instead of dropped', () => {
  const entry = ['compat/files-pane.ts', 'features/right-panel/files-pane.ts'] as const
  const { unmatched } = buildExpected('export const untouched = true\n', entry)
  assert.ok(unmatched.length > 0)
})

test('a file without deviations rebuilds exactly', () => {
  const entry = ['compat/pane-icons.ts', 'features/right-panel/pane-icons.ts'] as const
  const { text, unmatched, deviations } = buildExpected('export const icon = 1\n', entry)
  assert.equal(text, 'export const icon = 1\n')
  assert.deepEqual(unmatched, [])
  assert.equal(deviations, 0)
})
