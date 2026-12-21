import { existsSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { Context } from 'file:///D:/dsh/resources/app.asar/dsh/node_modules/@deepseek-ai/cordis/lib/index.js'
import * as persistence from 'file:///D:/dsh/resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-session-persistence-jsonl/lib/index.js'
import { apply } from '../../lib/index.js'

const home = 'D:\\dsh-ruinex\\.scratch\\warm-home'
const cachePath = join(home, 'cache', 'dsh-ruinex', 'usage-v2.json')
rmSync(home, { recursive: true, force: true })
process.env.DSH_HOME = home

const ctx = new Context()
const fiber = ctx.plugin({ apply: persistence.apply }, {
  root: 'C:\\Users\\tom\\.dsh\\sessions',
  compression: 'zstd',
  listConcurrency: 8,
})
await fiber.await()
const store = ctx.sessionPersistence
if (store === undefined) throw new Error('no sessionPersistence service')

function host() {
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
  return {
    route,
    dispose() { for (const disposer of disposers.splice(0).reverse()) disposer() },
  }
}

const first = host()
const firstStart = performance.now()
const firstResponse = await first.route.fetch(new Request('http://localhost/api/dsh-ruinex/usage'))
const firstBody = await firstResponse.json()
console.log(`cold ${(performance.now() - firstStart).toFixed(0)}ms tokens=${firstBody.totals.tokens} workspaces=${firstBody.workspaces.length}`)
first.dispose()
console.log(`cache ${existsSync(cachePath) ? `${(statSync(cachePath).size / 1024).toFixed(1)}kb` : 'missing'}`)

const second = host()
const secondStart = performance.now()
const secondResponse = await second.route.fetch(new Request('http://localhost/api/dsh-ruinex/usage'))
const secondBody = await secondResponse.json()
console.log(`warm ${(performance.now() - secondStart).toFixed(0)}ms tokens=${secondBody.totals.tokens} pending=${secondBody.pending}`)
second.dispose()
await fiber.dispose()
