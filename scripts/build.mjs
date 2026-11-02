#!/usr/bin/env node
import { build } from 'esbuild'
import { rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
await rm('lib', { recursive: true, force: true })

const shared = {
  bundle: true,
  logLevel: 'info',
  sourcemap: false,
  target: 'es2022',
  external: ['react', 'react-dom', 'react/jsx-runtime', '@deepseek-ai/*'],
}

await Promise.all([
  build({
    ...shared,
    entryPoints: ['src/client/index.ts'],
    outfile: 'lib/client.js',
    format: 'cjs',
    platform: 'browser',
    loader: { '.css': 'text' },
    banner: {
      js: `window.__ModuleLoader__.load({\n  id: "dsh-deepclaude",\n  factory(require) {\n    const module = { exports: {} };\n    const exports = module.exports;`,
    },
    footer: {
      js: `\n    return module.exports;\n  }\n});`,
    },
  }),
  build({
    ...shared,
    entryPoints: ['src/host/index.ts'],
    outfile: 'lib/index.js',
    format: 'esm',
    platform: 'node',
    target: 'node22',
    external: ['@deepseek-ai/*'],
  }),
])
