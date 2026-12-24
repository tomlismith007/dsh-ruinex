/**
 * Occupancy tone for the host's own context meter.
 *
 * The composer bar renders the host's context meter: a two-circle ring plus a
 * percentage. The theme never replaces that node, so the observer only tags it
 * with a tone attribute and the stylesheet maps the attribute onto the shared
 * context tokens.
 */
export type ContextTone = 'low' | 'mid' | 'high'

const TONE_ATTRIBUTE = 'data-dsc-context-tone'
const PERCENT = /(\d{1,3})\s*%/

function toneOf(percent: number): ContextTone {
  if (percent < 40) return 'low'
  if (percent < 80) return 'mid'
  return 'high'
}

function isContextMeter(button: Element): button is HTMLElement {
  if (button.tagName !== 'BUTTON') return false
  if (button.getAttribute('aria-haspopup') !== 'dialog') return false
  if (button.querySelector('svg circle') === null) return false
  return PERCENT.test(button.getAttribute('aria-label') ?? '') || PERCENT.test(button.textContent ?? '')
}

function percentOf(button: Element): number | null {
  const match = PERCENT.exec(button.getAttribute('aria-label') ?? '')
    ?? PERCENT.exec(button.textContent ?? '')
  if (match === null) return null
  const value = Number(match[1])
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null
}

/**
 * Tag every context meter with its occupancy tone and keep the tag current.
 *
 * @param document - the host document that owns the composer bar.
 * @returns a disposer that stops observing and strips the tags it wrote.
 */
export function observeContextMeters(document: Document): () => void {
  const tagged = new Set<Element>()
  const apply = () => {
    const scope = document.querySelector('[data-slot="conversation.composer"]') ?? document.body
    if (scope === null) return
    for (const button of scope.querySelectorAll('button[aria-haspopup="dialog"]')) {
      if (!isContextMeter(button)) continue
      const percent = percentOf(button)
      if (percent === null) continue
      const tone = toneOf(percent)
      if (button.getAttribute(TONE_ATTRIBUTE) !== tone) button.setAttribute(TONE_ATTRIBUTE, tone)
      tagged.add(button)
    }
  }

  apply()

  const view = document.defaultView
  if (view === null || typeof view.MutationObserver !== 'function' || document.body === null) {
    return () => {
      for (const button of tagged) button.removeAttribute(TONE_ATTRIBUTE)
      tagged.clear()
    }
  }

  const RIGHTBAR_SCOPE = '[data-sidebar-right-panel], [data-rightbar-col], [class*="_rightbarCol"]'
  let stopped = false
  let pending = false
  const schedule = () => {
    if (stopped || pending) return
    pending = true
    queueMicrotask(() => {
      pending = false
      if (!stopped) apply()
    })
  }

  const observer = new view.MutationObserver(records => {
    const relevant = records.some(record => {
      const target = record.target instanceof view.Element ? record.target : record.target.parentElement
      return target === null || target.closest(RIGHTBAR_SCOPE) === null
    })
    if (relevant) schedule()
  })
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-label'],
  })

  return () => {
    stopped = true
    observer.disconnect()
    for (const button of tagged) button.removeAttribute(TONE_ATTRIBUTE)
    tagged.clear()
  }
}
