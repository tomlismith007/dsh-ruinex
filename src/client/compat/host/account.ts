import type { AccountCardPort, AccountMenuAction } from '../../contracts/account-card.ts'
import type { RuntimeHostContext } from './context.ts'
import { service } from './context.ts'

const CONTACT_ATTRIBUTE = 'data-dsc-account-contact'
const CONTACT_ONLY_ATTRIBUTE = 'data-dsc-account-contact-only'
const UPDATE_ATTRIBUTE = 'data-dsc-account-update'
const TRIGGER_SELECTOR = 'button[aria-haspopup="menu"][data-signed-out]'
const MENU_WAIT_MS = 700
const MENU_OPTIONS_MS = 40
const CONTACT_RETRY_MS = [0, 120, 400, 1200, 3000, 6000] as const

function sidebar(document: Document): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="sidebar"]')
}

function foot(document: Document): HTMLElement | null {
  return sidebar(document)?.querySelector<HTMLElement>('[class*="_footArea"]') ?? null
}

function accountTrigger(document: Document): HTMLElement | null {
  return foot(document)?.querySelector<HTMLElement>(TRIGGER_SELECTOR)
    ?? sidebar(document)?.querySelector<HTMLElement>(TRIGGER_SELECTOR)
    ?? document.querySelector<HTMLElement>(TRIGGER_SELECTOR)
}

function updateIndicator(document: Document): HTMLElement | null {
  const row = foot(document)?.querySelector<HTMLElement>('[class*="_triggerRow"]')
  const indicator = (node: HTMLElement) => {
    if (typeof node.className !== 'string' || !node.className.includes('_indicator')) return false
    const spans = [...node.children].filter(child => child.tagName === 'SPAN')
    return spans.length >= 2 && spans[0]?.getAttribute('aria-hidden') === 'true'
  }
  if (row === null || row === undefined) return null
  // Tooltip bubbles are siblings after their anchor. Keep looking at the row's
  // direct controls so opening the updater tooltip cannot hide the updater.
  return [...row.children]
    .filter((child): child is HTMLElement => child.matches('button, [role="button"]'))
    .filter(indicator)
    .at(-1) ?? null
}

