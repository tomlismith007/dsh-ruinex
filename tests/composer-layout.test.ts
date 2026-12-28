import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { mountComposerLayout } from '../src/client/features/composer-layout/composer-layout.ts'

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON() { return { left, top, width, height } },
  } as DOMRect
}

function createComposerDom(bodyHtml: string) {
  const dom = new JSDOM(
    `<!doctype html><html><head></head><body data-dsh-ruinex="true">${bodyHtml}</body></html>`,
    { url: 'http://localhost/' },
  )
  const win = dom.window
  const document = win.document

  const rafQueue: FrameRequestCallback[] = []
  let nextRaf = 1
  Object.defineProperty(win, 'requestAnimationFrame', {
    configurable: true,
    value: (cb: FrameRequestCallback) => {
      rafQueue.push(cb)
      return nextRaf++
    },
  })
  Object.defineProperty(win, 'cancelAnimationFrame', {
    configurable: true,
    value: () => { rafQueue.length = 0 },
  })

  const flush = async () => {
    await Promise.resolve()
    await Promise.resolve()
    const batch = rafQueue.splice(0)
    for (const cb of batch) cb(16)
  }

  return { dom, win, document, flush }
}

test('attachment rail anchors match nested slot wrappers and renamed host classes, and ignore empty slots', async () => {
  const { dom, document, flush } = createComposerDom(`
    <div class="composer-root">
      <div data-composer-card>
        <div data-slot="conversation.input.attachments" style="display:contents">
          <div id="extraWrap" style="display:contents">
            <div id="customStrip" class="x9a_strip">
              <div class="x9a_item"><button type="button"><img alt="preview"></button></div>
            </div>
          </div>
        </div>
        <div class="_scroll"><div class="_input" contenteditable="true"></div></div>
        <div class="_row">
          <div class="_tools"><button type="button" class="_add">+</button></div>
          <div class="_trailing"><button type="button" class="_primary">Send</button></div>
        </div>
      </div>
      <div data-composer-dock></div>
    </div>
  `)

  const card = document.querySelector<HTMLElement>('[data-composer-card]')!
  const strip = document.getElementById('customStrip')!
  const slot = document.querySelector<HTMLElement>('[data-slot="conversation.input.attachments"]')!

  const dispose = mountComposerLayout(document)
  assert.equal(card.getAttribute('data-dsc-has-attachments'), 'true')
  assert.equal(strip.getAttribute('data-dsc-attachment-rail'), 'true')

  // Emptying the slot clears both attachment anchors.
  slot.innerHTML = ''
  await flush()
  assert.equal(card.hasAttribute('data-dsc-has-attachments'), false)
  assert.equal(strip.hasAttribute('data-dsc-attachment-rail'), false)

  // Adding a block wrapper around a native _rail marks the block grid item.
  slot.innerHTML = '<div id="blockWrap"><div class="dVdiKa_rail"><button type="button"><img></button></div></div>'
  await flush()
  const blockWrap = document.getElementById('blockWrap')!
  assert.equal(card.getAttribute('data-dsc-has-attachments'), 'true')
  assert.equal(blockWrap.getAttribute('data-dsc-attachment-rail'), 'true')

  dispose()
  assert.equal(card.hasAttribute('data-dsc-has-attachments'), false)
  assert.equal(blockWrap.hasAttribute('data-dsc-attachment-rail'), false)
  dom.window.close()
})

