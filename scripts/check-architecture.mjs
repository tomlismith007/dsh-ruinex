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
  'src/client/compat/host/context.ts',
  'src/client/compat/host/conversation.ts',
  'src/client/compat/host-build.ts',
  'src/client/features/composer-layout/composer-layout.ts',
  'src/client/features/composer-memory/composer-memory-dom.ts',
  'src/client/core/locale.ts',
  'src/client/core/persistent.ts',
  'src/client/features/right-panel/right-panes.ts',
  'src/client/features/right-panel/files-pane.ts',
  'src/client/features/right-panel/pane-chrome.ts',
  'src/client/features/conversation/conversation-stream.ts',
  'src/client/features/conversation/changed-files.ts',
  'src/client/compat/running-status.ts',
  'src/client/features/tool-calls/running-line.ts',
  'src/client/features/conversation/conversation-fade.ts',
  'src/client/features/conversation-process/observer.ts',
  'src/client/features/tool-calls/tool-call-groups.ts',
  'src/client/features/tool-calls/tool-call-labels.ts',
  'src/client/features/tool-calls/tool-call-details.ts',
  'src/client/features/composer-context/context-meter.ts',
  'src/client/features/usage-heatmap/usage-seat.ts',
  'src/client/features/mascot/mascot-seat.ts',
  'src/client/features/conversation/aliased-style.ts',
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
    const fromFeature = /^src\/client\/features\/([^/]+)\//.exec(path)
    const toFeature = /^src\/client\/features\/([^/]+)\//.exec(target)
    if (fromFeature && toFeature && fromFeature[1] !== toFeature[1]) {
      problems.push(`${path}: feature "${fromFeature[1]}" cannot import feature "${toFeature[1]}"`)
    }
  }
}

const cssImporters = new Map()
for (const file of await list(sourceRoot)) {
  if (!/\.(ts|tsx)$/.test(file)) continue
  const importer = normalize(relative(root, file))
  const source = await readFile(file, 'utf8')
  for (const specifier of imports(source)) {
    if (!specifier.startsWith('.')) continue
    const target = normalize(relative(root, resolve(dirname(file), specifier)))
    const owners = cssImporters.get(target) ?? []
    owners.push(importer)
    cssImporters.set(target, owners)
  }
}

for (const file of await list(sourceRoot)) {
  if (!file.endsWith('.css')) continue
  const path = normalize(relative(root, file))
  const feature = /^src\/client\/features\/([^/]+)\//.exec(path)
  if (!feature) continue
  const owners = cssImporters.get(path) ?? []
  if (owners.length === 0) {
    problems.push(`${path}: feature stylesheet is not imported`)
    continue
  }
  const foreign = owners.filter(owner => !owner.startsWith(`src/client/features/${feature[1]}/`))
  if (foreign.length > 0) {
    problems.push(`${path}: feature CSS may only be imported by its own feature (${foreign.join(', ')})`)
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('Architecture checks passed.')

