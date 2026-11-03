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
await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setEmulatedMedia', {
  features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
})
await send('Page.reload')
await new Promise(resolve => setTimeout(resolve, 1800))
const result = await send('Runtime.evaluate', {
  expression: `(() => {
    const canvas = document.querySelector('.dsc-effort-pixels');
    return {
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      canvas: canvas !== null,
      animation: canvas === null ? null : getComputedStyle(canvas).animationName,
      opacity: canvas === null ? null : getComputedStyle(canvas).opacity,
      trigger: document.querySelector('.dsc-effort-trigger')?.textContent,
    };
  })()`,
  returnByValue: true,
})
const image = await send('Page.captureScreenshot', { format: 'png' })
writeFileSync('.scratch/effort-pixels-reduced.png', Buffer.from(image.data, 'base64'))
console.log(JSON.stringify(result.result?.value, null, 2))
socket.close()