function menuItems(menu: HTMLElement): HTMLElement[] {
  return [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
}

function visibleAccountMenu(document: Document): HTMLElement | null {
  const view = document.defaultView
  const menus = [...document.querySelectorAll<HTMLElement>('[role="menu"]')].filter(menu => {
    if (menu.hidden || menuItems(menu).length < 3) return false
    if (view === null) return true
    const style = view.getComputedStyle(menu)
    return style.display !== 'none' && style.visibility !== 'hidden'
  })
  if (menus.length === 0) return null
  const fixed = view === null
    ? menus
    : menus.filter(menu => view.getComputedStyle(menu).position === 'fixed')
  return (fixed.length > 0 ? fixed : menus).at(-1) ?? null
}

function waitForAccountMenu(
  document: Document,
  view: (Window & typeof globalThis) | null,
): Promise<HTMLElement | null> {
  const immediate = visibleAccountMenu(document)
  if (immediate !== null) return Promise.resolve(immediate)
  if (view === null) return Promise.resolve(null)
  return new Promise(resolve => {
    let settled = false
    let timer = 0
    let poll = 0
    const Observer = view.MutationObserver
    let observer: MutationObserver | null = null
    const finish = (menu: HTMLElement | null) => {
      if (settled) return
      settled = true
      observer?.disconnect()
      view.clearTimeout(timer)
      view.clearInterval(poll)
      resolve(menu)
    }
    observer = new Observer(() => {
      const menu = visibleAccountMenu(document)
      if (menu !== null) finish(menu)
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-expanded', 'hidden', 'style', 'class'],
    })
    timer = view.setTimeout(() => finish(visibleAccountMenu(document)), MENU_WAIT_MS)
    poll = view.setInterval(() => {
      const menu = visibleAccountMenu(document)
      if (menu !== null) finish(menu)
    }, MENU_OPTIONS_MS)
  })
}

function profileContact(context: RuntimeHostContext): string {
  const account = service(context, 'accountUi')
  if (account === undefined) return ''
  try {
    const snapshot = account.getSnapshot()
    if (snapshot.view?.status !== 'credential-stored') return ''
    const profile = snapshot.details?.profile
    if (profile?.status !== 'ready') return ''
    const contact = profile.value?.contact?.trim() ?? ''
    const name = profile.value?.name?.trim() ?? ''
    return contact !== '' && contact !== name ? contact : ''
  } catch {
    return ''
  }
}

export function createAccountCardPort(context: RuntimeHostContext, document: Document): AccountCardPort {
  return {
    syncContact() {
      const view = document.defaultView as (Window & typeof globalThis) | null
      let disposed = false
      let observer: MutationObserver | null = null
      const timers = new Set<number>()

      const apply = () => {
        if (disposed) return
        const trigger = accountTrigger(document)
        if (trigger === null) return
        const update = updateIndicator(document)
        for (const node of document.querySelectorAll<HTMLElement>(`[${UPDATE_ATTRIBUTE}]`)) {
          if (node !== update) node.removeAttribute(UPDATE_ATTRIBUTE)
        }
        if (update !== null && !update.hasAttribute(UPDATE_ATTRIBUTE)) {
          update.setAttribute(UPDATE_ATTRIBUTE, 'true')
        }
        const labelText = trigger.querySelector<HTMLElement>('[class*="_label"]')?.textContent?.trim() ?? ''
        const contact = profileContact(context)
        if (contact === '' || contact === labelText) {
          trigger.removeAttribute(CONTACT_ATTRIBUTE)
          trigger.removeAttribute(CONTACT_ONLY_ATTRIBUTE)
        } else {
          if (trigger.getAttribute(CONTACT_ATTRIBUTE) !== contact) {
            trigger.setAttribute(CONTACT_ATTRIBUTE, contact)
          }
          if (labelText === '') {
            if (!trigger.hasAttribute(CONTACT_ONLY_ATTRIBUTE)) {
              trigger.setAttribute(CONTACT_ONLY_ATTRIBUTE, 'true')
            }
          } else {
            trigger.removeAttribute(CONTACT_ONLY_ATTRIBUTE)
          }
        }
      }

      if (view !== null) {
        for (const delay of CONTACT_RETRY_MS) {
          const timer = view.setTimeout(() => {
            timers.delete(timer)
            apply()
          }, delay)
          timers.add(timer)
        }
        const Observer = view.MutationObserver
        const scope = foot(document) ?? sidebar(document) ?? document.body
        if (typeof Observer === 'function' && scope !== null) {
          observer = new Observer(apply)
          observer.observe(scope, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['data-signed-out', 'data-avatar-status'],
          })
        }
      }
      apply()

      return () => {
        if (disposed) return
        disposed = true
        if (view !== null) {
          for (const timer of timers) view.clearTimeout(timer)
        }
        timers.clear()
        observer?.disconnect()
        observer = null
        const trigger = accountTrigger(document)
        trigger?.removeAttribute(CONTACT_ATTRIBUTE)
        trigger?.removeAttribute(CONTACT_ONLY_ATTRIBUTE)
        for (const node of document.querySelectorAll<HTMLElement>(`[${UPDATE_ATTRIBUTE}]`)) {
          node.removeAttribute(UPDATE_ATTRIBUTE)
        }
      }
    },

    async openMenuAction(action: AccountMenuAction): Promise<boolean> {
      const trigger = accountTrigger(document)
      if (trigger === null) return false
      const view = document.defaultView as (Window & typeof globalThis) | null
      let menu = visibleAccountMenu(document)
      if (menu === null) {
        if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click()
        menu = await waitForAccountMenu(document, view)
      }
      if (menu === null) return false
      const items = menuItems(menu)
      const target = items[action === 'feedback' ? 1 : 2]
      if (target === undefined) return false
      if (target.hasAttribute('disabled') || target.getAttribute('aria-disabled') === 'true') return false
      target.click()
      return true
    },
  }
}
