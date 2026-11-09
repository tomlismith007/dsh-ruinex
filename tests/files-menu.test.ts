import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeLogger } from '../src/client/activation.ts'
import type { FileActionsPort } from '../src/client/contracts/file-actions.ts'
import { HOVER_ATTRIBUTE, mountFilesHover } from '../src/client/features/right-panel/files-hover.ts'
import { MENU_ATTRIBUTE, TOAST_ATTRIBUTE, mountFilesMenu } from '../src/client/features/right-panel/files-menu.ts'
import { rightPanelFeature } from '../src/client/features/right-panel/mount.ts'

const logger: ThemeLogger = { error() {} }
const report = (error: unknown) => logger.error('files', error)

const ROOT = 'D:/repo'

/** The host's tree shape: a root attribute, a body, rows that carry absolute paths. */
function tree(lang = 'zh') {
  return new JSDOM(`<!doctype html><html lang="${lang}"><head></head><body data-dsh-deepclaude="true">
    <div data-sidebar-right-panel="push" data-sidebar-right-open>
      <div data-files-root="${ROOT}">
        <div class="header"><span>Files</span></div>
        <div data-files-body>
          <ul>
            <li data-files-entry="directory" data-files-path="${ROOT}/src">
              <button type="button" aria-expanded="true">src</button>
              <ul>
                <li data-files-entry="file" data-files-path="${ROOT}/src/app.ts"><button type="button">app.ts</button></li>
              </ul>
            </li>
            <li data-files-entry="file" data-files-path="${ROOT}/README.md"><button type="button">README.md</button></li>
          </ul>
        </div>
      </div>
    </div>
  </body></html>`)
}

function rowOf(document: Document, path: string): HTMLElement {
  const row = document.querySelector(`[data-files-entry][data-files-path="${path}"]`)
  assert.notEqual(row, null)
  return row as HTMLElement
}

function itemOf(container: Element, kind: string): HTMLElement | null {
  return container.querySelector(`[data-dsc-files-menu-item="${kind}"]`) as HTMLElement | null
}

function stubClipboard(dom: JSDOM): string[] {
  const written: string[] = []
  Object.defineProperty(dom.window.navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (text: string) => void written.push(text) },
  })
  return written
}

function fakeActions(available = true) {
  const calls: string[] = []
  const port: FileActionsPort = {
    available: () => available,
    open: async path => {
      calls.push(`open ${path}`)
      return 'ok'
    },
    reveal: async path => {
      calls.push(`reveal ${path}`)
      return 'ok'
    },
  }
  return { calls, port }
}

/** Let the menu's async actions settle (they await the clipboard or the host port). */
const settle = () => new Promise(resolve => setImmediate(resolve))

function contextMenu(dom: JSDOM, target: EventTarget, x = 40, y = 60) {
  target.dispatchEvent(new dom.window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y }))
}

test('resting on a row shows its whole name and the directory above it', context => {
  context.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const dom = tree()
  const document = dom.window.document
  const dispose = mountFilesHover(document, report)

  const row = rowOf(document, `${ROOT}/src/app.ts`)
  row.dispatchEvent(new dom.window.MouseEvent('pointerover', { bubbles: true }))
  context.mock.timers.tick(399)
  assert.equal(document.querySelector(`[${HOVER_ATTRIBUTE}]`), null)

  context.mock.timers.tick(1)
  const tip = document.querySelector(`[${HOVER_ATTRIBUTE}]`)
  assert.notEqual(tip, null)
  assert.equal(tip?.getAttribute('role'), 'tooltip')
  assert.equal(tip?.querySelector('[data-dsc-files-hover-line="name"]')?.textContent, 'app.ts')
  assert.equal(tip?.querySelector('[data-dsc-files-hover-line="path"]')?.textContent, 'src')

  row.dispatchEvent(new dom.window.MouseEvent('pointerout', { bubbles: true }))
  assert.equal(document.querySelector(`[${HOVER_ATTRIBUTE}]`), null)
  dispose()
})

test('a row at the workspace root names the workspace on its second line', context => {
  context.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const dom = tree()
  const document = dom.window.document
  const dispose = mountFilesHover(document, report)

  rowOf(document, `${ROOT}/README.md`).dispatchEvent(new dom.window.MouseEvent('pointerover', { bubbles: true }))
  context.mock.timers.tick(400)

  const tip = document.querySelector(`[${HOVER_ATTRIBUTE}]`)
  assert.equal(tip?.querySelector('[data-dsc-files-hover-line="name"]')?.textContent, 'README.md')
  assert.equal(tip?.querySelector('[data-dsc-files-hover-line="path"]')?.textContent, 'repo')
  dispose()
})

