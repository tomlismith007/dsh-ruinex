import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PEAKRATE_PATH, mountPeakrate } from '../src/host/peakrate/service.ts'
import { MODEL_COPY_PATH, mountModelCopy } from '../src/host/model-copy/service.ts'
import { PEAKRATE_ROUTE } from '../src/client/features/composer-model/rate-data.ts'
import { MODEL_COPY_ROUTE } from '../src/client/features/composer-model/model-data.ts'

interface Route {
  readonly path: string
  readonly methods: readonly string[]
  readonly requestBody: 'buffered' | 'streaming'
  readonly fetch: (request: Request) => Promise<Response>
}

function createHost(connection: unknown = undefined) {
  const routes: Route[] = []
  const context = {
    get(name: string) {
      return name === 'connection' ? connection : undefined
    },
    inject(_names: readonly string[], run: (scope: unknown) => void) {
      run({
        get(name: string) {
          if (name !== 'connection' || connection === undefined) return undefined
          return { fetch: { register(route: Route) { routes.push(route); return () => {} } } }
        },
      })
    },
    effect(run: () => unknown) {
      return run()
    },
  }
  return { context, routes }
}

test('the model copy route serves the shipped localized copy document', async () => {
  assert.equal(MODEL_COPY_ROUTE, MODEL_COPY_PATH)
  const host = createHost({})
  mountModelCopy(host.context as unknown as Parameters<typeof mountModelCopy>[0])
  const route = host.routes.find(item => item.path === MODEL_COPY_PATH)
  assert.ok(route)
  assert.match(route.path, /^\/api\//u)
  assert.deepEqual(route.methods, ['GET'])
  const response = await route.fetch(new Request('http://localhost' + MODEL_COPY_PATH))
  assert.equal(response.status, 200)
  const document = await response.json() as { version?: number; families?: unknown[] }
  assert.equal(document.version, 1)
  assert.ok(Array.isArray(document.families) && document.families.length > 0)
})

test('the peak-rate route refreshes and returns a validated profile catalog', async () => {
  assert.equal(PEAKRATE_ROUTE, PEAKRATE_PATH)
  const catalog = JSON.parse(
    readFileSync('src/host/peakrate/data/peakrate-catalog.json', 'utf8'),
  ) as { schemaVersion: number; profiles: unknown[] }
  const host = createHost({})
  mountPeakrate(host.context as unknown as Parameters<typeof mountPeakrate>[0], {
    cachePath: null,
    sourceUrls: ['https://example.invalid/peakrate.json'],
    fetchImpl: async () => new Response(JSON.stringify(catalog), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  })
  const route = host.routes.find(item => item.path === PEAKRATE_PATH)
  assert.ok(route)
  assert.match(route.path, /^\/api\//u)
  assert.deepEqual(route.methods, ['GET', 'POST'])
  const response = await route.fetch(new Request('http://localhost' + PEAKRATE_PATH))
  assert.equal(response.status, 200)
  const payload = await response.json() as {
    profiles?: unknown[]
    origin?: string
    fetchedAt?: string
  }
  assert.equal(payload.origin, 'remote')
  assert.ok((payload.profiles?.length ?? 0) > 0)
  assert.equal(typeof payload.fetchedAt, 'string')
})

test('the model routes stay absent when the host publishes no connection', () => {
  const host = createHost()
  mountModelCopy(host.context as unknown as Parameters<typeof mountModelCopy>[0])
  mountPeakrate(host.context as unknown as Parameters<typeof mountPeakrate>[0])
  assert.equal(host.routes.length, 0)
})
