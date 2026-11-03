import { writeFileSync } from 'node:fs'
const CDP = process.argv[2] ?? 'http://127.0.0.1:9333'
const out = process.argv[3] ?? '.scratch/dsh-web-shot.png'
const targetUrl = process.env.TARGET_URL ?? 'http://127.0.0.1:64879'
const targets = await (await fetch(`${CDP}/json/list`)).json()
const target = targets.find(entry => entry.type === 'page' && entry.url.startsWith(targetUrl))
if (!target) throw new Error('no target')
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }) })
let id = 0
const pending = new Map()
socket.addEventListener('message', event => { const m = JSON.parse(String(event.data)); if (m.id !== undefined) { const w = pending.get(m.id); if (w) { pending.delete(m.id); m.error ? w.reject(new Error(JSON.stringify(m.error))) : w.resolve(m.result) } } })
const send = (method, params = {}) => { id += 1; socket.send(JSON.stringify({ id, method, params })); return new Promise((resolve, reject) => pending.set(id, { resolve, reject })) }
await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: Number(process.env.CDP_WIDTH ?? 1280),
  height: Number(process.env.CDP_HEIGHT ?? 820),
  deviceScaleFactor: 1,
  mobile: false,
})
await new Promise(r => setTimeout(r, 500))
const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
writeFileSync(out, Buffer.from(shot.data, 'base64'))
socket.close()
console.log('wrote', out)