test('dock locks to card horizontal bounds and progressively hides overflowing stats without clamping context ring', async () => {
  const { dom, document, flush } = createComposerDom(`
    <div id="root" class="composer-root">
      <div id="card" data-composer-card>
        <div class="_scroll"><div class="_input" contenteditable="true"></div></div>
        <div id="row" class="_row" style="column-gap: 6px">
          <div id="tools" class="_tools"><button type="button">完全权限</button></div>
          <div id="trailing" class="_trailing"><button type="button">DeepSeek 4.1 Flash</button></div>
        </div>
      </div>
      <div id="dock" data-composer-dock style="column-gap: 10px">
        <div data-slot="conversation.composer.dock" style="display:contents">
          <span id="stat1" data-composer-stat="time"><button type="button">6 轮 31 步 · 430 tok/s</button></span>
          <span id="stat2" data-composer-stat="usage"><button type="button">1.1M tok · 缓存命中 0%</button></span>
        </div>
        <span id="ctx" class="y0jqnG_root"><button type="button" class="y0jqnG_trigger">38%</button></span>
      </div>
    </div>
  `)

  const root = document.getElementById('root')!
  const card = document.getElementById('card')!
  const tools = document.getElementById('tools')!
  const trailing = document.getElementById('trailing')!
  const dock = document.getElementById('dock')!
  const stat1 = document.getElementById('stat1')!
  const stat2 = document.getElementById('stat2')!

  let cardWidth = 760
  let toolsWidth = 120
  let trailingWidth = 240
  root.getBoundingClientRect = () => rect(100, 600, 960, 80)
  card.getBoundingClientRect = () => rect(200, 600, cardWidth, 80)
  tools.getBoundingClientRect = () => rect(204, 650, toolsWidth, 24)
  trailing.getBoundingClientRect = () => rect(200 + cardWidth - 34 - trailingWidth, 650, trailingWidth, 24)
  stat1.getBoundingClientRect = () => rect(0, 0, 148, 24)
  stat2.getBoundingClientRect = () => rect(0, 0, 152, 24)

  const dispose = mountComposerLayout(document)

  // Wide lane: 760 - (124 + 6) - (274 + 6) = 350 >= 148 + 10 + 152 (310) -> both visible.
  assert.equal(root.style.getPropertyValue('--dsc-dock-left'), '100px')
  assert.equal(root.style.getPropertyValue('--dsc-dock-width'), '760px')
  assert.equal(root.style.getPropertyValue('--dsc-dock-transform'), 'none')
  assert.equal(root.style.getPropertyValue('--dsc-stats-left'), '130px')
  assert.equal(root.style.getPropertyValue('--dsc-dock-right'), '280px')
  assert.equal(stat1.hasAttribute('data-dsc-dock-overflow'), false)
  assert.equal(stat2.hasAttribute('data-dsc-dock-overflow'), false)
  assert.equal(dock.hasAttribute('data-dsc-dock-empty'), false)

  // Medium lane (640px): lane = 640 - 130 - 280 = 230 -> stat1 fits, stat2 yields.
  cardWidth = 640
  root.classList.add('resized-medium')
  await flush()
  assert.equal(root.style.getPropertyValue('--dsc-dock-width'), '640px')
  assert.equal(stat1.hasAttribute('data-dsc-dock-overflow'), false)
  assert.equal(stat2.getAttribute('data-dsc-dock-overflow'), 'true')
  assert.equal(dock.hasAttribute('data-dsc-dock-empty'), false)

  // Narrow lane (340px): statsLeft + dockRight would exceed cardWidth without clamping.
  cardWidth = 340
  root.classList.add('resized-narrow')
  await flush()
  const clampedLeft = Number.parseFloat(root.style.getPropertyValue('--dsc-stats-left'))
  const clampedRight = Number.parseFloat(root.style.getPropertyValue('--dsc-dock-right'))
  assert.ok(clampedLeft + clampedRight <= 340, 'dock padding never exceeds card width')
  assert.equal(stat1.getAttribute('data-dsc-dock-overflow'), 'true')
  assert.equal(stat2.getAttribute('data-dsc-dock-overflow'), 'true')
  assert.equal(dock.hasAttribute('data-dsc-dock-empty'), true)

  // Widening back restores both stats items.
  cardWidth = 760
  root.classList.add('resized-wide')
  await flush()
  assert.equal(stat1.hasAttribute('data-dsc-dock-overflow'), false)
  assert.equal(stat2.hasAttribute('data-dsc-dock-overflow'), false)
  assert.equal(dock.hasAttribute('data-dsc-dock-empty'), false)

  dispose()
  assert.equal(root.style.getPropertyValue('--dsc-dock-left'), '')
  assert.equal(root.style.getPropertyValue('--dsc-dock-width'), '')
  assert.equal(root.style.getPropertyValue('--dsc-dock-transform'), '')
  assert.equal(dock.hasAttribute('data-dsc-dock-empty'), false)
  dom.window.close()
})

test('composer-layout prefers main conversation composer over an earlier sidebar chat composer', () => {
  const { dom, document } = createComposerDom(`
    <div data-sidebar-chat>
      <div id="sideRoot">
        <div data-composer-card>
          <div class="_row"><div class="_tools"></div><div class="_trailing"></div></div>
        </div>
        <div data-composer-dock></div>
      </div>
    </div>
    <div data-slot="main.conversation">
      <div id="mainRoot">
        <div data-composer-card>
          <div class="_row"><div class="_tools"></div><div class="_trailing"></div></div>
        </div>
        <div data-composer-dock></div>
      </div>
    </div>
  `)

  const dispose = mountComposerLayout(document)
  assert.equal(document.getElementById('sideRoot')!.hasAttribute('data-dsc-composer-root'), false)
  assert.equal(document.getElementById('mainRoot')!.hasAttribute('data-dsc-composer-root'), true)

  dispose()
  dom.window.close()
})
