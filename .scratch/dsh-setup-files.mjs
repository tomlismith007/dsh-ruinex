const CDP = process.env.CDP ?? 'http://127.0.0.1:9333'
const targetId = process.env.TARGET_ID ?? 'BB3EB51AC507D121A92774C650B18853'
const dark = process.env.DARK === '1'
const targets = await (await fetch(`${CDP}/json/list`)).json()
const t = targets.find(x => x.type === 'page' && x.id === targetId) ?? targets.find(x => x.type === 'page' && x.url.startsWith('http://127.0.0.1:64879'))
if (!t) throw new Error('no DSH page target')
const ws = new WebSocket(t.webSocketDebuggerUrl)
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }) })
let id = 0; const pending = new Map()
ws.addEventListener('message', e => { const m = JSON.parse(String(e.data)); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id) } })
const send = (method, params={}) => { id++; ws.send(JSON.stringify({id, method, params})); return new Promise(r => pending.set(id, r)) }
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value }
const sleep = ms => new Promise(r => setTimeout(r, ms))
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false })
await send('Page.reload')
await sleep(10000)
const visiblePanel = `[...document.querySelectorAll("[data-sidebar-right-panel]")].find(p=>p.getBoundingClientRect().width>0)`
const visibleHost = `[...(${visiblePanel})?.querySelectorAll("[data-dsh-native-tab-host]")??[]].find(h=>h.getBoundingClientRect().width>0)`
const clickSession = await ev(`(() => { const rows=[...document.querySelectorAll("[data-row-key^=\\"session:\\"]")]; const r=rows.find(x=>(x.textContent||"").includes("简单问候")) ?? rows[0]; r?.click(); return {clicked:!!r,text:(r?.textContent||"").trim().slice(0,40)}; })()`)
console.log('session', clickSession)
await sleep(1800)
if (!(await ev(`!!${visiblePanel}`))) {
  console.log('expand', await ev('(() => { const b=document.querySelector("[data-sidebar-right-expand]"); b?.click(); return !!b; })()'))
  await sleep(1500)
}
let guide = await ev(`(() => { const p=${visiblePanel}; return [...p?.querySelectorAll("[data-sidebar-right-guide-entry]")??[]].map(e=>e.getAttribute("data-sidebar-right-guide-entry")); })()`)
console.log('guide', guide)
if (guide?.length) {
  console.log('files-guide', await ev(`(() => { const p=${visiblePanel}; const e=[...p.querySelectorAll("[data-sidebar-right-guide-entry]")].find(x=>x.getAttribute("data-sidebar-right-guide-entry")==="files"); e?.click(); return !!e; })()`))
  await sleep(1500)
}
let tabs = await ev(`(() => { const p=${visiblePanel}; return [...p?.querySelectorAll("[data-dockkit-tab]")??[]].map(t=>({text:(t.textContent||"").trim().slice(0,30),sel:t.getAttribute("aria-selected")})); })()`)
console.log('tabs', tabs)
if (!(await ev(`!!${visibleHost}`))) {
  console.log('files-tab', await ev(`(() => { const p=${visiblePanel}; const t=[...p?.querySelectorAll("[data-dockkit-tab]")??[]].find(t=>(t.textContent||"").trim()==="文件"); t?.click(); return !!t; })()`))
  await sleep(1500)
}
let readme = await ev(`(() => { const p=${visiblePanel}; const rows=[...p?.querySelectorAll("[class*=explorerRow]")??[]]; const r=rows.find(x=>(x.textContent||"").includes("README.md")); r?.click(); return {found:!!r,count:rows.length}; })()`)
console.log('readme', readme)
await sleep(1800)
const treeButton = await ev(`(() => { const h=${visibleHost}; const b=[...h?.querySelectorAll("button")??[]].find(x=>x.getAttribute("aria-label")==="文件树面板"); if(!b) return {found:false}; if(b.getAttribute("aria-pressed")!=="true") b.click(); return {found:true,pressed:b.getAttribute("aria-pressed")}; })()`)
console.log('tree', treeButton)
await sleep(1200)
if (dark) {
  await ev('document.body.setAttribute("data-ds-dark-theme","true"); document.documentElement.style.colorScheme="dark"; "dark"')
  await sleep(500)
}
const state = await ev(`(() => { const p=${visiblePanel}; const host=${visibleHost}; const q=e=>{if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]}; const dock=host?.querySelector("[class*=editorTreeDock]"); return {w:innerWidth,h:innerHeight,mode:p?.getAttribute("data-sidebar-right-panel"),panel:q(p),host:q(host),dock:q(dock),main:q(host?.querySelector("[class*=editorMain]")),md:q(host?.querySelector("[data-dsh-md-surface]")),treePos:dock?getComputedStyle(dock).position:null,dark:document.body.hasAttribute("data-ds-dark-theme"),tabs:[...p?.querySelectorAll("[data-dockkit-tab]")??[]].map(t=>({text:(t.textContent||"").trim().slice(0,30),sel:t.getAttribute("aria-selected")}))}; })()`)
console.log('state', JSON.stringify(state, null, 2))
ws.close()
