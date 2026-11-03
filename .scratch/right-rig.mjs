// Live rig for the right sidebar: authenticate against the running DSH server,
// open the app in a headless Chrome page, then run an inspection expression and
// capture a screenshot. The auth cookie is the same HMAC scheme the host mints
// for a browser session; the secret lives in ~/.dsh/.credentials.yaml.
import { createHash, createHmac } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const DSH_BASE = process.env.DSH_BASE ?? 'http://127.0.0.1:64879/'
const CDP = process.env.CDP ?? 'http://127.0.0.1:9231'
const WIDTH = Number(process.env.RIG_WIDTH ?? 1440)
const HEIGHT = Number(process.env.RIG_HEIGHT ?? 900)
const EXPR_FILE = process.env.RIG_EXPR ?? ''
const SHOT = process.env.RIG_SHOT ?? ''
const WAIT = Number(process.env.RIG_WAIT ?? 9000)
const PRE = process.env.RIG_PRE ?? ''

function base64url(value) {
  return Buffer.from(value).toString('base64').replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '')
}

function readSecret() {
  const lines = readFileSync(join(homedir(), '.dsh', '.credentials.yaml'), 'utf8').split(/\r?\n/u)
  const start = lines.findIndex(line => line.includes('client-connection/browser-session:'))
  if (start < 0) throw new Error('browser-session record missing')
  for (let index = start + 1; index < lines.length; index += 1) {
    const match = /^\s+secret:\s*([A-Za-z0-9_-]+)\s*$/u.exec(lines[index])
    if (match !== null) return Buffer.from(match[1], 'base64url')
  }
  throw new Error('browser-session secret missing')
}

const authority = new URL(DSH_BASE).host
const secret = readSecret()
const now = Date.now()
const body = base64url(JSON.stringify({ version: 1, authority, issuedAt: now, expiresAt: now + 86_400_000 }))
const cookieValue = `v1.${body}.${base64url(createHmac('sha256', secret).update(body).digest())}`
const cookieName = `dsh-auth-${base64url(createHash('sha256').update(authority).digest())}`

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
const consoleLines = []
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
    consoleLines.push({ type: message.params.type, text: message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' ') })
  }
  if (message.method === 'Runtime.exceptionThrown') {
    consoleLines.push({ type: 'exception', text: message.params.exceptionDetails.text, detail: message.params.exceptionDetails.exception?.description })
  }
})

function send(method, params = {}) {
  nextId += 1
  const id = nextId
  socket.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails !== undefined) {
    throw new Error(`${result.exceptionDetails.text}: ${result.exceptionDetails.exception?.description ?? ''}`)
  }
  return result.result?.value
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

/* A real pointer gesture, so the page's own pointerdown/move/up path runs. */
async function drag(from, to, steps) {
  const at = (x, y, type, buttons) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && buttons === 0 ? 'none' : 'left', buttons, clickCount: 1 })
  await at(from[0], from[1], 'mouseMoved', 0)
  await at(from[0], from[1], 'mousePressed', 1)
  for (let step = 1; step <= steps; step += 1) {
    const x = from[0] + ((to[0] - from[0]) * step) / steps
    const y = from[1] + ((to[1] - from[1]) * step) / steps
    await at(x, y, 'mouseMoved', 1)
    await sleep(16)
  }
  await at(to[0], to[1], 'mouseReleased', 0)
}

await send('Page.enable')
await send('Runtime.enable')
await send('Network.enable')
await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false })
await send('Network.setCookie', { name: cookieName, value: cookieValue, url: DSH_BASE, httpOnly: true, sameSite: 'Strict' })
await send('Page.navigate', { url: DSH_BASE })
await sleep(WAIT)

let preResult = null
if (PRE !== '') {
  if (process.env.RIG_DX !== undefined) await evaluate(`window.__RIG_DX = ${Number(process.env.RIG_DX)}`)
  if (process.env.RIG_GRAB !== undefined) await evaluate(`window.__RIG_GRAB = ${JSON.stringify(process.env.RIG_GRAB)}`)
  if (process.env.RIG_CLICK !== undefined) await evaluate(`window.__RIG_CLICK = ${Number(process.env.RIG_CLICK)}`)
  preResult = await evaluate(readFileSync(PRE, 'utf8'))
  if (preResult !== undefined && preResult !== null) console.error('PRE ' + JSON.stringify(preResult))
  /* A click only starts the host's work: let the pane it opened settle before
     the expression reads the DOM and the screenshot records the frame. */
  await sleep(Number(process.env.RIG_SETTLE ?? 3000))
  /* A PRE that reports `drag: [from, to]` gets a real pointer gesture before
     the expression runs. */
  const gesture = preResult?.drag
  if (Array.isArray(gesture) && gesture.length === 2) {
    await drag(gesture[0], gesture[1], Number(process.env.RIG_DRAG_STEPS ?? 10))
    await sleep(Number(process.env.RIG_DRAG_SETTLE ?? 400))
  }
}

const result = EXPR_FILE === '' ? null : await evaluate(readFileSync(EXPR_FILE, 'utf8'))

if (SHOT !== '') {
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(SHOT, Buffer.from(shot.data, 'base64'))
}

if (result !== null) console.log(JSON.stringify({ result, consoleLines }, null, 2))
else console.log(JSON.stringify({ consoleLines }, null, 2))
socket.close()
