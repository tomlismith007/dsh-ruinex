/**
 * Node has no loader for style sheets; the plugin build gives them the esbuild
 * `text` loader and the type check reads `src/client/assets.d.ts`.
 *
 * The test runner loads the plugin's own entry point, which imports two `.css`
 * files, so it needs the same treatment: a `.css` module resolves to a string
 * export holding the file's contents. Kept separate from the build so tests
 * still exercise the real sheet a user gets.
 */
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

registerHooks({
  load(url, context, nextLoad) {
    if (!url.endsWith('.css') && !url.endsWith('.svg')) return nextLoad(url, context)
    const text = readFileSync(new URL(url), 'utf8')
    return { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(text)}` }
  },
})
