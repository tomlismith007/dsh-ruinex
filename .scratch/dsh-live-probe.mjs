import { createHash, createHmac } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const DSH_BASE = 'http://127.0.0.1:62324/'
const CDP = 'http://127.0.0.1:9227'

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
    if (waiter !== undefined) {
      pending.delete(message.id)
      if (message.error !== undefined) waiter.reject(new Error(JSON.stringify(message.error)))
      else waiter.resolve(message.result)
    }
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

await send('Page.enable')
await send('Runtime.enable')
await send('Network.enable')
await send('Network.setCookie', {
  name: cookieName,
  value: cookieValue,
  url: DSH_BASE,
  httpOnly: true,
  sameSite: 'Strict',
})
console.log('step navigate')
await send('Page.navigate', { url: DSH_BASE })
await new Promise(resolve => setTimeout(resolve, 4000))
console.log('step dismiss')
await send('Runtime.evaluate', { expression: `(() => { const b=[...document.querySelectorAll('button')].find(el => (el.textContent ?? '').includes('继续')); b?.click(); return !!b; })()`, returnByValue: true })
await new Promise(resolve => setTimeout(resolve, 1200))
console.log('step expand')
await send('Runtime.evaluate', { expression: `(() => { const t=document.querySelector('[data-slot="sidebar.toggle.badge"]') ?? document.querySelector('.wtg9ga_toggle'); t?.click(); return !!t; })()`, returnByValue: true })
await new Promise(resolve => setTimeout(resolve, 1200))
await send('Runtime.evaluate', { expression: `(() => { const leaf=[...document.querySelectorAll('[data-slot="sidebar"] *')].find(el => false); const target=leaf?.closest('button,[role=button],a') ?? leaf?.parentElement; target?.click(); return target?.outerHTML?.slice(0,120) ?? null; })()`, returnByValue: true })
await new Promise(resolve => setTimeout(resolve, 1800))
await send('Runtime.evaluate', { expression: `(() => { const leaf=[...document.querySelectorAll('[data-slot="sidebar"] button')].find(el => /更多|More/i.test((el.textContent ?? '').trim())); const target=leaf ?? null; target?.click(); return target?.tagName ?? null; })()`, returnByValue: true })

await new Promise(resolve => setTimeout(resolve, 1800))

