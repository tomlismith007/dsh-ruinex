#!/usr/bin/env node
/**
 * Verifies that the right-panel port is still the reference implementation.
 *
 *   node scripts/check-right-panel-port.mjs
 *
 * `port-right-panel.mjs` writes the files described by `lib/right-panel-port.mjs`.
 * This script rebuilds the same text in memory from the reference clone and
 * compares it with what is committed, so any edit to a ported file shows up as
 * drift instead of silently diverging from `dsh-claude-desktop-theme`.
 *
 * The intentional edits are modelled in that same module, not tolerated: each
 * one is a named substitution that must still apply, so the check fails both
 * when a ported file drifts and when a reference upgrade invalidates a
 * deviation.
 *
 * The reference clone is gitignored, so a checkout without it passes with a
 * note: CI never sees the clone and must not fail on its absence.
 */
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inspectPort } from './lib/right-panel-port.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const results = await inspectPort(
  resolve(root, 'dsh-claude-desktop-theme/src/client'),
  resolve(root, 'src/client'),
)
const missing = results.filter(result => result.missing).length

if (missing === results.length) {
  console.log('skipped    reference clone not present (dsh-claude-desktop-theme)')
  process.exit(0)
}

function firstDifference(expected, actual) {
  const left = expected.split('\n')
  const right = actual.split('\n')
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    if (left[index] !== right[index]) {
      return {
        line: index + 1,
        expected: left[index] ?? '(end of file)',
        actual: right[index] ?? '(end of file)',
      }
    }
  }
  return null
}

let failures = 0
for (const result of results) {
  if (result.missing) continue
  if (!result.drifted) {
    console.log(
      result.deviations === 0
        ? `identical  ${result.to}`
        : `ported     ${result.to} (${result.deviations} documented deviation(s))`,
    )
    continue
  }
  failures += 1
  console.error(`DRIFT      ${result.to}`)
  for (const why of result.unmatched) console.error(`           deviation no longer applies: ${why}`)
  const difference = firstDifference(result.expected, result.actual)
  if (difference !== null) {
    console.error(`           first difference at line ${difference.line}`)
    console.error(`           reference: ${difference.expected.trim()}`)
    console.error(`           local:     ${difference.actual.trim()}`)
  }
}

if (failures > 0) {
  console.error(
    `\n${failures} ported file(s) drifted from the reference; re-run scripts/port-right-panel.mjs, or document the deviation in scripts/lib/right-panel-port.mjs.`,
  )
  process.exit(1)
}
console.log('\nright panel port matches the reference')
