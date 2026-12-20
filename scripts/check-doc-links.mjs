#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const files = ['README.md', 'GLOSSARY.md'].map(name => resolve(root, name))

const linkPattern = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
const failures = []
const localOnlyLinks = []

for (const file of files) {
  const text = readFileSync(file, 'utf8')
  for (const match of text.matchAll(linkPattern)) {
    const raw = match[1].replace(/^<|>$/g, '')
    if (/^(?:[a-z]+:|\/\/|#)/i.test(raw)) continue
    if (
      raw.startsWith('.scratch/') ||
      raw.includes('/.scratch/') ||
      raw.startsWith('docs/') ||
      raw.includes('/docs/')
    ) {
      localOnlyLinks.push(`${relative(root, file)} -> ${raw}`)
      continue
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

if (localOnlyLinks.length > 0) {
  console.error('Published docs still link into gitignored local directories:')
  for (const line of localOnlyLinks) console.error(`  ${line}`)
}
if (failures.length > 0) {
  console.error('Broken relative Markdown links:')
  for (const line of failures) console.error(`  ${line}`)
}
if (localOnlyLinks.length === 0 && failures.length === 0) {
  console.log(`Documentation links OK (${files.length} files).`)
}
process.exit(failures.length === 0 && localOnlyLinks.length === 0 ? 0 : 1)
