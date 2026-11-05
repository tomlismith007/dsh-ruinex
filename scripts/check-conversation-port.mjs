#!/usr/bin/env node
/**
 * Proves the ported conversation files still match the reference clone.
 *
 *   node scripts/check-conversation-port.mjs
 *
 * Every file in `scripts/lib/conversation-port.mjs` is re-derived from
 * `dsh-claude-desktop-theme` in memory and compared byte for byte with what
 * this repo ships, so a hand edit to a ported file fails the build instead of
 * silently drifting from the reference. The renames and the one omitted
 * stylesheet section are declared in that module, not here. The reference's own
 * tests are held to the same rule: they prove the adapters, so they port too.
 *
 * The reference clone is gitignored and absent from CI; with no clone the check
 * skips and exits 0.
 */
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEVIATIONS, FILES, TEST_FILES, port } from './lib/conversation-port.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = resolve(root, 'dsh-claude-desktop-theme/src/client')
const target = resolve(root, 'src/client')
const testSource = resolve(root, 'dsh-claude-desktop-theme/tests')
const testTarget = resolve(root, 'tests')

if (!existsSync(source)) {
  console.log('conversation port: reference clone not present, skipping')
  process.exit(0)
}

const problems = []
let identical = 0
// `key` is what `port()` matches deviations and cuts against — a destination
// path, or a test's bare name; `to` is only what this script prints.
const files = [
  ...FILES.map(([from, to]) => ({ reference: resolve(source, from), shipped: resolve(target, to), key: to, to })),
  ...TEST_FILES.map(([from, to]) => ({
    reference: resolve(testSource, from),
    shipped: resolve(testTarget, to),
    key: to,
    to: `tests/${to}`,
  })),
]

for (const { reference, shipped, key, to } of files) {
  const expected = port(await readFile(reference, 'utf8'), key)
  const actual = (await readFile(shipped, 'utf8')).replaceAll('\r\n', '\n')
  if (expected === actual) {
    identical += 1
    continue
  }
  const expectedLines = expected.split('\n')
  const actualLines = actual.split('\n')
  const at = expectedLines.findIndex((line, index) => actualLines[index] !== line)
  problems.push(
    `${to}: differs at line ${at + 1}\n`
    + `  expected: ${JSON.stringify(expectedLines[at] ?? '<missing>')}\n`
    + `  actual:   ${JSON.stringify(actualLines[at] ?? '<missing>')}`,
  )
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  console.error(`conversation port: ${problems.length} file(s) no longer match the reference`)
  process.exit(1)
}

const documented = DEVIATIONS.length > 0 ? ` (${DEVIATIONS.length} documented deviation(s))` : ''
console.log(`conversation port: ${identical}/${files.length} files match the reference${documented}`)
