import { writeFileSync } from 'node:fs'

const CDP = 'http://127.0.0.1:9227'
const targets = await (await fetch(`${CDP}/json/list`)).json()
const target = targets.find(entry => entry.type === 'page')
if (target === undefined) throw new Error('no page target')
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})

let nextId = 0
const pending = new Map()
const events = []
socket.addEventListener('message', event => {
  const message = JSON.parse(String(event.data))
  if (message.id !== undefined) {
    const waiter = pending.get(message.id)
    if (waiter === undefined) return
    pending.delete(message.id)
    if (message.error !== undefined) waiter.reject(new Error(JSON.stringify(message.error)))
    else waiter.resolve(message.result)
    return
  }
  if (message.method === 'Runtime.consoleAPICalled') {
    events.push({
      method: message.method,
      type: message.params.type,
      text: message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' '),
    })
  }
  if (message.method === 'Runtime.exceptionThrown') {
    events.push({
      method: message.method,
      type: 'exception',
      text: message.params.exceptionDetails.text,
      detail: message.params.exceptionDetails.exception?.description,
    })
  }
  if (message.method === 'Log.entryAdded') {
    events.push({
      method: message.method,
      type: message.params.entry.level,
      text: message.params.entry.text,
      url: message.params.entry.url,
    })
  }
})

function send(method, params = {}) {
  nextId += 1
  const id = nextId
  socket.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
}

await send('Runtime.enable')
await send('Log.enable')
await send('Page.enable')
await send('Page.reload')
await new Promise(resolve => setTimeout(resolve, 12_000))

const result = await send('Runtime.evaluate', {
  expression: `(() => ({
    title: document.title,
    body: document.body.innerText.slice(0, 2000),
    bodyAttrs: Object.fromEntries([...document.body.attributes].map(attribute => [attribute.name, attribute.value])),
    styles: [...document.querySelectorAll('style')].map(style => style.getAttributeNames()).filter(names => names.some(name => name.startsWith('data-dsc-'))),
    bootReady: typeof globalThis.__DSH_BOOT_READY__,
  }))()`,
  returnByValue: true,
  awaitPromise: true,
})
const shot = await send('Page.captureScreenshot', { format: 'png' })
writeFileSync('.scratch/reload-debug.png', Buffer.from(shot.data, 'base64'))
writeFileSync('.scratch/reload-debug.json', JSON.stringify({ result: result.result?.value, events }, null, 2))
console.log(JSON.stringify({ result: result.result?.value, events }, null, 2))
socket.close()
