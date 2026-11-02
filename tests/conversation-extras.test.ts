import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { activateTheme } from '../src/client/activation.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'
import { conversationNoticesFeature } from '../src/client/features/conversation-notices/mount.ts'
import { conversationScrollFeature } from '../src/client/features/conversation-scroll/mount.ts'
import type { ConversationNoticesSurfacePort } from '../src/client/contracts/conversation-notices.ts'
import type { ConversationScrollSurfacePort } from '../src/client/contracts/conversation-scroll.ts'

function createHarness() {
  const disposers: (() => void)[] = []
  const logger: ThemeLogger = { error() {} }
  const ctx: ThemeHostContext = {
    effect(run) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer)
    },
    logger,
  }
  return {
    ctx,
    logger,
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

test('tool-call and plan/task surfaces are marked without changing host content', () => {
  const document = new JSDOM(
    '<!doctype html><html><head></head><body><main data-slot="main.conversation"><section id="tool" data-chat-flow-kind="tool-call">tool</section><section id="notice" data-plan-notice>plan</section></main></body></html>',
  ).window.document
  const harness = createHarness()
  const tool = document.querySelector<HTMLElement>('#tool')
  const notice = document.querySelector<HTMLElement>('#notice')
  assert.ok(tool)
  assert.ok(notice)
  const surface: ConversationNoticesSurfacePort = {
    toolCalls: () => [tool],
    notices: () => [notice],
    subscribe: () => () => {},
  }

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [conversationNoticesFeature],
    host: { conversationNotices: surface },
    logger: harness.logger,
  })

  assert.equal(tool.getAttribute('data-dsc-tool-call'), 'true')
  assert.equal(notice.getAttribute('data-dsc-notice'), 'true')
  assert.equal(tool.textContent, 'tool')
  assert.equal(notice.textContent, 'plan')

  dispose()
  assert.equal(tool.hasAttribute('data-dsc-tool-call'), false)
  assert.equal(notice.hasAttribute('data-dsc-notice'), false)
  assert.equal(tool.textContent, 'tool')
})

test('scroll pill follows a conversation scroller and cleans up', () => {
  const document = new JSDOM(
    '<!doctype html><html><head></head><body><main data-slot="main.conversation"><div id="scroller" data-conversation-scroll></div></main></body></html>',
  ).window.document
  const scroller = document.querySelector<HTMLElement>('#scroller')
  assert.ok(scroller)
  Object.defineProperties(scroller, {
    scrollHeight: { value: 1000, configurable: true },
    clientHeight: { value: 100, configurable: true },
    scrollTop: { value: 450, configurable: true, writable: true },
  })
  const harness = createHarness()
  const surface: ConversationScrollSurfacePort = {
    scrollers: () => [scroller],
    subscribe: () => () => {},
  }

  const dispose = activateTheme(harness.ctx, {
    document,
    features: [conversationScrollFeature],
    host: { conversationScroll: surface },
    logger: harness.logger,
  })

  const pill = document.querySelector<HTMLElement>('[data-dsc-scroll-pill]')
  assert.ok(pill)
  assert.equal(pill.hasAttribute('data-visible'), false)

  scroller.dispatchEvent(new document.defaultView!.Event('scroll'))
  assert.equal(pill.getAttribute('data-visible'), 'true')
  assert.equal(pill.style.getPropertyValue('--dsc-scroll-progress'), '0.5')

  dispose()
  assert.equal(document.querySelector('[data-dsc-scroll-pill]'), null)
  assert.equal(document.querySelector('style[data-dsc-scroll-style]'), null)
})
