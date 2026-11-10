import type { ThemeFeature } from '../activation.ts'
import { themeLanguageOf } from '../core/locale.ts'

export type HostBuildState = 'identified' | 'pending' | 'unknown'
export type HostSupport = 'supported' | 'best-effort' | 'unknown'

export interface HostBuildInfo {
  readonly state: HostBuildState
  readonly support: HostSupport
  readonly platform: string
  readonly buildId: string | null
  readonly frameClass: string | null
  /** The host draws the Files navigator inside a preview of its own. */
  readonly filesNavigator: boolean
}

interface KnownBuild {
  readonly id: string
  readonly frameClass: string
  readonly support: HostSupport
  readonly filesNavigator: boolean
}

/** Frame classes verified from the shipped host builds. Windows 0.2.2-rc.1 keeps the rc.5 frame class and prefix table; macOS still needs an app.asar check. */
const KNOWN_BUILDS: readonly KnownBuild[] = [
  { id: 'dsh-0.2.2-rc.1-win32', frameClass: 'mP3x-q_frame', support: 'supported', filesNavigator: true },
  { id: 'dsh-0.2.1-rc.3-darwin', frameClass: 'PIRFFq_frame', support: 'best-effort', filesNavigator: false },
]

const HOST_BUILD_ATTR = 'data-dsc-host-build'
const HOST_SUPPORT_ATTR = 'data-dsc-host-support'
const DIAGNOSTIC_ATTR = 'data-dsc-host-diagnostic'

function frameElement(document: Document): HTMLElement | null {
  // A document double carries only the hooks a caller stubbed; ask before querying.
  if (typeof document.querySelector !== 'function') return null
  const direct = document.querySelector<HTMLElement>('[data-slot="root"] > div')
  if (direct !== null) return direct
  for (const element of document.querySelectorAll<HTMLElement>('[class]')) {
    if (Array.from(element.classList).some(name => name.endsWith('_frame'))) return element
  }
  return null
}

function frameClassOf(element: HTMLElement | null): string | null {
  if (element === null) return null
  return Array.from(element.classList).find(name => name.endsWith('_frame')) ?? null
}

/** Read-only host build detection. Never applies hash-dependent styles itself. */
export function detectHostBuild(document: Document): HostBuildInfo {
  const platform = document.documentElement?.dataset?.platform
    ?? document.body?.dataset?.platform
    ?? 'unknown'
  const frameClass = frameClassOf(frameElement(document))
  if (frameClass === null) {
    return { state: 'pending', support: 'unknown', platform, buildId: null, frameClass: null, filesNavigator: false }
  }
  // DSH Web is out of scope; a colliding frame class must not claim desktop support.
  if (platform === 'web') {
    return { state: 'unknown', support: 'unknown', platform, buildId: null, frameClass, filesNavigator: false }
  }
  const build = KNOWN_BUILDS.find(candidate => candidate.frameClass === frameClass)
  if (build === undefined) {
    return { state: 'unknown', support: 'unknown', platform, buildId: null, frameClass, filesNavigator: false }
  }
  return { state: 'identified', support: build.support, platform, buildId: build.id, frameClass, filesNavigator: build.filesNavigator }
}

function diagnosticElement(document: Document): HTMLElement {
  const node = document.createElement('div')
  node.setAttribute(DIAGNOSTIC_ATTR, 'true')
  node.setAttribute('role', 'status')
  const zh = themeLanguageOf(document) === 'zh'
  node.textContent = zh
    ? 'dsh-deepclaude: 无法识别当前 DSH 构建，主题以 token-only 模式运行。'
    : 'dsh-deepclaude: unrecognized DSH build; running in token-only mode.'
  Object.assign(node.style, {
    position: 'fixed',
    insetInlineStart: '50%',
    bottom: '16px',
    transform: 'translateX(-50%)',
    zIndex: '2147483647',
    padding: '8px 12px',
    borderRadius: 'var(--dsc-radius)',
    background: 'var(--dsc-surface)',
    color: 'var(--dsc-text)',
    border: '1px solid var(--dsc-border)',
    font: '12px var(--dsc-font-ui)',
    pointerEvents: 'none',
  })
  return node
}

export const hostBuildFeature: ThemeFeature = {
  id: 'host-build',
  install(env) {
    const { document } = env
    const body = document.body
    if (body === null) return

    let diagnostic: HTMLElement | null = null
    const removeDiagnostic = () => {
      diagnostic?.remove()
      diagnostic = null
    }
    const apply = (info: HostBuildInfo) => {
      body.setAttribute(HOST_BUILD_ATTR, info.state)
      body.setAttribute(HOST_SUPPORT_ATTR, info.support)
      if (info.state === 'unknown') {
        if (diagnostic === null) {
          diagnostic = diagnosticElement(document)
          body.append(diagnostic)
        }
      } else {
        removeDiagnostic()
      }
    }

    const initial = detectHostBuild(document)
    apply(initial)

    let observer: MutationObserver | null = null
    const Observer = document.defaultView?.MutationObserver
    if (initial.state === 'pending' && Observer !== undefined) {
      observer = new Observer(() => {
        const next = detectHostBuild(document)
        if (next.state === 'pending') return
        apply(next)
        observer?.disconnect()
        observer = null
      })
      observer.observe(body, { childList: true, subtree: true })
    }

    env.cleanup.add(() => {
      observer?.disconnect()
      observer = null
      removeDiagnostic()
      body.removeAttribute(HOST_BUILD_ATTR)
      body.removeAttribute(HOST_SUPPORT_ATTR)
    })
  },
}
