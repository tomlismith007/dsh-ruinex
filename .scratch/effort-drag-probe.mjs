import { writeFileSync } from 'node:fs'

const CDP = process.argv[2] ?? 'http://127.0.0.1:9235'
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

await send('Runtime.enable')
await send('Page.enable')
await new Promise(resolve => setTimeout(resolve, 500))

const before = await evaluate(`(() => {
  const slider = document.querySelector('.dsc-effort-slider');
  const popover = document.querySelector('.dsc-effort-popover');
  const box = slider.getBoundingClientRect();
  const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return {
    slider: { x: box.x, y: box.y, width: box.width, height: box.height, value: slider.value },
    popover: popover === null ? null : (() => {
      const rect = popover.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    })(),
    hit: top === null ? null : { tag: top.tagName, cls: top.className },
    trigger: document.querySelector('.dsc-effort-trigger')?.textContent,
    bodyDebug: document.body.getAttribute('data-debug'),
  };
})()`)

const slider = before.slider
const startX = slider.x + 8 + (slider.width - 16) * (Number(slider.value) / 2)
const y = slider.y + slider.height / 2
const endX = slider.x + 10

console.log('move', { startX, endX, y })
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: startX, y, button: 'none', buttons: 0 })
console.log('press')
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: startX, y, button: 'left', buttons: 1, clickCount: 1 })
console.log('pressed')
for (let step = 1; step <= 8; step += 1) {
  const x = startX + ((endX - startX) * step) / 8
  console.log('drag', step, Math.round(x))
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 })
  await new Promise(resolve => setTimeout(resolve, 40))
}
console.log('release')
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: endX, y, button: 'left', buttons: 0, clickCount: 1 })
console.log('released')
await new Promise(resolve => setTimeout(resolve, 500))

const after = await evaluate(`(() => ({
  value: document.querySelector('.dsc-effort-slider')?.value,
  trigger: document.querySelector('.dsc-effort-trigger')?.textContent,
  open: document.querySelector('.dsc-effort-trigger')?.getAttribute('aria-expanded'),
  selected: [...document.querySelectorAll('.dsc-effort-scale-label')].map(node => ({
    text: node.textContent,
    cls: node.className,
  })),
}))()`)

console.log(JSON.stringify({ before, startX, endX, after }, null, 2))
socket.close()
