import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FONT_ROUTE_PREFIX, mountFonts, SHIPPED_FONTS } from '../src/host/fonts/service.ts'

interface Route {
  readonly path: string
  readonly methods: readonly string[]
  readonly requestBody: 'buffered' | 'streaming'
  readonly fetch: (request: Request) => Promise<Response>
}

function createHost(connection: unknown = undefined) {
  const routes: Route[] = []
  let disposed = 0
  const context = {
    get(name: string) {
      return name === 'connection' ? connection : undefined
    },
    inject(_names: readonly string[], run: (scope: unknown) => void) {
      run({
        get(name: string) {
          if (name !== 'connection' || connection === undefined) return undefined
          return {
            fetch: {
              register(route: Route) {
                routes.push(route)
                return () => { disposed += 1 }
              },
            },
          }
        },
      })
    },
    effect(run: () => unknown) {
      return run()
    },
  }
  return { context, routes, disposedCount: () => disposed }
}

test('the font service registers routes for all shipped SIL OFL webfonts', async () => {
  const host = createHost({})
  const teardown = mountFonts(host.context as unknown as Parameters<typeof mountFonts>[0])
  void teardown

  assert.equal(host.routes.length, SHIPPED_FONTS.length)
  for (const file of SHIPPED_FONTS) {
    const path = `${FONT_ROUTE_PREFIX}/${file}`
    const route = host.routes.find(entry => entry.path === path)
    assert.ok(route, `missing route for ${file}`)
    assert.deepEqual(route.methods, ['GET'])
    const response = await route.fetch(new Request(`http://localhost${path}`))
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'font/woff2')
    const bytes = new Uint8Array(await response.arrayBuffer())
    assert.ok(bytes.byteLength > 1000, `${file} should return font bytes`)
  }
})

test('font routes stay absent when connection is missing and return 404 when font directory is empty', async () => {
  const noConnection = createHost()
  mountFonts(noConnection.context as unknown as Parameters<typeof mountFonts>[0])
  assert.equal(noConnection.routes.length, 0)

  const emptyDir = mkdtempSync(join(tmpdir(), 'dsh-deepclaude-fonts-'))
  try {
    const host = createHost({})
    mountFonts(host.context as unknown as Parameters<typeof mountFonts>[0], { fontsDir: emptyDir })
    const route = host.routes[0]
    assert.ok(route)
    const response = await route.fetch(new Request(`http://localhost${route.path}`))
    assert.equal(response.status, 404)
  } finally {
    rmSync(emptyDir, { recursive: true, force: true })
  }
})
