import { readFileSync } from 'node:fs'

const CDP = process.env.CDP ?? 'http://127.0.0.1:9235'
const expression = process.argv[2]?.startsWith('@')
  ? readFileSync(process.argv[2].slice(1), 'utf8')
  : (process.argv[2] ?? 'document.title')
const targets = await (await fetch(`${CDP}/json/list`)).json()
const target = targets.find(entry => entry.type === 'page' && entry.url.includes('composer-fixture'))
if (target === undefined) throw new Error('no fixture page target')

const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})

let nextId = 0
const pending = new Map()
socket.addEventListener('message', event => {
  const message = JSON.parse(String(event.data))
  if (message.id === undefined) return
  const waiter = pending.get(message.id)
  if (waiter === undefined) return
  pending.delete(message.id)
  if (message.error !== undefined) waiter.reject(new Error(JSON.stringify(message.error)))
  else waiter.resolve(message.result)
})

function send(method, params = {}) {
  nextId += 1
  const id = nextId
  socket.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
}

await send('Runtime.enable')
const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
console.log(JSON.stringify(result, null, 2))
socket.close()
