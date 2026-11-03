import { writeFileSync } from 'node:fs'

const CDP = process.argv[2] ?? 'http://127.0.0.1:9236'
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

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails !== undefined) {
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
  }
  return result.result?.value
}

async function shot(name) {
  const image = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(`.scratch/${name}.png`, Buffer.from(image.data, 'base64'))
}

async function mouse(type, x, y, buttons = 0) {
  await send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: type === 'mouseMoved' && buttons === 0 ? 'none' : 'left',
    buttons,
    clickCount: type === 'mouseMoved' ? 0 : 1,
  })
}

await send('Runtime.enable')
await send('Page.enable')
await new Promise(resolve => setTimeout(resolve, 250))

const geometry = await evaluate(`(() => {
  const box = selector => {
    const rect = document.querySelector(selector).getBoundingClientRect();
    return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
  };
  return {
    track: box('.dsc-effort-track'),
    knob: box('.dsc-effort-knob'),
    help: box('.dsc-effort-help'),
  };
})()`)

await mouse('mouseMoved', geometry.help.left + geometry.help.width / 2, geometry.help.top + geometry.help.height / 2)
await new Promise(resolve => setTimeout(resolve, 250))
await shot('effort-final-hover')

const startX = geometry.knob.left + geometry.knob.width / 2
const y = geometry.track.top + geometry.track.height / 2
const endX = geometry.track.left + 8
await mouse('mouseMoved', startX, y)
await mouse('mousePressed', startX, y, 1)
for (let step = 1; step <= 12; step += 1) {
  await mouse('mouseMoved', startX + ((endX - startX) * step) / 12, y, 1)
  await new Promise(resolve => setTimeout(resolve, 24))
}
await mouse('mouseReleased', endX, y)
await new Promise(resolve => setTimeout(resolve, 300))
await shot('effort-final-light-low')

const afterDrag = await evaluate(`(() => ({
  trigger: document.querySelector('.dsc-effort-trigger').textContent,
  now: document.querySelector('.dsc-effort-track').getAttribute('aria-valuenow'),
  value: document.querySelector('.dsc-effort-value').textContent,
  left: getComputedStyle(document.querySelector('.dsc-effort-knob')).left,
}))()`)

await evaluate(`document.body.setAttribute('data-ds-dark-theme', 'true'); true`)
await new Promise(resolve => setTimeout(resolve, 200))
await shot('effort-final-dark-low')

const highX = geometry.track.left + geometry.track.width / 2
await mouse('mousePressed', highX, y, 1)
await mouse('mouseReleased', highX, y)
await new Promise(resolve => setTimeout(resolve, 300))
await shot('effort-final-dark-high')

const afterClick = await evaluate(`(() => ({
  trigger: document.querySelector('.dsc-effort-trigger').textContent,
  now: document.querySelector('.dsc-effort-track').getAttribute('aria-valuenow'),
  value: document.querySelector('.dsc-effort-value').textContent,
  left: getComputedStyle(document.querySelector('.dsc-effort-knob')).left,
}))()`)

console.log(JSON.stringify({ geometry, afterDrag, afterClick }, null, 2))
socket.close()
