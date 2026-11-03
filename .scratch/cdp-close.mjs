const CDP = process.argv[2] ?? 'http://127.0.0.1:9236'
const version = await (await fetch(`${CDP}/json/version`)).json()
const socket = new WebSocket(version.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})
socket.send(JSON.stringify({ id: 1, method: 'Browser.close' }))
await new Promise(resolve => setTimeout(resolve, 250))
socket.close()
