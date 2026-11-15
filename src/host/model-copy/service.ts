import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const MODEL_COPY_PATH = '/api/dsh-deepclaude/model-descriptions.json'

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

function resolveCopyPath(override?: string) {
  if (override !== undefined) return override
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    join(here, 'model-descriptions.json'),
    join(here, 'data', 'model-descriptions.json'),
    join(here, '..', 'model-descriptions.json'),
    join(here, '..', '..', 'client', 'features', 'composer-model', 'data', 'model-descriptions.json'),
    join(here, '..', 'client', 'features', 'composer-model', 'data', 'model-descriptions.json'),
  ]
  return candidates.find(path => existsSync(path)) ?? candidates[0]!
}

export function mountModelCopy(ctx: HostContext, options: { readonly copyPath?: string } = {}): void {
  const copyPath = resolveCopyPath(options.copyPath)
  ctx.inject(['connection'], injected => {
    const routes = (injected.get('connection') as { fetch?: RouteRegistry } | undefined)?.fetch
    if (routes === undefined) return
    ctx.effect(() => {
      let body: string | null = null
      const release = routes.register({
        path: MODEL_COPY_PATH,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: async () => {
          try {
            body ??= readFileSync(copyPath, 'utf8')
          } catch {
            return new Response(JSON.stringify({ error: 'model copy unavailable' }), {
              status: 404,
              headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
            })
          }
          return new Response(body, {
            headers: {
              'content-type': 'application/json; charset=utf-8',
              'cache-control': 'no-cache',
            },
          })
        },
      })
      return () => {
        if (typeof release === 'function') void (release as () => unknown)()
      }
    }, 'dsh-deepclaude: model copy route')
  })
}
