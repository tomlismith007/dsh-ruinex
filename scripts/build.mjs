#!/usr/bin/env node
import { build, context } from 'esbuild'
import { copyFile, readFile, readdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { inspectPort } from './lib/right-panel-port.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)

/* The desktop loads `lib/`, so a half-ported right panel here becomes the
   running plugin. Verify the port before touching the build output: when the
   reference clone is present it is the authority, and when it is absent there
   is nothing to compare against. */
const port = await inspectPort('dsh-claude-desktop-theme/src/client', 'src/client')
const present = port.filter(result => !result.missing)
if (present.length === port.length) {
  const drifted = present.filter(result => result.drifted)
  if (drifted.length > 0) {
    console.error('right-panel port drifted from the reference (dsh-claude-desktop-theme):')
    for (const result of drifted) console.error(`  ${result.to}`)
    console.error('\nNothing was built. Run scripts/port-right-panel.mjs, or document the deviation in scripts/lib/right-panel-port.mjs.')
    process.exit(1)
  }
}

await rm('lib', { recursive: true, force: true })

const watch = process.argv.includes('--watch')
const pkg = JSON.parse(await readFile('package.json', 'utf8'))
const copyPath = 'src/client/features/composer-model/data/model-descriptions.json'
const peakPath = 'src/host/peakrate/data/peakrate-catalog.json'
const copyDocument = JSON.parse(await readFile(copyPath, 'utf8'))
const peakDocument = JSON.parse(await readFile(peakPath, 'utf8'))
const brandFiles = new Set((await readdir('src/client/features/composer-model/assets/combine'))
  .filter(file => file.endsWith('.svg'))
  .map(file => file.slice(0, -4)))
if (copyDocument.version !== 1 || !Array.isArray(copyDocument.families) || !Array.isArray(copyDocument.tiers)) {
  throw new Error('build: model-descriptions.json is not version 1')
}
for (const [table, rules] of [['families', copyDocument.families], ['tiers', copyDocument.tiers]]) {
  for (const rule of rules) {
    if (typeof rule?.match !== 'string') throw new Error(`build: ${table} contains a rule without match`)
    new RegExp(rule.match, 'i')
  }
}
for (const rule of copyDocument.brands?.models ?? []) {
  if (typeof rule?.brand !== 'string' || !brandFiles.has(rule.brand)) {
    throw new Error(`build: model brand "${String(rule?.brand)}" has no lockup`)
  }
}
if (peakDocument.schemaVersion !== 1 || !Array.isArray(peakDocument.profiles) || peakDocument.profiles.length === 0) {
  throw new Error('build: peakrate-catalog.json is not a usable version 1 catalog')
}

const base = {
  bundle: true,
  logLevel: 'info',
  sourcemap: false,
  target: 'es2022',
}

const configs = [
  {
    ...base,
    entryPoints: ['src/client/index.ts'],
    outfile: 'lib/client.js',
    format: 'cjs',
    platform: 'browser',
    loader: { '.css': 'text', '.svg': 'text' },
    external: ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/*'],
    banner: {
      js: `window.__ModuleLoader__.load({\n  id: ${JSON.stringify(pkg.name)},\n  factory(require) {\n    const module = { exports: {} };\n    const exports = module.exports;`,
    },
    footer: {
      js: `\n    return module.exports;\n  }\n});`,
    },
  },
  {
    ...base,
    entryPoints: ['src/client/public.ts'],
    outfile: 'lib/client-api.js',
    format: 'esm',
    platform: 'browser',
    loader: { '.css': 'text', '.svg': 'text' },
    external: ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/*'],
  },
  {
    ...base,
    entryPoints: ['src/host/index.ts'],
    outfile: 'lib/index.js',
    format: 'esm',
    platform: 'node',
    target: 'node22',
    external: ['@deepseek-ai/*'],
  },
]

if (watch) {
  for (const config of configs) {
    const buildContext = await context(config)
    await buildContext.watch()
  }
  await copyFile(copyPath, 'lib/model-descriptions.json')
  await copyFile(peakPath, 'lib/peakrate-catalog.json')
  console.log('dsh-deepclaude: watching client and host builds')
} else {
  await Promise.all(configs.map(config => build(config)))
  await copyFile(copyPath, 'lib/model-descriptions.json')
  await copyFile(peakPath, 'lib/peakrate-catalog.json')
}