const expression = `(() => {
  const q = selector => document.querySelectorAll(selector).length;
  const attrs = name => document.body.getAttribute(name);
  return {
    title: document.title,
    url: location.href,
    ua: navigator.userAgent,
    htmlPlatform: document.documentElement.dataset.platform ?? null,
    slotsList: [...document.querySelectorAll('[data-slot]')].map(el => ({ slot: el.getAttribute('data-slot'), tag: el.tagName, cls: String(el.className).slice(0, 120) })),
    bodyAttrs: Object.fromEntries([...document.body.attributes].map(attr => [attr.name, attr.value])),
    markers: {
      deepclaude: attrs('data-dsh-deepclaude'),
      dscTheme: attrs('data-dsc-theme'),
      dark: attrs('data-ds-dark-theme'),
      build: attrs('data-dsc-host-build'),
      support: attrs('data-dsc-host-support'),
      rightSidebar: attrs('data-dsc-right-sidebar'),
      bottom: attrs('data-dsc-bottom-workbench'),
    },
    slots: {
      sidebar: q('[data-slot="sidebar"]'),
      sidebarRows: q('[data-row-key^="session:"]'),
      mainConversation: q('[data-slot="main.conversation"]'),
      headerUtilities: q('[data-slot="conversation.session.header.utilities"]'),
      model: q('[data-slot="conversation.input.model"]'),
      effort: q('[data-slot="conversation.input.effort"]'),
      permission: q('[data-slot="conversation.input.permission"]'),
      context: q('[data-slot="conversation.input.context"]'),
      dialogs: [...document.querySelectorAll('[role="dialog"]')].map(el => ({ text: (el.textContent ?? '').slice(0, 500), hasTheme: el.querySelector('[data-dsc-settings]') !== null })),
    sidebarVerify: (() => { const search=document.querySelector('[data-dsc-search-entry]'); const action=document.querySelector('.dsc-sidebar-action-row'); const newSession=[...document.querySelectorAll('[data-slot="sidebar"] button')].find(b => /新会话|New session/i.test(b.textContent ?? '')); const rect = el => { if (!el) return null; const r=el.getBoundingClientRect(); return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]; }; return { search: !!search, searchRect: rect(search), searchAfterNewSession: search !== null && newSession !== null && search.previousElementSibling === newSession, actionRow: !!action, actionText: action?.textContent ?? null, actionRect: rect(action), menuOpen: document.querySelector('[role="menu"]') !== null }; })(),
    leftovers: [...document.querySelectorAll('[data-dsc-group-heading], [data-dsc-group], [data-dsc-group-hidden], [data-dsc-grouped], [data-dsc-search-entry], [data-dsc-edit-sidebar], .dsc-sidebar-action-row, style[data-dsc-base-tokens], style[data-dsc-theme-tokens], style[data-dsc-search-style], style[data-dsc-sidebar-groups], style[data-dsc-sidebar-editor-style]')].map(el => ({ tag: el.tagName, cls: String(el.className).slice(0,60), attrs: [...el.attributes].map(a => a.name), text: (el.textContent ?? '').trim().slice(0,40) })),
    sidebarLayout: (() => { const side=document.querySelector('[data-slot="sidebar"]'); const column=side?.querySelector('[class*="_root"]') ?? side; const ws=document.querySelector('[data-slot="sidebar.workspaces"]'); const info = el => { if (!el) return null; const r=el.getBoundingClientRect(); const c=getComputedStyle(el); return { rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)], display:c.display, visibility:c.visibility, overflow:c.overflow, position:c.position, maxHeight:c.maxHeight }; }; return { side: info(side), column: info(column), workspaces: info(ws) }; })() menuOpen: document.querySelector('[role="menu"]') !== null, zoom: getComputedStyle(document.documentElement).zoom, devicePixelRatio }; })(),
    sidebarHtml: (() => { const s=document.querySelector('[data-slot="sidebar"]'); if (!s) return null; return { cls: String(s.className), text: (s.textContent ?? '').slice(0,500), rowKeys: [...s.querySelectorAll('[data-row-key]')].map(r => r.getAttribute('data-row-key')).slice(0,12), buttons: [...s.querySelectorAll('button')].map(b => ({ text: (b.textContent ?? '').trim().slice(0,40), cls: String(b.className).slice(0,80), slot: b.getAttribute('data-slot') })).slice(0,20), workspaceSlots: [...s.querySelectorAll('[data-slot*="workspace" i]')].map(e => ({ slot: e.getAttribute('data-slot'), text: (e.textContent ?? '').trim().slice(0,60), hidden: e.getBoundingClientRect().height === 0 })) }; })(),
    settingsSection: q('[data-slot="settings.section"]'),
      rightPanel: q('[data-sidebar-right-panel]'),
      bottomPanel: q('[data-dsh-bottom-panel]'),
    },
    themeNodes: {
      tokenStyle: q('style[data-dsc-theme-tokens]'),
      settingsStyle: q('style[data-dsc-settings-style]'),
      settingsHost: q('[data-dsc-settings-host]'),
      searchEntry: q('[data-dsc-search-entry]'),
      modelPicker: q('[data-dsc-model-picker]'),
      effort: q('.dsc-effort-slider'),
      permission: q('[data-dsc-permission]'),
      context: q('[data-dsc-context]'),
      browserEntry: q('[data-dsc-browser-entry]'),
      scrollPill: q('[data-dsc-scroll-pill]'),
      groupHeadings: q('[data-dsc-group-heading]'),
      editSidebar: q('[data-dsc-edit-sidebar]'),
      headerUtility: q('[data-dsc-header-utility]'),
      notice: q('[data-dsc-tool-call]'),
    },
    classes: [...new Set([...document.querySelectorAll('[class]')].flatMap(node => [...node.classList]))].filter(name => !name.startsWith('dsc-')).slice(0, 40),
    settingsText: document.querySelector('[data-dsc-settings]')?.textContent?.slice(0, 300) ?? null,
    sidebarText: document.querySelector('[data-slot="sidebar"]')?.textContent?.slice(0, 800) ?? null,
    pageText: document.querySelector('[data-slot="main.conversation"]')?.textContent?.slice(0, 600) ?? null,
    dialogs: [...document.querySelectorAll('[role="dialog"]')].map(el => ({ text: (el.textContent ?? '').slice(0, 500), hasTheme: el.querySelector('[data-dsc-settings]') !== null })),
    sidebarVerify: (() => { const search=document.querySelector('[data-dsc-search-entry]'); const action=document.querySelector('.dsc-sidebar-action-row'); const newSession=[...document.querySelectorAll('[data-slot="sidebar"] button')].find(b => /新会话|New session/i.test(b.textContent ?? '')); const rect = el => { if (!el) return null; const r=el.getBoundingClientRect(); return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]; }; return { search: !!search, searchRect: rect(search), searchAfterNewSession: search !== null && newSession !== null && search.previousElementSibling === newSession, actionRow: !!action, actionText: action?.textContent ?? null, actionRect: rect(action), menuOpen: document.querySelector('[role="menu"]') !== null }; })(),
    leftovers: [...document.querySelectorAll('[data-dsc-group-heading], [data-dsc-group], [data-dsc-group-hidden], [data-dsc-grouped], [data-dsc-search-entry], [data-dsc-edit-sidebar], .dsc-sidebar-action-row, style[data-dsc-base-tokens], style[data-dsc-theme-tokens], style[data-dsc-search-style], style[data-dsc-sidebar-groups], style[data-dsc-sidebar-editor-style]')].map(el => ({ tag: el.tagName, cls: String(el.className).slice(0,60), attrs: [...el.attributes].map(a => a.name), text: (el.textContent ?? '').trim().slice(0,40) })),
    sidebarLayout: (() => { const side=document.querySelector('[data-slot="sidebar"]'); const column=side?.querySelector('[class*="_root"]') ?? side; const ws=document.querySelector('[data-slot="sidebar.workspaces"]'); const info = el => { if (!el) return null; const r=el.getBoundingClientRect(); const c=getComputedStyle(el); return { rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)], display:c.display, visibility:c.visibility, overflow:c.overflow, position:c.position, maxHeight:c.maxHeight }; }; return { side: info(side), column: info(column), workspaces: info(ws), menuOpen: document.querySelector('[role="menu"]') !== null, zoom: getComputedStyle(document.documentElement).zoom, devicePixelRatio }; })() menuOpen: document.querySelector('[role="menu"]') !== null, zoom: getComputedStyle(document.documentElement).zoom, devicePixelRatio }; })(),
    sidebarHtml: (() => { const s=document.querySelector('[data-slot="sidebar"]'); if (!s) return null; return { cls: String(s.className), text: (s.textContent ?? '').slice(0,500), rowKeys: [...s.querySelectorAll('[data-row-key]')].map(r => r.getAttribute('data-row-key')).slice(0,12), buttons: [...s.querySelectorAll('button')].map(b => ({ text: (b.textContent ?? '').trim().slice(0,40), cls: String(b.className).slice(0,80), slot: b.getAttribute('data-slot') })).slice(0,20), workspaceSlots: [...s.querySelectorAll('[data-slot*="workspace" i]')].map(e => ({ slot: e.getAttribute('data-slot'), text: (e.textContent ?? '').trim().slice(0,60), hidden: e.getBoundingClientRect().height === 0 })) }; })(),
    settingsSection: [...document.querySelectorAll('[data-slot="settings.section"], [data-slot="settings"]')].map(el => ({ slot: el.getAttribute('data-slot'), childCount: el.children.length, text: (el.textContent ?? '').trim().slice(0, 200), hasTheme: el.querySelector('[data-dsc-settings]') !== null })),
    settingsDom: [...document.querySelectorAll('[data-slot*="settings" i], [data-slot*="plugin" i], [data-dsc-settings-host], [data-dsc-settings]')].map(el => ({ slot: el.getAttribute('data-slot'), attrs: [...el.attributes].map(a => a.name), childCount: el.children.length, text: (el.textContent ?? '').trim().slice(0, 120), rect: (() => { const r=el.getBoundingClientRect(); return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]; })() })),
    nodeInfo: ['[data-dsc-header-utility]','[data-dsc-browser-entry]','[data-dsc-search-entry]','[data-dsc-edit-sidebar]','[data-dsc-scroll-pill]'].map(selector => { const el=document.querySelector(selector); if (el === null) return null; const rect=el.getBoundingClientRect(); const style=getComputedStyle(el); return { selector, rect: [Math.round(rect.x), Math.round(rect.y), Math.round(rect.width), Math.round(rect.height)], display: style.display, visibility: style.visibility, opacity: style.opacity, text: (el.textContent ?? '').trim().slice(0, 30) }; }),
    buttons: [...document.querySelectorAll('button')].map(b => ({ text: (b.textContent ?? '').trim().slice(0, 40), slot: b.closest('[data-slot]')?.getAttribute('data-slot') ?? null })).filter(x => x.text).slice(0, 60),
  };
})()`
await send('Runtime.evaluate', { expression: `(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.querySelector('[role="menu"]')?.closest('[data-popover]')?.remove?.(); return true; })()`, returnByValue: true })
await new Promise(resolve => setTimeout(resolve, 500))
console.log('step evaluate')
const evaluation = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
writeFileSync('.scratch/dsh-live-probe.json', JSON.stringify({ result: evaluation.result?.value, consoleLines }, null, 2))
const shot = await send('Page.captureScreenshot', { format: 'png' })
writeFileSync('.scratch/dsh-live.png', Buffer.from(shot.data, 'base64'))
socket.close()
console.log('probe written')
