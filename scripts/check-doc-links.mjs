#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const files = []
const references = join(root, 'docs', 'references')

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (path === references) continue
      walk(path)
    } else if (extname(entry.name) === '.md') files.push(path)
  }
}

walk(join(root, 'docs'))
for (const name of ['README.md', 'GLOSSARY.md']) files.push(join(root, name))

const linkPattern = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
const failures = []
const scratchLinks = []

for (const file of files) {
  const text = readFileSync(file, 'utf8')
  for (const match of text.matchAll(linkPattern)) {
    const raw = match[1].replace(/^<|>$/g, '')
    if (/^(?:[a-z]+:|\/\/|#)/i.test(raw)) continue
    if (raw.startsWith('.scratch/') || raw.includes('/.scratch/')) {
      scratchLinks.push(`${relative(root, file)} -> ${raw}`)
    }
    const target = raw.split('#')[0].split('?')[0]
    if (!target) continue
    const absolute = resolve(dirname(file), decodeURI(target))
    try {
      statSync(absolute)
    } catch {
      failures.push(`${relative(root, file)} -> ${raw}`)
    }
  }
}

if (scratchLinks.length > 0) {
  console.error('Current docs still link into .scratch:')
  for (const line of scratchLinks) console.error(`  ${line}`)
}
if (failures.length > 0) {
  console.error('Broken relative Markdown links:')
  for (const line of failures) console.error(`  ${line}`)
}
if (scratchLinks.length === 0 && failures.length === 0) {
  console.log(`Documentation links OK (${files.length} files).`)
}
process.exit(failures.length === 0 && scratchLinks.length === 0 ? 0 : 1)
