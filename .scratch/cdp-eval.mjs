import { readFileSync, writeFileSync } from 'node:fs'

const CDP = process.argv[2] ?? 'http://127.0.0.1:9231'
const expressionArg = process.argv[3] ?? 'document.title'
const expression = expressionArg.startsWith('@')
  ? readFileSync(expressionArg.slice(1), 'utf8')
  : expressionArg
const screenshotPath = process.argv[4] ?? ''

const targets = await (await fetch(`${CDP}/json/list`)).json()
const targetUrl = process.env.TARGET_URL ?? ''
const target = targets.find(entry => entry.type === 'page' && (targetUrl === '' || entry.url.startsWith(targetUrl)))
if (target === undefined) throw new Error('no page target')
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
if (process.env.CDP_WIDTH !== undefined || process.env.CDP_HEIGHT !== undefined) {
  await send('Emulation.setDeviceMetricsOverride', {
    width: Number(process.env.CDP_WIDTH ?? 1440),
    height: Number(process.env.CDP_HEIGHT ?? 900),
    deviceScaleFactor: 1,
    mobile: false,
  })
}
const result = await send('Runtime.evaluate', {
  expression,
  returnByValue: true,
  awaitPromise: true,
})
console.log(JSON.stringify(result, null, 2))

if (screenshotPath !== '') {
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(screenshotPath, Buffer.from(shot.data, 'base64'))
}

socket.close()
