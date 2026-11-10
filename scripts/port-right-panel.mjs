#!/usr/bin/env node
/**
 * Ports the right-panel implementation from the reference plugin clone
 * (`dsh-claude-desktop-theme`) into this repo.
 *
 *   node scripts/port-right-panel.mjs [--dry]
 *
 * What gets written is the model in `lib/right-panel-port.mjs`: the reference
 * text after the namespace rewrites, the one-level-deeper imports and the
 * documented deviations. That is the same text `check-right-panel-port.mjs`
 * verifies, so a port run can no longer overwrite local adaptations — the
 * failure mode that left the 0.2.2 right panel half-ported.
 *
 * A deviation whose anchor no longer exists aborts the run before anything is
 * written: the reference moved under a local edit, and the fix belongs in the
 * deviation list, not in a silent overwrite.
 *
 * The reference clone is gitignored and not shipped; run this only when
 * updating to a newer reference revision.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILES, buildExpected, normalize } from './lib/right-panel-port.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = resolve(root, 'dsh-claude-desktop-theme/src/client')
const target = resolve(root, 'src/client')
const dry = process.argv.includes('--dry')

const plans = []
const missing = []
const broken = []

for (const entry of FILES) {
  const [from, to] = entry
  let reference
  try {
    reference = await readFile(resolve(source, from), 'utf8')
  } catch {
    missing.push(from)
    continue
  }
  const plan = buildExpected(reference, entry)
  plans.push({ to, ...plan })
  for (const why of plan.unmatched) broken.push(`${to}: ${why}`)
}

if (missing.length > 0) {
  console.error(`reference clone not present (dsh-claude-desktop-theme); missing ${missing.length} source file(s):`)
  for (const path of missing) console.error(`  ${path}`)
  process.exit(1)
}
if (broken.length > 0) {
  console.error('reference moved under a documented deviation; nothing was written.')
  for (const line of broken) console.error(`  ${line}`)
  console.error('\nUpdate scripts/lib/right-panel-port.mjs to anchor the deviation on the new reference text, then re-run.')
  process.exit(1)
}

let written = 0
let unchanged = 0
for (const plan of plans) {
  const destination = resolve(target, plan.to)
  let current = null
  try {
    current = normalize(await readFile(destination, 'utf8'))
  } catch {
    current = null
  }
  if (current === plan.text) {
    unchanged += 1
    if (dry) console.log(`in sync    ${plan.to}`)
    continue
  }
  if (dry) {
    console.log(`would write ${plan.to} (${plan.text.length} bytes, ${plan.deviations} documented deviation(s))`)
    continue
  }
  await mkdir(dirname(destination), { recursive: true })
  await writeFile(destination, plan.text, 'utf8')
  written += 1
  console.log(`wrote      ${plan.to} (${plan.text.length} bytes, ${plan.deviations} documented deviation(s))`)
}

console.log(
  dry
    ? `\n${plans.length} file(s) checked, ${unchanged} already in sync; re-run without --dry to write.`
    : `\n${written} file(s) written, ${unchanged} already in sync; run npm run check:port to verify.`,
)
