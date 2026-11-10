#!/usr/bin/env node
import { build, context } from 'esbuild'
import { readFile, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { inspectPort } from './lib/right-panel-port.mjs'
import { copyMascotAssets } from './lib/mascot-assets.mjs'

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
await copyMascotAssets(root)

const watch = process.argv.includes('--watch')
const pkg = JSON.parse(await readFile('package.json', 'utf8'))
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
    loader: { '.css': 'text' },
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
    loader: { '.css': 'text' },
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
  console.log('dsh-deepclaude: watching client and host builds')
} else {
  await Promise.all(configs.map(config => build(config)))
}
