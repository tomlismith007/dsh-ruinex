import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const FONT_ROUTE_PREFIX = '/api/dsh-deepclaude/fonts'

export const SHIPPED_FONTS = [
  'InterVariable.woff2',
  'NotoSerifVariable.woff2',
  'JetBrainsMonoVariable.woff2',
  'JetBrainsMonoItalicVariable.woff2',
] as const

export type ShippedFontFile = (typeof SHIPPED_FONTS)[number]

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

function resolveFontsDir(override?: string): string {
  if (override !== undefined) return override
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    join(here, 'fonts'),
    join(here, 'data'),
    join(here, '..', 'fonts'),
    join(here, '..', 'fonts', 'data'),
  ]
  return candidates.find(dir => existsSync(join(dir, SHIPPED_FONTS[0]))) ?? candidates[0]!
}

/**
 * Serves the shipped SIL OFL 1.1 webfonts from the host half so the client
 * bundle stays free of font bytes while DSH renders clean Latin, Mono and
 * symbol cuts.
 */
export function mountFonts(ctx: HostContext, options: { readonly fontsDir?: string } = {}): void {
  const fontsDir = resolveFontsDir(options.fontsDir)
  ctx.inject(['connection'], injected => {
    const routes = (injected.get('connection') as { fetch?: RouteRegistry } | undefined)?.fetch
    if (routes === undefined) return
    ctx.effect(() => {
      const releases: unknown[] = []
      for (const file of SHIPPED_FONTS) {
        let cached: Buffer | null = null
        const filePath = join(fontsDir, file)
        const release = routes.register({
          path: `${FONT_ROUTE_PREFIX}/${file}`,
          methods: ['GET'],
          requestBody: 'buffered',
          fetch: async () => {
            try {
              cached ??= readFileSync(filePath)
            } catch {
              return new Response('font unavailable', {
                status: 404,
                headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
              })
            }
            return new Response(new Uint8Array(cached), {
              headers: {
                'content-type': 'font/woff2',
                'cache-control': 'public, max-age=86400',
              },
            })
          },
        })
        releases.push(release)
      }
      return () => {
        for (const release of releases) {
          if (typeof release === 'function') void (release as () => unknown)()
        }
      }
    }, 'dsh-deepclaude: font routes')
  })
}