test('Escape and a scrolling tree both retire the tooltip', context => {
  context.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const dom = tree()
  const document = dom.window.document
  const dispose = mountFilesHover(document, report)

  rowOf(document, `${ROOT}/src/app.ts`).dispatchEvent(new dom.window.MouseEvent('pointerover', { bubbles: true }))
  context.mock.timers.tick(400)
  assert.notEqual(document.querySelector(`[${HOVER_ATTRIBUTE}]`), null)
  document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(document.querySelector(`[${HOVER_ATTRIBUTE}]`), null)

  rowOf(document, `${ROOT}/src/app.ts`).dispatchEvent(new dom.window.MouseEvent('pointerover', { bubbles: true }))
  context.mock.timers.tick(400)
  assert.notEqual(document.querySelector(`[${HOVER_ATTRIBUTE}]`), null)
  document.dispatchEvent(new dom.window.Event('scroll'))
  assert.equal(document.querySelector(`[${HOVER_ATTRIBUTE}]`), null)
  dispose()
})

test('a right click on a file offers the path forms and the host actions', () => {
  const dom = tree()
  const document = dom.window.document
  const { port } = fakeActions()
  const dispose = mountFilesMenu(document, port, report)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  const menu = document.querySelector(`[${MENU_ATTRIBUTE}]`)
  assert.notEqual(menu, null)
  assert.equal(menu?.getAttribute('role'), 'menu')
  assert.equal(itemOf(menu!, 'copy')?.textContent, '复制›')
  assert.equal(itemOf(menu!, 'reveal')?.textContent, '在文件资源管理器中显示')
  assert.equal(itemOf(menu!, 'open')?.textContent, '打开')
  dispose()
})

test('a directory row has nothing to open, only to reveal', () => {
  const dom = tree()
  const document = dom.window.document
  const { port } = fakeActions()
  const dispose = mountFilesMenu(document, port, report)

  contextMenu(dom, rowOf(document, `${ROOT}/src`))
  const menu = document.querySelector(`[${MENU_ATTRIBUTE}]`)
  assert.notEqual(itemOf(menu!, 'reveal'), null)
  assert.equal(itemOf(menu!, 'open'), null)
  dispose()
})

test('the menu speaks the host language', () => {
  const dom = tree('en')
  const document = dom.window.document
  const { port } = fakeActions()
  const dispose = mountFilesMenu(document, port, report)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  const menu = document.querySelector(`[${MENU_ATTRIBUTE}]`)
  assert.equal(itemOf(menu!, 'copy')?.textContent, 'Copy›')
  assert.equal(itemOf(menu!, 'reveal')?.textContent, 'Show in File Explorer')
  assert.equal(itemOf(menu!, 'open')?.textContent, 'Open')
  dispose()
})

test('each copy item writes its own path form', async () => {
  const dom = tree()
  const document = dom.window.document
  const written = stubClipboard(dom)
  const { port } = fakeActions()
  const dispose = mountFilesMenu(document, port, report)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  const menu = document.querySelector(`[${MENU_ATTRIBUTE}]`)!
  itemOf(menu, 'copy')?.dispatchEvent(new dom.window.MouseEvent('pointerenter'))
  const submenu = document.querySelector('[data-dsc-files-submenu]')
  assert.notEqual(submenu, null)
  assert.equal(submenu?.getAttribute('role'), 'menu')

  itemOf(submenu!, 'absolute')?.click()
  await settle()
  assert.deepEqual(written, ['D:\\repo\\src\\app.ts'])

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  itemOf(document.querySelector(`[${MENU_ATTRIBUTE}]`)!, 'copy')?.dispatchEvent(new dom.window.MouseEvent('pointerenter'))
  itemOf(document.querySelector('[data-dsc-files-submenu]')!, 'relative')?.click()
  await settle()
  assert.deepEqual(written, ['D:\\repo\\src\\app.ts', 'src/app.ts'])

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  itemOf(document.querySelector(`[${MENU_ATTRIBUTE}]`)!, 'copy')?.dispatchEvent(new dom.window.MouseEvent('pointerenter'))
  itemOf(document.querySelector('[data-dsc-files-submenu]')!, 'name')?.click()
  await settle()
  assert.deepEqual(written, ['D:\\repo\\src\\app.ts', 'src/app.ts', 'app.ts'])
  dispose()
})

test('the host is called with the row path exactly as the tree carries it', async () => {
  const dom = tree()
  const document = dom.window.document
  const { port, calls } = fakeActions()
  const dispose = mountFilesMenu(document, port, report)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  itemOf(document.querySelector(`[${MENU_ATTRIBUTE}]`)!, 'reveal')?.click()
  await settle()
  assert.deepEqual(calls, [`reveal ${ROOT}/src/app.ts`])

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  itemOf(document.querySelector(`[${MENU_ATTRIBUTE}]`)!, 'open')?.click()
  await settle()
  assert.deepEqual(calls, [`reveal ${ROOT}/src/app.ts`, `open ${ROOT}/src/app.ts`])
  dispose()
})

