import { createHash, createHmac } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const DSH_BASE = process.argv[2] ?? 'http://127.0.0.1:53412/'
const CDP = process.argv[3] ?? 'http://127.0.0.1:9231'
const SESSION_TEXT = process.argv[4] ?? ''
const OPEN_CONTROL = process.argv[5] ?? ''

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
    consoleLines.push({
      type: message.params.type,
      text: message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' '),
    })
  }
  if (message.method === 'Runtime.exceptionThrown') {
    consoleLines.push({
      type: 'exception',
      text: message.params.exceptionDetails.text,
      detail: message.params.exceptionDetails.exception?.description,
    })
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
  if (result.exceptionDetails !== undefined) throw new Error(result.exceptionDetails.text)
  return result.result?.value
}

await send('Page.enable')
await send('Runtime.enable')
await send('Network.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 1440,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
})
await send('Network.setCookie', {
  name: cookieName,
  value: cookieValue,
  url: DSH_BASE,
  httpOnly: true,
  sameSite: 'Strict',
})
await send('Page.navigate', { url: DSH_BASE })
await new Promise(resolve => setTimeout(resolve, 6500))

if (SESSION_TEXT !== '') {
  await evaluate(`(() => {
    const target = [...document.querySelectorAll('[data-slot="sidebar"] button, [data-slot="sidebar"] [role="button"], [data-slot="sidebar"] a')]
      .find(element => (element.textContent ?? '').includes(${JSON.stringify(SESSION_TEXT)}));
    target?.click();
    return target?.outerHTML?.slice(0, 300) ?? null;
  })()`)
  await new Promise(resolve => setTimeout(resolve, 3500))
}

if (OPEN_CONTROL !== '') {
  await evaluate(`(() => {
    const selector = ${JSON.stringify(`.dsc-${OPEN_CONTROL}-trigger`)};
    const target = document.querySelector(selector);
    target?.click();
    return target?.outerHTML?.slice(0, 300) ?? null;
  })()`)
  await new Promise(resolve => setTimeout(resolve, 500))
}

const result = await evaluate(`(() => {
  const rect = element => {
    if (element === null) return null;
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      x: Math.round(box.x),
      y: Math.round(box.y),
      width: Math.round(box.width),
      height: Math.round(box.height),
      display: style.display,
      visibility: style.visibility,
      opacity: style.opacity,
      overflow: style.overflow,
      fontSize: style.fontSize,
      color: style.color,
      background: style.backgroundColor,
      text: (element.textContent ?? '').trim().slice(0, 160),
    };
  };
  const all = selector => [...document.querySelectorAll(selector)];
  const bodyAttrs = Object.fromEntries([...document.body.attributes].map(attr => [attr.name, attr.value]));
  return {
    title: document.title,
    url: location.href,
    bodyAttrs,
    slots: all('[data-slot]').map(element => ({
      slot: element.getAttribute('data-slot'),
      rect: rect(element),
    })).filter(item => /conversation|composer|model|effort|permission|context/i.test(item.slot ?? '')),
    composer: {
      card: rect(document.querySelector('[data-composer-card]')),
      root: rect(document.querySelector('[data-composer-card]')?.parentElement ?? null),
      row: rect(document.querySelector('[data-composer-card] > [class*="_row"]')),
      tools: rect(document.querySelector('[data-composer-card] [class*="_tools"]')),
      trailing: rect(document.querySelector('[data-composer-card] [class*="_trailing"]')),
      dock: rect(document.querySelector('[data-composer-dock]')),
      modelSlot: rect(document.querySelector('[data-slot="conversation.input.model"]')),
      modelHost: rect(document.querySelector('[data-dsc-model-host]')),
      modelTrigger: rect(document.querySelector('.dsc-model-trigger')),
      effortSlot: rect(document.querySelector('[data-slot="conversation.input.effort"]')),
      effortHost: rect(document.querySelector('[data-dsc-effort-host]')),
      effortTrigger: rect(document.querySelector('.dsc-effort-trigger')),
      permissionSlot: rect(document.querySelector('[data-slot="conversation.input.permission"]')),
      permissionHost: rect(document.querySelector('[data-dsc-permission-host]')),
      permissionTrigger: rect(document.querySelector('.dsc-permission-trigger')),
      contextSlot: rect(document.querySelector('[data-slot="conversation.input.context"]')),
      contextHost: rect(document.querySelector('[data-dsc-context-host]')),
      contextRing: rect(document.querySelector('.dsc-context-ring')),
      nativeHidden: all('[data-slot^="conversation.input."] > [hidden]').map(element => ({
        slot: element.parentElement?.getAttribute('data-slot'),
        text: (element.textContent ?? '').trim().slice(0, 120),
      })),
    },
    models: all('.dsc-model-trigger').map(rect),
    consoleLines: [],
  };
})()`)

const shot = await send('Page.captureScreenshot', { format: 'png' })
const suffix = OPEN_CONTROL === '' ? '' : `-${OPEN_CONTROL}`
writeFileSync(`.scratch/live-inspect${suffix}.png`, Buffer.from(shot.data, 'base64'))
writeFileSync(`.scratch/live-inspect${suffix}.json`, JSON.stringify({ result, consoleLines }, null, 2))
console.log(JSON.stringify({ result, consoleLines }, null, 2))
socket.close()
