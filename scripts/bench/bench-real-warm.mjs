import { Context } from 'file:///D:/dsh/resources/app.asar/dsh/node_modules/@deepseek-ai/cordis/lib/index.js'
import * as persistence from 'file:///D:/dsh/resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-session-persistence-jsonl/lib/index.js'
import { apply } from '../../lib/index.js'

const ctx = new Context()
const fiber = ctx.plugin({ apply: persistence.apply }, {
  root: 'C:\\Users\\tom\\.dsh\\sessions',
  compression: 'zstd',
  listConcurrency: 8,
})
await fiber.await()
const store = ctx.sessionPersistence
if (store === undefined) throw new Error('no sessionPersistence service')

let route
const disposers = []
const context = {
  get(name) {
    if (name === 'sessionPersistence') return store
    if (name === 'connection') return { fetch: { register(value) { route = value; return () => {} } } }
    return undefined
  },
  inject(names, run) { run(context) },
  effect(run) {
    const disposer = run()
    if (typeof disposer === 'function') disposers.push(disposer)
  },
}
apply(context)
const start = performance.now()
const response = await route.fetch(new Request('http://localhost/api/dsh-ruinex/usage'))
const body = await response.json()
console.log(`real warm ${(performance.now() - start).toFixed(0)}ms tokens=${body.totals.tokens} pending=${body.pending}`)
for (const disposer of disposers.splice(0).reverse()) disposer()
await fiber.dispose()
