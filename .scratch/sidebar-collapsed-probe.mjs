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
    const root = document.querySelector('.wtg9ga_root');
    const logo = document.querySelector('.wtg9ga_logoRow');
    root.classList.add('wtg9ga_collapsed');
    root.style.padding = '18px 10px 6px';
    document.querySelector('.shell').style.gridTemplateColumns = '56px minmax(0, 1fr)';
    logo.querySelector('.wtg9ga_brand')?.remove();
    logo.append(document.createElement('i'));
    logo.lastElementChild.remove();
    return true;
  })()`,
  returnByValue: true,
})
await new Promise(resolve => setTimeout(resolve, 500))

const evaluation = await send('Runtime.evaluate', {
  expression: `(() => {
    const search = document.querySelector('[data-dsc-search-entry]');
    const logo = document.querySelector('.wtg9ga_logoRow');
    const style = element => {
      const computed = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        rect: [Math.round(rect.x), Math.round(rect.y), Math.round(rect.width), Math.round(rect.height)],
        opacity: computed.opacity,
        visibility: computed.visibility,
        display: computed.display,
        margin: computed.margin,
        padding: computed.padding,
      };
    };
    return {
      search: style(search),
      logo: style(logo),
      parent: search.parentElement?.className ?? null,
      previous: search.previousElementSibling?.className ?? null,
    };
  })()`,
  returnByValue: true,
})

const shot = await send('Page.captureScreenshot', { format: 'png' })
await import('node:fs/promises').then(fs => fs.writeFile('.scratch/sidebar-collapsed.png', Buffer.from(shot.data, 'base64')))
console.log(JSON.stringify(evaluation.result?.value, null, 2))
socket.close()
