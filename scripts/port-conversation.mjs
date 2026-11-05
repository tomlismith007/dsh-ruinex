#!/usr/bin/env node
/**
 * Copies the conversation (transcript) implementation out of the reference
 * plugin clone (`dsh-claude-desktop-theme`) and rewrites its namespace.
 *
 *   node scripts/port-conversation.mjs [--dry]
 *
 * The rename list, the omitted header-chrome section and the namespace rules
 * live in `scripts/lib/conversation-port.mjs`, which
 * `scripts/check-conversation-port.mjs` also reads — so a port and its proof
 * can never drift apart.
 *
 * The reference clone is gitignored and not shipped; this script exists so the
 * port can be re-run against a newer reference tag and diffed.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILES, TEST_FILES, port } from './lib/conversation-port.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = resolve(root, 'dsh-claude-desktop-theme/src/client')
const target = resolve(root, 'src/client')
const testSource = resolve(root, 'dsh-claude-desktop-theme/tests')
const testTarget = resolve(root, 'tests')
const dry = process.argv.includes('--dry')

for (const [from, to] of FILES) {
  const input = await readFile(resolve(source, from), 'utf8')
  const output = port(input, to)
  const destination = resolve(target, to)
  if (!dry) {
    await mkdir(dirname(destination), { recursive: true })
    await writeFile(destination, output, 'utf8')
  }
  console.log(`${dry ? 'would write' : 'wrote'} ${to} (${output.length} bytes)`)
}

for (const [from, to] of TEST_FILES) {
  const input = await readFile(resolve(testSource, from), 'utf8')
  const output = port(input, to)
  const destination = resolve(testTarget, to)
  if (!dry) {
    await mkdir(dirname(destination), { recursive: true })
    await writeFile(destination, output, 'utf8')
  }
  console.log(`${dry ? 'would write' : 'wrote'} tests/${to} (${output.length} bytes)`)
}
