#!/usr/bin/env node
import { readdir, readFile } from 'node:fs/promises'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const sourceRoot = resolve(root, 'src')
const problems = []

const FORBIDDEN = [
  { needle: 'sidebarRightTabs.register', reason: 'do not register right-sidebar tabs' },
  { needle: '.registerTab(', reason: 'do not register workbench tabs' },
  { needle: '.registerFileViewer(', reason: 'do not register file viewers' },
  { needle: 'urlTarget', reason: 'do not claim external-link targets' },
]

const ALLOWED_IMPORTS = {
  client: new Set(['client', 'shared']),
  host: new Set(['host', 'shared']),
  shared: new Set(['shared']),
  root: new Set(['client', 'host', 'shared', 'root']),
}

const TOKEN_SOURCE = 'src/client/theme/tokens.ts'
const COLOR_LITERAL = /#[0-9a-f]{3,8}\b/i
const OBSERVER_MODULES = new Set([
  'src/client/compat/host-services.ts',
  'src/client/compat/host-build.ts',
  'src/client/compat/composer-layout.ts',
  'src/client/compat/composer-memory-dom.ts',
  'src/client/core/locale.ts',
  'src/client/core/persistent.ts',
  'src/client/compat/right-panes.ts',
  'src/client/compat/files-pane.ts',
  'src/client/compat/pane-chrome.ts',
  'src/client/compat/conversation-stream.ts',
  'src/client/compat/changed-files.ts',
  'src/client/compat/running-status.ts',
  'src/client/compat/running-line.ts',
  'src/client/compat/conversation-fade.ts',
  'src/client/compat/conversation-process.ts',
  'src/client/features/conversation-process/process-flat.ts',
  'src/client/compat/tool-call-groups.ts',
  'src/client/compat/tool-call-labels.ts',
  'src/client/compat/tool-call-details.ts',
  'src/client/compat/context-meter.ts',
  'src/client/compat/usage-seat.ts',
  'src/client/compat/mascot-seat.ts',
  'src/client/compat/aliased-style.ts',
  'src/client/compat/dom-observer.ts',
])

function normalize(path) {
  return path.split(sep).join('/')
}

async function list(path) {
  const items = await readdir(path, { withFileTypes: true })
  const nested = await Promise.all(items.map(async item => {
    const child = resolve(path, item.name)
    return item.isDirectory() ? list(child) : [child]
  }))
  return nested.flat()
}

function layer(path) {
  if (path.startsWith('src/client/')) return 'client'
  if (path.startsWith('src/host/')) return 'host'
  if (path.startsWith('src/shared/')) return 'shared'
  return 'root'
}

function imports(source) {
  const found = []
  const pattern = /(?:from|import)\s*(?:\(\s*)?['"]([^'"]+)['"]/g
  for (const match of source.matchAll(pattern)) {
    if (match[1] !== undefined) found.push(match[1])
  }
  return found
}

for (const file of await list(sourceRoot)) {
  if (!/\.(ts|tsx)$/.test(file)) continue
  const path = normalize(relative(root, file))
  const source = await readFile(file, 'utf8')
  for (const { needle, reason } of FORBIDDEN) {
    if (source.includes(needle)) problems.push(`${path}: ${reason} (${needle})`)
  }
  if (path !== TOKEN_SOURCE && COLOR_LITERAL.test(source)) {
    problems.push(`${path}: use --dsc-* tokens instead of literal colors`)
  }
  if (source.includes('MutationObserver') && !OBSERVER_MODULES.has(path)) {
    problems.push(`${path}: MutationObserver must live in a scoped compat/core module`)
  }
  for (const specifier of imports(source)) {
    if (!specifier.startsWith('.')) continue
    const target = normalize(relative(root, resolve(dirname(file), specifier)))
    if (!target.startsWith('src/')) {
      problems.push(`${path}: source import leaves src (${specifier})`)
      continue
    }
    const from = layer(path)
    const to = layer(target)
    if (!ALLOWED_IMPORTS[from].has(to)) problems.push(`${path}: ${from} cannot import ${to}`)
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('Architecture checks passed.')

