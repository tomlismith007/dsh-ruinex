import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { UsageHeatmap } from '../../src/client/features/usage-heatmap/Heatmap.tsx'
import { TOKEN_VARIABLES_CSS } from '../../src/client/theme/tokens.ts'
import type { UsageSnapshot } from '../../src/shared/usage.ts'

const now = new Date(2026, 10, 3, 12).getTime()
const days = [
  ['2026-10-28', 96_400_000],
  ['2026-10-29', 58_200_000],
  ['2026-10-30', 124_800_000],
  ['2026-10-31', 18_600_000],
  ['2026-11-01', 0],
  ['2026-11-02', 72_500_000],
  ['2026-11-03', 38_900_000],
] as const

const snapshot: UsageSnapshot = {
  version: 2,
  days: days.map(([day, tokens]) => [day, tokens]),
  workspaces: [
    { name: 'dsh-deepclaude', tokens: 271_550_073 },
    { name: 'Memoria', tokens: 231_812_370 },
    { name: 'test', tokens: 74_425_377 },
    { name: 'harness_loop', tokens: 57_726_618 },
    { name: 'anything', tokens: 24_304_513 },
    { name: 'default-workspace', tokens: 6_187_922 },
    { name: 'personal-agent-ui', tokens: 147_895 },
  ],
  totals: {
    tokens: 666_154_768,
    cacheTokens: 638_450_238,
    outputTokens: 5_870_708,
    prompts: 67,
    sessions: 30,
    activeDays: 7,
    streak: 3,
  },
  pending: 0,
  computedAt: now,
}

const card = renderToStaticMarkup(createElement(UsageHeatmap, { snapshot, language: 'zh', now }))
const heat = readFileSync(new URL('../../src/client/features/usage-heatmap/heatmap.css', import.meta.url), 'utf8')

type Preview = { width: number; dark: boolean; padded: boolean }

const html = ({ width, dark, padded }: Preview) => `<!doctype html>
<html lang="zh"><head><meta charset="utf-8"><style>
${TOKEN_VARIABLES_CSS}
${heat}
:root { --dsc-font-ui: "Segoe UI", "Microsoft YaHei", system-ui, sans-serif; --dsc-composer-width: ${width}px; }
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  padding: ${padded ? 40 : 16}px;
  background: ${dark ? '#151515' : '#f4f2ec'};
  color: var(--dsc-text);
  font-family: var(--dsc-font-ui);
}
.preview { width: ${padded ? 800 : width}px; margin: ${padded ? '0 auto' : '0'}; }
.preview-head { margin: 0 0 ${padded ? 14 : 10}px ${padded ? 2 : 1}px; color: ${dark ? '#a8a8a8' : '#6b6b6b'}; font-size: ${padded ? 12 : 11}px; }
</style></head>
<body data-dsh-deepclaude${dark ? ' data-ds-dark-theme' : ''}>
  <div class="preview">
    <div class="preview-head">Usage card · ${width}px ${padded ? 'Composer column' : 'column'}${dark ? ' · dark' : padded ? ' · light' : ''}</div>
    <div data-dsc-usage-seat>${card}</div>
  </div>
</body></html>`

const output = new URL('../../artifacts/visual/', import.meta.url)
mkdirSync(output, { recursive: true })
for (const dark of [false, true]) {
  const name = dark ? 'usage-dark.html' : 'usage-light.html'
  writeFileSync(new URL(name, output), html({ width: 770, dark, padded: true }))
}
for (const width of [320, 360, 420, 480, 560, 600, 620, 640, 680, 720, 760, 770]) {
  writeFileSync(new URL(`usage-w${width}.html`, output), html({ width, dark: false, padded: false }))
}
