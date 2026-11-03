import { createHash, createHmac } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const DSH_BASE = process.env.DSH_BASE ?? 'http://127.0.0.1:64879/'
const CDP = process.env.CDP ?? 'http://127.0.0.1:9333'
const screenshot = process.env.SHOT ?? '.scratch/dsh-web-live.png'
const expression = process.env.EXPRESSION ?? 'document.title'

function base64url(value) { return Buffer.from(value).toString('base64').replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '') }
const lines = readFileSync(join(homedir(), '.dsh', '.credentials.yaml'), 'utf8').split(/\r?\n/u)
const start = lines.findIndex(line => line.includes('client-connection/browser-session:'))
let secret
for (let i = start + 1; i < lines.length; i += 1) {
  const match = /^\s+secret:\s*([A-Za-z0-9_-]+)\s*$/u.exec(lines[i])
  if (match) { secret = Buffer.from(match[1], 'base64url'); break }
}
if (!secret) throw new Error('browser-session secret missing')
const authority = new URL(DSH_BASE).host
const now = Date.now()
const body = base64url(JSON.stringify({ version: 1, authority, issuedAt: now, expiresAt: now + 86400000 }))
const cookieValue = `v1.${body}.${base64url(createHmac('sha256', secret).update(body).digest())}`
const cookieName = `dsh-auth-${base64url(createHash('sha256').update(authority).digest())}`

const targets = await (await fetch(`${CDP}/json/list`)).json()
const target = targets.find(entry => entry.type === 'page')
if (!target) throw new Error('no page target')
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})
let nextId = 0
const pending = new Map()
const consoleLines = []
socket.addEventListener('message', event => {
  const message = JSON.parse(String(event.data))
  if (message.id !== undefined) {
    const waiter = pending.get(message.id)
    if (waiter) { pending.delete(message.id); message.error ? waiter.reject(new Error(JSON.stringify(message.error))) : waiter.resolve(message.result) }
    return
  }
  if (message.method === 'Runtime.consoleAPICalled') consoleLines.push({ type: message.params.type, text: message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' ') })
  if (message.method === 'Runtime.exceptionThrown') consoleLines.push({ type: 'exception', text: message.params.exceptionDetails.text, detail: message.params.exceptionDetails.exception?.description })
})
function send(method, params = {}) {
  nextId += 1
  const id = nextId
  socket.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
}
await send('Page.enable')
await send('Runtime.enable')
await send('Network.enable')
await send('Network.setCookie', { name: cookieName, value: cookieValue, url: DSH_BASE, httpOnly: true, sameSite: 'Strict' })
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
await send('Page.navigate', { url: DSH_BASE })
await new Promise(resolve => setTimeout(resolve, 9000))
const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
writeFileSync('.scratch/dsh-web-inspect.json', JSON.stringify({ result: result.result?.value, consoleLines }, null, 2))
if (screenshot) {
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(screenshot, Buffer.from(shot.data, 'base64'))
}
socket.close()
console.log('wrote .scratch/dsh-web-inspect.json')
