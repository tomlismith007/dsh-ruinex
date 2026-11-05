import { Context } from 'file:///D:/dsh/resources/app.asar/dsh/node_modules/@deepseek-ai/cordis/lib/index.js'
import * as persistence from 'file:///D:/dsh/resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-session-persistence-jsonl/lib/index.js'

const ctx = new Context()
const fiber = ctx.plugin({ apply: persistence.apply }, {
  root: 'C:\\Users\\tom\\.dsh\\sessions',
  compression: 'zstd',
  listConcurrency: 8,
})
await fiber.await()
const store = ctx.sessionPersistence
if (store === undefined) throw new Error('no sessionPersistence service')

const listStart = performance.now()
const rows = await store.list()
console.log(`list ${(performance.now() - listStart).toFixed(0)}ms rows=${rows.length}`)

const results = []
for (const row of rows) {
  const start = performance.now()
  const handle = await store.open(row.header.id, 'read')
  const opened = performance.now()
  const read = await handle.read(0)
  const readAt = performance.now()
  await handle.close()
  results.push({ id: row.header.id, workspace: row.header.cwd, events: read.events.length, open: opened - start, read: readAt - opened, total: readAt - start })
}
results.sort((a, b) => b.total - a.total)
for (const result of results.slice(0, 10)) console.log(`${result.total.toFixed(0)}ms open=${result.open.toFixed(0)} read=${result.read.toFixed(0)} events=${result.events} ${result.workspace}`)
console.log(`sum=${results.reduce((n, r) => n + r.total, 0).toFixed(0)}ms`)

let all = 0
const foldStart = performance.now()
for (const row of rows) {
  const handle = await store.open(row.header.id, 'read')
  const read = await handle.read(0)
  all += read.events.length
  await handle.close()
}
console.log(`second pass ${(performance.now() - foldStart).toFixed(0)}ms events=${all}`)
await fiber.dispose()
