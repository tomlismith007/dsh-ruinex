#!/usr/bin/env node
import { build } from 'esbuild'
import { readFile, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
await rm('lib', { recursive: true, force: true })

const pkg = JSON.parse(await readFile('package.json', 'utf8'))
const base = {
  bundle: true,
  logLevel: 'info',
  sourcemap: false,
  target: 'es2022',
}

await Promise.all([
  build({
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
  }),
  build({
    ...base,
    entryPoints: ['src/host/index.ts'],
    outfile: 'lib/index.js',
    format: 'esm',
    platform: 'node',
    target: 'node22',
    external: ['@deepseek-ai/*'],
  }),
])
