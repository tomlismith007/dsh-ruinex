import { writeFileSync } from 'node:fs'

const CDP = process.argv[2] ?? 'http://127.0.0.1:9237'
const targets = await (await fetch(`${CDP}/json/list`)).json()
const target = targets.find(entry => entry.type === 'page' && entry.url.includes('conversation-fixture'))
if (target === undefined) throw new Error('no conversation fixture target')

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

async function move(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 })
}

await send('Runtime.enable')
await send('Page.enable')
await send('Page.reload')
await new Promise(resolve => setTimeout(resolve, 1200))
await shot('conversation-body-light')

const rects = await evaluate(`(() => {
  const rect = selector => {
    const box = document.querySelector(selector).getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  };
  return { paragraph: rect('.markdown p'), tail: rect('[data-turn-tail]') };
})()`)

await move(rects.paragraph.x + 120, rects.paragraph.y + 10)
await new Promise(resolve => setTimeout(resolve, 180))
await shot('conversation-body-light-hover')
const lightActions = await evaluate(`getComputedStyle(document.querySelector('[data-turn-tail] [data-clock="end"]')).opacity`)

await evaluate(`document.body.setAttribute('data-ds-dark-theme', 'true'); true`)
await new Promise(resolve => setTimeout(resolve, 220))
await shot('conversation-body-dark-hover')

console.log(JSON.stringify({ rects, lightActions }, null, 2))
socket.close()
