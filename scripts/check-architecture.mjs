#!/usr/bin/env node
import { readdir, readFile } from 'node:fs/promises'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const sourceRoot = resolve(root, 'src')
const problems = []

const FORBIDDEN = [
  ['sidebarRightTabs', 'do not register right-sidebar tabs'],
  ['.registerTab(', 'do not register workbench tabs'],
  ['.registerFileViewer(', 'do not register file viewers'],
  ['urlTarget', 'do not claim external-link targets'],
]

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
  const pattern = /(?:from\s+|import\s*\()\s*['"]([^'"]+)['"]/g
  for (const match of source.matchAll(pattern)) {
    if (match[1] !== undefined) found.push(match[1])
  }
  return found
}

for (const file of await list(sourceRoot)) {
  if (!/\.(ts|tsx)$/.test(file)) continue
  const path = normalize(relative(root, file))
  const source = await readFile(file, 'utf8')
  for (const [needle, reason] of FORBIDDEN) {
    if (source.includes(needle)) problems.push(`${path}: ${reason} (${needle})`)
  }
  for (const specifier of imports(source)) {
    if (!specifier.startsWith('.')) continue
    const target = normalize(relative(root, resolve(dirname(file), specifier)))
    const from = layer(path)
    const to = layer(target)
    if (from === 'client' && to === 'host') problems.push(`${path}: client must not import host`)
    if (from === 'host' && to === 'client') problems.push(`${path}: host must not import client`)
    if (from === 'shared' && (to === 'client' || to === 'host')) problems.push(`${path}: shared must not import ${to}`)
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('Architecture checks passed.')
