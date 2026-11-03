const targets = await (await fetch('http://127.0.0.1:9229/json/list')).json()
const target = targets.find(entry => entry.type === 'page' && entry.title === 'DeepClaude sidebar fixture')
if (target === undefined) throw new Error('sidebar fixture page not found')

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

await send('Page.reload')
await new Promise(resolve => setTimeout(resolve, 1200))
await send('Runtime.evaluate', {
  expression: `(() => {
    document.body.setAttribute('data-ds-dark-theme', 'true');
    return true;
  })()`,
  returnByValue: true,
})
await new Promise(resolve => setTimeout(resolve, 400))
const shot = await send('Page.captureScreenshot', { format: 'png' })
await import('node:fs/promises').then(fs => fs.writeFile('.scratch/sidebar-dark.png', Buffer.from(shot.data, 'base64')))
socket.close()
