import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { themeLanguageOf } from '../src/client/core/locale.ts'
import { paneLanguage } from '../src/client/features/right-panel/pane-labels.ts'

test('an empty html lang falls back to English for every locale-aware surface', () => {
  const dom = new JSDOM('<!doctype html><html lang=""><body></body></html>')
  assert.equal(themeLanguageOf(dom.window.document), 'en')
  assert.equal(paneLanguage(dom.window.document), 'en')
})

test('a Chinese navigator language is the fallback when html lang is empty', () => {
  const dom = new JSDOM('<!doctype html><html lang=""><body></body></html>')
  Object.defineProperty(dom.window.navigator, 'language', { configurable: true, value: 'zh-CN' })
  assert.equal(themeLanguageOf(dom.window.document), 'zh')
  assert.equal(paneLanguage(dom.window.document), 'zh')
})

test('a Chinese html lang stays Chinese', () => {
  const dom = new JSDOM('<!doctype html><html lang="zh-CN"><body></body></html>')
  assert.equal(themeLanguageOf(dom.window.document), 'zh')
  assert.equal(paneLanguage(dom.window.document), 'zh')
})
