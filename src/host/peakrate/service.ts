import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PACKAGE_NAME } from '../../shared/constants.ts'
import type { PeakCatalog, RateProfile } from '../../shared/peakrate.ts'
import { parseCatalog } from './catalog.ts'

export const PEAKRATE_PATH = '/api/dsh-deepclaude/peakrate'
export const PEAKRATE_REFRESH_MS = 24 * 60 * 60 * 1000
export const PEAKRATE_RETRY_MS = 5 * 60 * 1000
export const PEAKRATE_CATALOG_URLS = [
  'https://cdn.jsdelivr.net/gh/tomlismith007/dsh-deepclaude@main/src/host/peakrate/data/peakrate-catalog.json',
  'https://raw.githubusercontent.com/tomlismith007/dsh-deepclaude/main/src/host/peakrate/data/peakrate-catalog.json',
]

const FETCH_TIMEOUT_MS = 10_000

interface HostContext {
  get(name: string): unknown
  inject(names: readonly string[], run: (context: HostContext) => void): unknown
  effect(run: () => unknown, label?: string): unknown
}

interface RouteRegistry {
  register(route: {
    readonly path: string
    readonly methods: readonly string[]
    readonly requestBody: 'buffered' | 'streaming'
    readonly fetch: (request: Request) => Promise<Response>
  }): unknown
}

export interface PeakRatePayload {
  readonly profiles: readonly RateProfile[]
  readonly updatedAt?: string
  readonly fetchedAt?: string
  readonly origin: 'remote' | 'bundled'
}

export interface PeakRateMountOptions {
  readonly catalogPath?: string
  readonly cachePath?: string | null
  readonly sourceUrls?: readonly string[]
  readonly fetchImpl?: typeof fetch
  readonly now?: () => number
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as unknown
  } catch {
    return null
  }
}

function resolveCatalogPath(override?: string) {
  if (override !== undefined) return override
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    join(here, 'peakrate-catalog.json'),
    join(here, 'data', 'peakrate-catalog.json'),
    join(here, '..', 'peakrate-catalog.json'),
    join(here, '..', 'host', 'peakrate', 'data', 'peakrate-catalog.json'),
  ]
  return candidates.find(path => existsSync(path)) ?? candidates[0]!
}

function resolveCachePath(override?: string | null) {
  if (override === null) return null
  if (override !== undefined) return override
  const root = process.env.DSH_HOME ?? join(homedir(), '.dsh')
  return join(root, 'cache', 'dsh-deepclaude', 'peakrate-v1.json')
}

export function mountPeakrate(ctx: HostContext, options: PeakRateMountOptions = {}): void {
  const catalogPath = resolveCatalogPath(options.catalogPath)
  const cachePath = resolveCachePath(options.cachePath)
  const sources = options.sourceUrls ?? PEAKRATE_CATALOG_URLS
  const fetchImpl = options.fetchImpl ?? fetch
  const now = options.now ?? Date.now

  let shipped: PeakCatalog | null = null
  let current: PeakCatalog | null = null
  let origin: 'remote' | 'bundled' = 'bundled'
  let fetchedAt = 0
  let lastAttemptAt = 0
  let loaded = false
  let disposed = false
  let inFlight: Promise<boolean> | null = null

  const readCache = () => {
    if (cachePath === null) return null
    const stored = readJson(cachePath)
    if (stored === null || typeof stored !== 'object') return null
    const record = stored as { fetchedAt?: unknown; document?: unknown }
    const document = parseCatalog(record.document)
    if (document === null) return null
    return {
      document,
      fetchedAt: typeof record.fetchedAt === 'number' ? record.fetchedAt : 0,
    }
  }

  const load = () => {
    if (loaded) return
    loaded = true
    shipped = parseCatalog(readJson(catalogPath))
    const cached = readCache()
    if (cached !== null && (shipped === null || !isOlder(cached.document, shipped, now()))) {
      current = cached.document
      fetchedAt = cached.fetchedAt
      origin = 'bundled'
      return
    }
    current = shipped
  }

  const isOlder = (cached: PeakCatalog, bundled: PeakCatalog, at: number) => {
    if (cached.updatedAt !== undefined && bundled.updatedAt !== undefined) return cached.updatedAt < bundled.updatedAt
    try {
      return cachePath !== null && statSync(cachePath).mtimeMs < statSync(catalogPath).mtimeMs
    } catch {
      return fetchedAt + PEAKRATE_REFRESH_MS < at
    }
  }

  const writeCache = () => {
    if (cachePath === null || current === null || disposed) return
    try {
      mkdirSync(dirname(cachePath), { recursive: true })
      const temporary = `${cachePath}.tmp`
      writeFileSync(temporary, JSON.stringify({ fetchedAt, document: current }), 'utf8')
      renameSync(temporary, cachePath)
    } catch (error) {
      console.warn(`${PACKAGE_NAME}: peak rate cache could not be written`, error)
    }
  }

  const fetchCatalog = async () => {
    for (const source of sources) {
      if (disposed) return false
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
      try {
        const response = await fetchImpl(source, { signal: controller.signal })
        if (!response.ok) continue
        const parsed = parseCatalog(await response.json())
        if (parsed === null || disposed) continue
        current = parsed
        origin = 'remote'
        fetchedAt = now()
        writeCache()
        return true
      } catch {
        // The shipped or cached copy remains in force.
      } finally {
        clearTimeout(timeout)
      }
    }
    return false
  }

  const refresh = () => {
    if (inFlight !== null) return inFlight
    lastAttemptAt = now()
    inFlight = fetchCatalog().finally(() => {
      inFlight = null
    })
    return inFlight
  }

  const payload = (): PeakRatePayload => ({
    profiles: current?.profiles ?? [],
    ...(current?.updatedAt === undefined ? {} : { updatedAt: current.updatedAt }),
    ...(fetchedAt === 0 ? {} : { fetchedAt: new Date(fetchedAt).toISOString() }),
    origin,
  })

  ctx.inject(['connection'], injected => {
    const routes = (injected.get('connection') as { fetch?: RouteRegistry } | undefined)?.fetch
    if (routes === undefined) return
    ctx.effect(() => {
      load()
      const release = routes.register({
        path: PEAKRATE_PATH,
        methods: ['GET', 'POST'],
        requestBody: 'buffered',
        fetch: async request => {
          load()
          const at = now()
          const stale = fetchedAt === 0 || fetchedAt + PEAKRATE_REFRESH_MS < at
          const retryReady = lastAttemptAt === 0 || lastAttemptAt + PEAKRATE_RETRY_MS < at
          if (request.method === 'POST' || (stale && retryReady)) {
            await refresh()
          }
          return new Response(JSON.stringify(payload()), {
            headers: {
              'content-type': 'application/json; charset=utf-8',
              'cache-control': 'no-store',
            },
          })
        },
      })
      return () => {
        disposed = true
        if (typeof release === 'function') void (release as () => unknown)()
      }
    }, 'dsh-deepclaude: peak rate route')
  })
}
