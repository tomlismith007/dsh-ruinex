#!/usr/bin/env node
/**
 * One-off migration helper: copies the right-panel implementation out of the
 * reference plugin clone (`dsh-claude-desktop-theme`) and rewrites its
 * namespace to this repo's.
 *
 *   node scripts/port-right-panel.mjs [--dry]
 *
 * Renames applied to every ported file:
 *   `html[data-dsh-ccd-style="true"]` -> `body[data-dsh-deepclaude]`
 *   `data-ccd-*`                      -> `data-dsc-*`
 *   `--ccd-*`                         -> `--dsc-rp-*`
 *   `../contracts/ports.ts`           -> `../contracts/right-panel.ts`
 *
 * The reference clone is gitignored and not shipped; this script exists so the
 * port can be re-run against a newer reference tag and diffed.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = resolve(root, 'dsh-claude-desktop-theme/src/client')
const target = resolve(root, 'src/client')
const dry = process.argv.includes('--dry')

const FILES = [
  ['features/right-panel/frame.css', 'features/right-panel/frame.css'],
  ['features/right-panel/right-panel.css', 'features/right-panel/right-panel.css'],
  ['compat/right-panes.ts', 'compat/right-panes.ts'],
  ['compat/pane-tiles.ts', 'compat/pane-tiles.ts'],
  ['compat/pane-chrome.ts', 'compat/pane-chrome.ts'],
  ['compat/pane-icons.ts', 'compat/pane-icons.ts'],
  ['compat/pane-labels.ts', 'compat/pane-labels.ts'],
  ['compat/files-pane.ts', 'compat/files-pane.ts'],
  ['compat/relative-file-path.ts', 'compat/relative-file-path.ts'],
  ['compat/mutation-scope.ts', 'compat/mutation-scope.ts'],
  ['compat/browser-menu.ts', 'compat/browser-menu.ts'],
]

const RENAMES = [
  ['html[data-dsh-ccd-style="true"]', 'body[data-dsh-deepclaude]'],
  ['html[data-dsh-ccd-style=\'true\']', 'body[data-dsh-deepclaude]'],
  ['data-ccd-', 'data-dsc-'],
  ['--ccd-', '--dsc-rp-'],
  ["'../contracts/ports.ts'", "'../contracts/right-panel.ts'"],
  ["\"../contracts/ports.ts\"", "\"../contracts/right-panel.ts\""],
]

function transform(text) {
  let next = text
  for (const [from, to] of RENAMES) next = next.split(from).join(to)
  return next
}

for (const [from, to] of FILES) {
  const input = await readFile(resolve(source, from), 'utf8')
  const output = transform(input)
  const destination = resolve(target, to)
  if (!dry) {
    await mkdir(dirname(destination), { recursive: true })
    await writeFile(destination, output, 'utf8')
  }
  console.log(`${dry ? 'would write' : 'wrote'} ${to} (${output.length} bytes)`)
}