test('a failed copy says so instead of pretending it worked', async () => {
  const dom = tree()
  const document = dom.window.document
  const { port } = fakeActions()
  const dispose = mountFilesMenu(document, port, report)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  itemOf(document.querySelector(`[${MENU_ATTRIBUTE}]`)!, 'copy')?.dispatchEvent(new dom.window.MouseEvent('pointerenter'))
  itemOf(document.querySelector('[data-dsc-files-submenu]')!, 'name')?.click()
  await settle()

  const toast = document.querySelector(`[${TOAST_ATTRIBUTE}]`)
  assert.equal(toast?.textContent, '复制失败，请重试')
  assert.equal(toast?.getAttribute('role'), 'status')
  dispose()
})

test('without a host port the menu keeps the copies and nothing else', () => {
  const dom = tree()
  const document = dom.window.document
  const dispose = mountFilesMenu(document, undefined, report)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  const menu = document.querySelector(`[${MENU_ATTRIBUTE}]`)
  assert.notEqual(itemOf(menu!, 'copy'), null)
  assert.equal(itemOf(menu!, 'reveal'), null)
  assert.equal(itemOf(menu!, 'open'), null)
  dispose()
})

test('the keyboard walks the menu, the submenu and back out again', () => {
  const dom = tree()
  const document = dom.window.document
  const { port } = fakeActions()
  const dispose = mountFilesMenu(document, port, report)

  const row = rowOf(document, `${ROOT}/src/app.ts`)
  contextMenu(dom, row)
  const menu = document.querySelector(`[${MENU_ATTRIBUTE}]`)!
  assert.equal(document.activeElement, itemOf(menu, 'copy'))

  const key = (name: string) =>
    document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
  key('ArrowDown')
  assert.equal(document.activeElement, itemOf(menu, 'reveal'))
  key('End')
  assert.equal(document.activeElement, itemOf(menu, 'open'))
  key('Home')
  assert.equal(document.activeElement, itemOf(menu, 'copy'))

  key('ArrowRight')
  const submenu = document.querySelector('[data-dsc-files-submenu]')
  assert.notEqual(submenu, null)
  assert.equal(document.activeElement, itemOf(submenu!, 'absolute'))

  key('Escape')
  assert.equal(document.querySelector('[data-dsc-files-submenu]'), null)
  assert.notEqual(document.querySelector(`[${MENU_ATTRIBUTE}]`), null)
  assert.equal(document.activeElement, itemOf(menu, 'copy'))

  key('Escape')
  assert.equal(document.querySelector(`[${MENU_ATTRIBUTE}]`), null)
  assert.equal(document.activeElement, row.querySelector('button'))
  dispose()
})

test('a pointer down outside the menu closes it', () => {
  const dom = tree()
  const document = dom.window.document
  const { port } = fakeActions()
  const dispose = mountFilesMenu(document, port, report)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  assert.notEqual(document.querySelector(`[${MENU_ATTRIBUTE}]`), null)
  document.body.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true }))
  assert.equal(document.querySelector(`[${MENU_ATTRIBUTE}]`), null)
  dispose()
})

test('the feature mounts the popover sheet and wires both row affordances', () => {
  const dom = tree()
  const document = dom.window.document
  const dispose = activateTheme({ effect() {} }, { document, logger, features: [rightPanelFeature], host: {} })

  const style = document.querySelector('style[data-dsc-right-panel-popover]')
  assert.notEqual(style, null)
  assert.match(style?.textContent ?? '', /\[data-dsc-files-hover\]/)
  assert.match(style?.textContent ?? '', /\[data-dsc-files-menu\]/)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  assert.notEqual(document.querySelector(`[${MENU_ATTRIBUTE}]`), null)

  dispose()
  assert.equal(document.querySelector('style[data-dsc-right-panel-popover]'), null)
  assert.equal(document.querySelector(`[${MENU_ATTRIBUTE}]`), null)
})

test('unmounting takes the menu and its listeners with it', () => {
  const dom = tree()
  const document = dom.window.document
  const { port } = fakeActions()
  const dispose = mountFilesMenu(document, port, report)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  assert.notEqual(document.querySelector(`[${MENU_ATTRIBUTE}]`), null)
  dispose()
  assert.equal(document.querySelector(`[${MENU_ATTRIBUTE}]`), null)

  contextMenu(dom, rowOf(document, `${ROOT}/src/app.ts`))
  assert.equal(document.querySelector(`[${MENU_ATTRIBUTE}]`), null)
})
