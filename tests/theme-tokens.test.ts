import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { apply } from '../src/client/index.ts'
import type { ThemeHostContext, ThemeLogger } from '../src/client/activation.ts'

function createDocument() {
  return new JSDOM('<!doctype html><html><head></head><body><main id="host"></main></body></html>', {
    url: 'http://localhost/',
  }).window.document
}

function createHarness() {
  const disposers: (() => void)[] = []
  const logger: ThemeLogger = { error() {} }
  const ctx: ThemeHostContext = {
    effect(run) {
      const disposer = run()
      if (typeof disposer === 'function') disposers.push(disposer)
    },
    logger,
  }
  return {
    ctx,
    logger,
    dispose() {
      for (const disposer of disposers.splice(0).reverse()) disposer()
    },
  }
}

test('theme tokens mount under the root markers and are removed on teardown', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const style = document.querySelector('style[data-dsc-theme-tokens]')
  const composerStyle = document.querySelector('style[data-dsc-composer-style]')
  assert.ok(document.querySelector('style[data-dsc-base-tokens]'))
  assert.ok(style)
  assert.ok(composerStyle)
  assert.match(style.textContent ?? '', /--dsc-accent:\s*#4d6bfe/i)
  assert.match(style.textContent ?? '', /--dsc-sidebar:\s*#eeeef1/i)
  assert.match(style.textContent ?? '', /--dsc-sidebar:\s*#1c1c1f/i)
  assert.match(style.textContent ?? '', /--dsc-workbench:\s*#151517/i)
  assert.match(style.textContent ?? '', /--dsc-composer-surface:\s*#28282c/i)
  assert.match(style.textContent ?? '', /--dsc-control:\s*#eeeef2/i)
  assert.match(style.textContent ?? '', /--dsc-control:\s*#242428/i)
  assert.match(style.textContent ?? '', /--dsc-composer-width:\s*770px/i)
  assert.match(style.textContent ?? '', /--dsc-composer-min-height:\s*42px/i)
  assert.match(style.textContent ?? '', /--dsc-chip-height:\s*20px/i)
  assert.match(style.textContent ?? '', /--dsc-chip-gap:\s*6px/i)
  // The view-tabs capsule keeps its own surface tokens: the selected pill has to
  // stay lighter than the track in both palettes, so these cannot borrow the
  // page-surface values.
  assert.match(style.textContent ?? '', /--dsc-segment-track:\s*#f0f0f3/i)
  assert.match(style.textContent ?? '', /--dsc-segment-track:\s*#242428/i)
  assert.match(style.textContent ?? '', /--dsc-segment-pill:\s*#ffffff/i)
  assert.match(style.textContent ?? '', /--dsc-segment-pill:\s*#323238/i)
  assert.match(style.textContent ?? '', /--dsc-segment-hover:\s*#e7e7ec/i)
  assert.match(style.textContent ?? '', /--dsc-segment-hover:\s*#2c2c32/i)
  assert.match(style.textContent ?? '', /--dsc-segment-edge:\s*rgb\(24 24 27 \/ 9%\)/i)
  assert.match(style.textContent ?? '', /--dsc-segment-edge:\s*rgb\(255 255 255 \/ 10%\)/i)
  assert.match(style.textContent ?? '', /--dsc-segment-ink:\s*#52525b/i)
  assert.match(style.textContent ?? '', /--dsc-segment-ink:\s*#b0b0ba/i)
  assert.match(style.textContent ?? '', /--dsc-segment-ink-active:\s*#111114/i)
  assert.match(style.textContent ?? '', /--dsc-segment-ink-active:\s*#ffffff/i)
  assert.match(style.textContent ?? '', /body\[data-dsh-ruinex\]/)
  assert.match(style.textContent ?? '', /data-ds-dark-theme/)
  assert.match(composerStyle.textContent ?? '', /\[data-composer-card\]/)
  assert.match(composerStyle.textContent ?? '', /button\[class\*="_primary"\]/)
  assert.match(style.textContent ?? '', /data-slot\^="conversation\.input\."/)
  assert.equal(document.body.getAttribute('data-dsh-ruinex'), 'true')

  harness.dispose()

  assert.equal(document.querySelector('style[data-dsc-theme-tokens]'), null)
  assert.equal(document.querySelector('style[data-dsc-composer-style]'), null)
  assert.equal(document.body.hasAttribute('data-dsh-ruinex'), false)
})

test('the transcript column keeps the host measure and the Composer follows it', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  // The host owns the column clamp and both width handles. The theme leaves the
  // column alone and measures the Composer against it, so a resize moves one box
  // and the other follows instead of drifting apart.
  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  assert.doesNotMatch(css, /--dsh-chat-content-width:\s*var\(--dsc-composer-width\)/)
  assert.doesNotMatch(css, /--dsh-composer-card-max-width:\s*calc\(var\(--dsc-composer-width\)/)
  assert.match(css, /var\(--dsh-chat-content-width, 770px\) \+ 32px/)

  harness.dispose()
})

test('left sidebar mounts Scheme B stylesheet without motion observers and can be disabled independently', async () => {
  const document = createDocument()
  document.body.insertAdjacentHTML('beforeend', `
    <div data-slot="root">
      <div id="frame" data-rightbar-collapsed="true">
        <div class="mP3x-q_sidebarCol"></div>
        <div class="mP3x-q_centerCol"></div>
      </div>
    </div>
  `)
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const sidebarStyle = document.querySelector('style[data-dsc-sidebar-style]')
  assert.ok(sidebarStyle)
  assert.equal(document.querySelector('style[data-dsc-sidebar-workspaces-style]'), null)
  assert.equal(document.querySelector('style[data-dsc-sidebar-motion-style]'), null)
  const sidebarCss = sidebarStyle.textContent ?? ''
  assert.match(sidebarCss, /--dsh-sidebar-paint-inset:\s*0px;/)
  assert.match(sidebarCss, /\[class\*="_newSessionRow"\] \{[^}]*margin:\s*0 0 8px;/)
  assert.match(sidebarCss, /:is\(\[class\$="_newSession"\], \[class\*="_newSession "\]\) \{[^}]*height:\s*34px;[^}]*background:\s*var\(--dsc-btn-surface\);/)
  assert.match(sidebarCss, /\[class\*="_scrollRegion"\] \{[^}]*margin-top:\s*0;[^}]*overflow:\s*hidden;/)
  assert.match(sidebarCss, /\[class\*="_scrollArea"\] \{[^}]*grid-template-rows:\s*0 max-content 0 minmax\(0, 1fr\);[^}]*overflow-y:\s*hidden;/)
  assert.match(
    sidebarCss,
    /\[class\*="_regionArea"\] \{[^}]*min-height:\s*0;[^}]*height:\s*100%;[^}]*overflow:\s*visible;/,
  )
  assert.match(
    sidebarCss,
    /\[class\*="_regionArea"\] \[class\*="_root"\]:has\(\[class\*="_listArea"\]\) \{[^}]*flex:\s*1 1 0;[^}]*height:\s*100%;[^}]*max-height:\s*100%;[^}]*min-height:\s*0;/,
  )
  assert.match(
    sidebarCss,
    /\[class\*="_listArea"\] \{[^}]*box-sizing:\s*border-box;[^}]*margin-left:\s*0;[^}]*margin-right:\s*calc\(2px - var\(--dsh-sidebar-inline-padding\)\);[^}]*padding-left:\s*0;[^}]*padding-right:\s*max\(0px, calc\(var\(--dsh-sidebar-inline-padding\) - var\(--dsh-scrollbar-width, 5px\) - 2px\)\);[^}]*padding-bottom:\s*12px;[^}]*overflow-y:\s*auto;/,
  )
  assert.match(sidebarCss, /\[class\*="_panelRow"\][^\{]*\{[^}]*height:\s*30px;[^}]*border:\s*0;/)
  assert.match(sidebarCss, /\[class\*="_sectionHeader"\] \{[^}]*position:\s*sticky;[^}]*top:\s*0;[^}]*background:\s*var\(--dsc-sidebar\);/)
  assert.match(sidebarCss, /\[class\*="_projectRow"\] \{[^}]*height:\s*30px;[^}]*border-radius:\s*8px;[^}]*corner-shape:\s*round;/)
  assert.match(sidebarCss, /\[class\*="_projectRow"\] \[class\*="_chevron"\] \{\s*display:\s*none;\s*\}/)
  assert.doesNotMatch(sidebarCss, /\[class\*="_groupSection"\] \[class\*="_sessionRow"\]::before/)
  assert.match(sidebarCss, /\[class\*="_sessionRow"\] \{[^}]*padding-inline-start:\s*calc\(8px \+ var\(--dsh-workspace-indent, 0px\)\);[^}]*border-radius:\s*8px;[^}]*corner-shape:\s*round;/)
  assert.match(sidebarCss, /\[class\*="_sessionRow"\] \[class\*="_title"\] \{[^}]*margin-inline:\s*8px 6px;/)
  assert.doesNotMatch(sidebarCss, /\[class\*="_sessionRow"\] > \[class\*="_slot"\]/)
  assert.match(sidebarCss, /\[class\*="_sessionRow"\]\[class\*="_selected"\]:not\(\[class\*="_dropAfter"\]\)::after \{[^}]*left:\s*2px;[^}]*width:\s*2px;[^}]*height:\s*14px;[^}]*border-radius:\s*999px;[^}]*corner-shape:\s*round;[^}]*background:\s*var\(--dsc-accent\);/)
  assert.doesNotMatch(sidebarCss, /@keyframes dsc-card-reveal-left/)

  const frame = document.querySelector<HTMLElement>('#frame')
  assert.ok(frame)
  frame.setAttribute('data-sidebar-collapsed', 'true')
  frame.setAttribute('data-animating', 'true')
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(frame.hasAttribute('data-dsc-sidebar-transition'), false)

  harness.dispose()
  assert.equal(document.querySelector('style[data-dsc-sidebar-style]'), null)
})

test('Windows collapsed sidebar preserves a 48px icon rail, coexists with rightbar resize, yields to drawer, and restores on teardown', async () => {
  const document = createDocument()
  document.documentElement.setAttribute('data-windows-titlebar', 'true')
  document.body.insertAdjacentHTML('beforeend', `
    <div data-slot="root">
      <div id="frame" style="grid-template-columns: 264px minmax(0px, 1fr) minmax(0px, 0px); --dsh-windows-sidebar-width: 264px">
        <div class="mP3x-q_sidebarCol"></div>
        <div class="mP3x-q_centerCol"></div>
      </div>
    </div>
  `)
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  assert.equal(document.body.getAttribute('data-dsc-sidebar-rail'), 'true')
  const tokensCss = document.querySelector('style[data-dsc-theme-tokens]')?.textContent ?? ''
  const sidebarCss = document.querySelector('style[data-dsc-sidebar-style]')?.textContent ?? ''
  assert.match(tokensCss, /--dsc-rail-width:\s*48px;/)
  assert.match(sidebarCss, /\[class\*="_toggle"\]::before \{[^}]*mask-image:\s*url\("data:image\/svg\+xml/)
  assert.match(sidebarCss, /\[class\*="_panelEntryActive"\]::before/)

  const frame = document.querySelector<HTMLElement>('#frame')
  assert.ok(frame)

  // Collapse on Windows: host writes 0px track 1 -> rail sync rewrites only track 1 to 48px.
  frame.setAttribute('data-sidebar-collapsed', 'true')
  frame.style.gridTemplateColumns = '0px minmax(400px, 1fr) minmax(0px, 380px)'
  frame.style.setProperty('--dsh-windows-sidebar-width', '0px')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.style.gridTemplateColumns, '48px minmax(400px, 1fr) minmax(0px, 380px)')
  assert.equal(frame.style.getPropertyValue('--dsh-windows-sidebar-width'), '48px')

  // Rightbar resize while collapsed keeps track 1 at 48px and preserves the new rightbar track.
  frame.style.gridTemplateColumns = '0px minmax(400px, 1fr) minmax(0px, 460px)'
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.style.gridTemplateColumns, '48px minmax(400px, 1fr) minmax(0px, 460px)')

  // Narrow drawer mode yields back to 0px so the rail never overlaps narrow windows.
  frame.setAttribute('data-sidebar-drawer', 'true')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.style.gridTemplateColumns, '0px minmax(400px, 1fr) minmax(0px, 460px)')
  assert.equal(frame.style.getPropertyValue('--dsh-windows-sidebar-width'), '0px')

  // Leaving drawer mode restores the 48px rail immediately.
  frame.removeAttribute('data-sidebar-drawer')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.style.gridTemplateColumns, '48px minmax(400px, 1fr) minmax(0px, 460px)')

  // Expanding leaves host's expanded width untouched.
  frame.removeAttribute('data-sidebar-collapsed')
  frame.style.gridTemplateColumns = '264px minmax(400px, 1fr) minmax(0px, 460px)'
  frame.style.setProperty('--dsh-windows-sidebar-width', '264px')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.style.gridTemplateColumns, '264px minmax(400px, 1fr) minmax(0px, 460px)')

  // Teardown while collapsed restores 0px and clears the body marker.
  frame.setAttribute('data-sidebar-collapsed', 'true')
  frame.style.gridTemplateColumns = '0px minmax(0px, 1fr) minmax(0px, 0px)'
  frame.style.setProperty('--dsh-windows-sidebar-width', '0px')
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(frame.style.gridTemplateColumns, '48px minmax(0px, 1fr) minmax(0px, 0px)')

  harness.dispose()
  assert.equal(document.body.hasAttribute('data-dsc-sidebar-rail'), false)
  assert.equal(frame.style.gridTemplateColumns, '0px minmax(0px, 1fr) minmax(0px, 0px)')
  assert.equal(frame.style.getPropertyValue('--dsh-windows-sidebar-width'), '0px')
})

test('sidebar mounts Kubai line-duo icons (including square-pen) non-invasively and restores native SVGs on teardown', async () => {
  const document = createDocument()
  document.documentElement.setAttribute('data-windows-titlebar', 'true')
  document.body.insertAdjacentHTML('beforeend', `
    <div data-slot="root">
      <div id="frame" data-sidebar-collapsed="true">
        <div class="mP3x-q_sidebarCol">
          <div data-slot="sidebar">
            <div class="wtg9ga_root wtg9ga_collapsed">
              <div class="wtg9ga_logoRow">
                <button type="button" class="wtg9ga_toggle"><svg class="wtg9ga_panelIcon"></svg></button>
              </div>
              <div class="wtg9ga_newSessionRow">
                <div data-slot="sidebar.session.action">
                  <button type="button" class="wtg9ga_newSession">
                    <span class="wtg9ga_newSessionLabelMask"><span class="wtg9ga_newSessionContent"><svg id="hostNew"></svg></span></span>
                  </button>
                </div>
              </div>
              <div class="wtg9ga_scrollRegion"><div class="wtg9ga_scrollArea">
                <nav class="wtg9ga_panelList">
                  <div class="wtg9ga_panelEntry"><button type="button" class="wtg9ga_panelRow" aria-label="插件"><span class="wtg9ga_panelGlyph"><svg id="hostPlug"></svg></span></button></div>
                  <div class="wtg9ga_panelEntry"><button type="button" class="wtg9ga_panelRow" aria-label="插件市场"><span class="wtg9ga_panelGlyph"><svg id="hostMarket"></svg></span></button></div>
                  <div class="wtg9ga_panelEntry"><button type="button" class="wtg9ga_panelRow" aria-label="自动化任务"><span class="wtg9ga_panelGlyph"><svg id="hostCron"></svg></span></button></div>
                  <div class="wtg9ga_panelEntry"><button type="button" class="wtg9ga_panelRow" aria-label="上下文洞察"><span class="wtg9ga_panelGlyph"><svg id="hostCtx"></svg></span></button></div>
                  <div class="wtg9ga_panelEntry"><button type="button" class="wtg9ga_panelRow" aria-label="代码评审"><span class="wtg9ga_panelGlyph"><svg id="hostReview"></svg></span></button></div>
                  <div><button type="button" class="wtg9ga_panelRow" aria-haspopup="menu" aria-label="更多"><span class="wtg9ga_panelGlyph"><svg id="hostMore"></svg></span></button></div>
                  <div class="wtg9ga_panelEntry"><button type="button" class="wtg9ga_panelRow" aria-label="自定义未知面板"><span class="wtg9ga_panelGlyph"><svg id="hostCustom"></svg></span></button></div>
                </nav>
                <div class="wtg9ga_regionArea">
                  <div class="ws_root ws_rail">
                    <div class="ws_sectionHeader">
                      <div class="ws_headerActions">
                        <div class="menu_anchor"><button type="button" class="ws_iconButton ws_wide" aria-label="视图选项"><svg id="hostViewOpts"></svg></button></div>
                        <button type="button" class="ws_iconButton" aria-label="添加工作区"><svg id="hostAddWs"></svg></button>
                      </div>
                    </div>
                    <div class="ws_search"><button type="button" class="ws_searchButton" aria-label="搜索会话"><svg id="hostSearch"></svg></button></div>
                  </div>
                </div>
              </div></div>
              <div class="wtg9ga_footArea">
                <div class="wtg9ga_footerActions">
                  <div class="dshRemoteSidebarEntry"><button type="button" class="dshRemoteModeButton"><span class="dshRemoteComputerIcon"><svg id="hostRemote"></svg></span></button></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `)
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  assert.equal(document.querySelector('[data-dsc-kubai-icon="sidebar"]')?.querySelector('svg')?.classList.contains('kubai-icon-sidebar'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="square-pen"]')?.querySelector('svg')?.classList.contains('kubai-icon-square-pen'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="puzzle"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="blocks"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="clock"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="file-text"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="git-pull-request"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="layout-grid"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="sliders"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="folder-plus"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="search"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)
  assert.equal(document.querySelector('[data-dsc-kubai-icon="monitor"]')?.querySelector('svg')?.classList.contains('kubai-line'), true)

  // Host SVGs stay attached (non-invasive) and unknown third-party panels stay untouched.
  assert.equal(document.getElementById('hostNew')?.getAttribute('data-dsc-kubai-host'), 'true')
  assert.equal(document.getElementById('hostCustom')?.hasAttribute('data-dsc-kubai-host'), false)

  // Centering rules zero out inner label-mask baseline offsets.
  const sidebarCss = document.querySelector('style[data-dsc-sidebar-style]')?.textContent ?? ''
  assert.match(sidebarCss, /\[class\*="_newSessionLabelMask"\][\s\S]*?line-height:\s*0\s*!important;/)
  assert.match(sidebarCss, /\[data-slot="sidebar\.session\.action"\]/)

  harness.dispose()
  assert.equal(document.querySelector('.dsc-kubai-slot'), null)
  assert.equal(document.getElementById('hostNew')?.hasAttribute('data-dsc-kubai-host'), false)
})

test('the host fullscreen right panel keeps the centre column out of its paint', () => {
  const document = createDocument()
  document.body.insertAdjacentHTML('beforeend', `
    <div data-slot="root">
      <div id="frame" data-rightbar-fullscreen>
        <div id="centre" class="mP3x-q_centerCol"></div>
        <div class="mP3x-q_rightbarCol">
          <div id="panel" data-sidebar-right-panel data-sidebar-right-open></div>
        </div>
      </div>
    </div>
  `)
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const frame = document.querySelector<HTMLElement>('#frame')
  const centre = document.querySelector<HTMLElement>('#centre')
  const panel = document.querySelector<HTMLElement>('#panel')
  assert.ok(frame)
  assert.ok(centre)
  assert.ok(panel)
  assert.equal(document.defaultView?.getComputedStyle(centre).visibility, 'hidden')
  assert.equal(document.defaultView?.getComputedStyle(centre).pointerEvents, 'none')

  panel.removeAttribute('data-sidebar-right-open')
  assert.equal(document.defaultView?.getComputedStyle(centre).visibility, 'visible')
  panel.setAttribute('data-sidebar-right-open', '')

  frame.removeAttribute('data-rightbar-fullscreen')
  assert.equal(document.defaultView?.getComputedStyle(centre).visibility, 'visible')

  harness.dispose()
})

test('a blank session gives its height to the hero block and pins the Composer to the bottom', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  // The host centres the hero block; the theme hands the free height to it instead.
  assert.match(css, /\[data-phase="hero"\] \[data-conversation-scroll\] \{\s*justify-content: flex-start;/)
  assert.match(css, /\[data-phase="hero"\] \[data-composer-seat\] \{\s*flex: 1 1 auto;/)
  assert.match(
    css,
    /\[data-phase="hero"\] \[class\*="_composerHero"\] \{[^}]*flex: 1 1 auto;[^}]*justify-content: flex-start;/,
  )
  // HeroShell keeps its own height and the auto margin absorbs the slack above the Composer.
  assert.match(
    css,
    /\[data-phase="hero"\] \[class\*="_composerHero"\] > :first-child \{[^}]*height: auto;[^}]*margin-bottom: auto;/,
  )

  harness.dispose()
})

test('the blank-session workspace row takes the Composer card\'s box, not the hero\'s', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  // The host boxes the row with the hero — the Composer column plus one side
  // clearance per edge — so a row that inherits it sits in a gutter left of the
  // card. The theme measures the row against the host column and centres it on
  // the same axis; the clearance is subtracted so a narrow window keeps both
  // boxes equal.
  const row = css.match(/\[class\*="_heroWorkspaceRow"\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(
    row,
    /width: min\(calc\(var\(--dsh-chat-content-width, 770px\) \+ 32px\), calc\(100% - 2 \* var\(--dsh-composer-side-clearance, 16px\)\)\);/,
  )
  assert.match(row, /margin: var\(--dsc-composer-row-gap\) auto 0;/)
  assert.match(row, /padding: 0;/)
  assert.doesNotMatch(row, /padding: 0 16px;/)
  // A long workspace name gives way inside its chip instead of overflowing the column.
  assert.match(
    css,
    /\[class\*="_heroWorkspaceRow"\] > \* \{[^}]*min-width: 0;/,
  )

  harness.dispose()
})

test('the centre workbench card uses the card surface while the sidebar stays on the flat ground', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  // Under the top-wrapped framed-sheet shell, the outer frame drops its 40px
  // top padding onto the left sidebar column alone, while the centre main panel
  // rises as a rounded card on --dsc-surface and the sidebar stays flat on --dsc-sidebar.
  assert.match(
    css,
    /html\[data-windows-titlebar\] body\[data-dsh-ruinex\] \[data-slot="root"\] > div \{\s*padding-top: 0 !important;/,
  )
  assert.match(
    css,
    /html\[data-windows-titlebar\] body\[data-dsh-ruinex\] \[data-slot="root"\] > div > \[class\*="_sidebarCol"\] \{[^}]*padding-top: var\(--dsc-wco-height, var\(--dsh-windows-titlebar-height, 40px\)\);/,
  )
  assert.doesNotMatch(css, /container:\s*dsc-center-card/)
  assert.match(
    css,
    /\[class\*="_centerCol"\] > \[class\*="_mainPanel"\] \{[^}]*background: var\(--dsc-workbench\);[^}]*border: 1px solid var\(--dsc-panel-border\);[^}]*border-radius: var\(--dsc-panel-radius\);/,
  )
  assert.match(css, /--dsc-canvas:\s*#eeeef1;/)
  assert.match(css, /--dsc-sidebar:\s*#eeeef1;/)
  assert.match(css, /--dsc-workbench:\s*#ffffff;/)
  // The workbench root and sticky Composer fade match the centre card surface,
  // while conversation messages and thinking rows stay host-native.
  assert.match(
    css,
    /\[data-slot="main\.conversation"\] > \[class\*="_root"\] \{\s*background: var\(--dsc-workbench\);/,
  )
  assert.match(
    css,
    /\[data-content-phase="active"\] \[data-composer-seat\] \{\s*background: linear-gradient\(180deg, transparent 0px, var\(--dsc-workbench\) 36px\);/,
  )
  assert.equal(document.querySelector('style[data-dsc-conversation-style]'), null)
  assert.equal(document.querySelector('style[data-dsc-conversation-cost]'), null)
  assert.equal(document.querySelector('style[data-dsc-process-flat]'), null)
  assert.equal(document.querySelector('style[data-dsc-reason-window]'), null)
  assert.doesNotMatch(css, /\[data-variant="think"\]\[data-expanded\]/)
  // The Composer input face keeps its original surface rule untouched.
  assert.doesNotMatch(css, /\[class\*="_scroll"\] \{[^}]*--dsc-workbench/)
  assert.doesNotMatch(css, /--dsc-rp-[a-z-]+: var\(--dsc-workbench\)/)

  harness.dispose()
})

test('the attachment rail and the editor share one painted surface', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = Array.from(document.querySelectorAll('style'))
    .map(style => style.textContent ?? '')
    .join('\n')
  // The host puts the attachment rail inside the card, before the editor. The
  // layout observer stamps data-dsc-has-attachments and data-dsc-attachment-rail
  // so extra slot wrappers or renamed host rail classes still merge into one
  // painted surface without casting a double shadow at their join.
  assert.match(
    css,
    /\[data-composer-card\]\[data-dsc-has-attachments\] \{\s*display: grid;/,
  )
  assert.match(
    css,
    /\[data-composer-card\]\[data-dsc-has-attachments\]::before \{\s*content: "";\s*grid-area: 2 \/ 1 \/ 4 \/ 2;/,
  )
  const backdrop = css.match(/::before \{[^}]*grid-area: 2 \/ 1 \/ 4 \/ 2;[^}]*\}/)?.[0] ?? ''
  assert.match(backdrop, /background: var\(--dsc-composer-surface\);/)
  assert.match(backdrop, /box-shadow: var\(--dsc-composer-shadow\);/)
  // The backdrop is paint only: previews must stay clickable through it.
  assert.match(backdrop, /pointer-events: none;/)

  // The rail draws the top half of the border, the editor the bottom half, and
  // neither paints a surface of its own.
  const rail = css.match(/\[data-composer-card\]\[data-dsc-has-attachments\] \[data-dsc-attachment-rail\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(rail, /grid-area: 2 \/ 1;/)
  assert.match(rail, /margin: 0;/)
  assert.match(rail, /border: 1px solid var\(--dsc-composer-border\);/)
  assert.match(rail, /border-bottom: 0;/)
  assert.match(rail, /background: transparent;/)
  assert.match(rail, /box-shadow: none;/)
  const nestedRail = css.match(/\[data-dsc-attachment-rail\] \[class\*="_rail"\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(nestedRail, /margin: 0;/)
  assert.match(nestedRail, /border: 0;/)
  const editor = css.match(/\[class\*="_scroll"\] \{\s*grid-area: 3 \/ 1;[^}]*\}/)?.[0] ?? ''
  assert.match(editor, /border-top: 0;/)
  assert.match(editor, /border-radius: 0 0 var\(--dsc-composer-radius\) var\(--dsc-composer-radius\);/)
  assert.match(editor, /background: transparent;/)
  assert.match(editor, /box-shadow: none;/)
  // The control row sits below the painted surface, outside it.
  const row = css.match(/\[data-composer-card\] > \[class\*="_row"\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(row, /grid-area: 4 \/ 1;/)
  assert.match(row, /margin: var\(--dsc-composer-row-gap\) 0 0;/)

  // The whole cap lights up with the editor, and both keep the dashed workspace face.
  assert.match(
    css,
    /\[data-composer-card\]:has\(\[class\*="_input"\]:focus\) > \[class\*="_scroll"\] \{\s*border-color: var\(--dsc-composer-border-focus\);/,
  )
  assert.match(
    css,
    /\[data-composer-card\]\[data-dsc-has-attachments\]:has\(\[class\*="_input"\]:focus\) \[data-dsc-attachment-rail\] \{\s*border-color: var\(--dsc-composer-border-focus\);/,
  )
  assert.match(
    css,
    /\[data-composer-card\]\[data-dsc-has-attachments\]\[class\*="_cardWorkspaceTrigger"\] \[data-dsc-attachment-rail\] \{\s*border-style: dashed;/,
  )

  // The composer root establishes the positioning block and the dock follows
  // measured card bounds rather than drifting wider than the card.
  assert.match(css, /\[data-dsc-composer-root\] \{\s*position: relative;/)
  assert.match(css, /left: var\(--dsc-dock-left, 50%\);/)
  assert.match(css, /width: var\(--dsc-dock-width,/)
  assert.match(css, /\[data-composer-dock\]\[data-dsc-dock-empty\] \{\s*padding-inline: 0;/)
  assert.match(css, /\[data-composer-dock\] \[data-dsc-dock-overflow="true"\] \{\s*display: none !important;/)

  // Without attachments the editor is still the only box that paints.
  const base = css.match(/\[data-composer-card\] > \[class\*="_scroll"\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(base, /border: 1px solid var\(--dsc-composer-border\);/)
  assert.match(base, /background: var\(--dsc-composer-surface\);/)
  assert.match(base, /box-shadow: var\(--dsc-composer-shadow\);/)

  harness.dispose()
})

test('webfonts register from host static routes with clean fallback stacks', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const tokensCss = document.querySelector('style[data-dsc-theme-tokens]')?.textContent ?? ''
  assert.match(tokensCss, /@font-face\s*\{[^}]*font-family:\s*'Ruinex Inter'/u)
  assert.match(tokensCss, /@font-face\s*\{[^}]*font-family:\s*'Ruinex Noto Serif'/u)
  assert.match(tokensCss, /url\('\/api\/dsh-ruinex\/fonts\/InterVariable\.woff2'\)/u)
  assert.match(tokensCss, /--dsc-tx-warn:/u)
  assert.match(tokensCss, /--dsc-tx-warn-bg:/u)

  harness.dispose()
})

test('Windows top-wrapped shell disables the full-width frame drag overlay over cards', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const tokensCss = document.querySelector('style[data-dsc-theme-tokens]')?.textContent ?? ''
  const frameBefore = tokensCss.match(/\[data-slot="root"\] > div::before \{[^}]*\}/)?.[0] ?? ''
  assert.match(frameBefore, /content:\s*none\s*!important;/)
  assert.match(frameBefore, /display:\s*none\s*!important;/)
  assert.match(frameBefore, /pointer-events:\s*none\s*!important;/)
  assert.match(frameBefore, /-webkit-app-region:\s*no-drag\s*!important;/)
  assert.match(frameBefore, /z-index:\s*-1;/)

  // Empty sidebar top strip keeps a scoped drag region clear of [data-windows-menu].
  const sidebarDrag = tokensCss.match(/\[class\*="_sidebarCol"\]::before \{[^}]*\}/)?.[0] ?? ''
  assert.match(sidebarDrag, /left:\s*var\(--dsc-windows-menu-right, 156px\);/)
  assert.match(sidebarDrag, /-webkit-app-region:\s*drag;/)

  // Centre column establishes positioned paint order above the outer frame.
  const centerCol = tokensCss.match(/\[data-slot="root"\] > div > \[class\*="_centerCol"\] \{[^}]*\}/)?.[0] ?? ''
  assert.match(centerCol, /position:\s*relative;/)

  harness.dispose()
})

test('composer styling can be disabled independently without affecting theme tokens', async () => {
  const document = createDocument()
  const harness = createHarness()
  const listeners = new Set<() => void>()
  let features: Record<string, boolean> = { composer: true }
  const settings = {
    getSnapshot: () => ({
      enabled: true,
      features,
      modelHoverOpen: true,
      quickProviders: [],
      modelOrder: 'id' as const,
      modelOrderRows: [],
      modelDescriptions: true,
      modelRateBadges: true,
      accent: '#4d6bfe',
      radius: 8,
      font: '',
    }),
    getTransaction: () => ({ status: 'clean' as const }),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    async write(patch: { features?: Readonly<Record<string, boolean>> }) {
      if (patch.features !== undefined) features = { ...features, ...patch.features }
      for (const listener of listeners) listener()
      return { status: 'applied' as const }
    },
  }

  apply(harness.ctx, {
    document,
    host: { settings },
    logger: harness.logger,
  })

  assert.ok(document.querySelector('style[data-dsc-composer-style]'))
  await settings.write({ features: { composer: false } })
  assert.equal(document.querySelector('style[data-dsc-composer-style]'), null)
  assert.ok(document.querySelector('style[data-dsc-theme-tokens]'))
  assert.doesNotMatch(document.querySelector('style[data-dsc-theme-tokens]')?.textContent ?? '', /\[data-composer-card\]/)

  harness.dispose()
})

test('dark mode preserves host-native luminance hierarchy (deep workbench < lighter sidebar < elevated composer)', () => {
  const document = createDocument()
  const harness = createHarness()

  apply(harness.ctx, { document, logger: harness.logger })

  const css = document.querySelector('style[data-dsc-theme-tokens]')?.textContent ?? ''
  const lightBlock = css.match(/body\[data-dsh-ruinex\]\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''
  const darkBlock = css.match(/body\[data-dsh-ruinex\]\[data-ds-dark-theme\]\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''
  assert.ok(lightBlock.length > 0)
  assert.ok(darkBlock.length > 0)

  const readToken = (block: string, name: string) => {
    const match = block.match(new RegExp(`${name}:\\s*([^;]+);`))
    const value = match?.[1]
    assert.ok(value !== undefined, `expected ${name} to be defined`)
    return value.trim()
  }
  const hexLuminance = (hex: string) => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
    const r = m?.[1]
    const g = m?.[2]
    const b = m?.[3]
    assert.ok(r !== undefined && g !== undefined && b !== undefined, `expected 6-digit hex color, got "${hex}"`)
    return (parseInt(r, 16) * 299 + parseInt(g, 16) * 587 + parseInt(b, 16) * 114) / 1000
  }

  // Light mode composer tokens stay exact aliases to the untouched light palette.
  assert.equal(readToken(lightBlock, '--dsc-composer-surface'), 'var(--dsc-surface)')
  assert.equal(readToken(lightBlock, '--dsc-composer-border'), 'var(--dsc-border)')
  assert.equal(readToken(lightBlock, '--dsc-composer-border-focus'), 'var(--dsc-border-strong)')
  assert.equal(readToken(lightBlock, '--dsc-composer-hover'), 'var(--dsc-hover)')

  // Dark mode three-tier surface luminance: workbench (deepest) < sidebar/canvas < composer (elevated).
  const workbench = readToken(darkBlock, '--dsc-workbench')
  const sidebar = readToken(darkBlock, '--dsc-sidebar')
  const canvas = readToken(darkBlock, '--dsc-canvas')
  const surface = readToken(darkBlock, '--dsc-surface')
  const composerSurface = readToken(darkBlock, '--dsc-composer-surface')
  const rpCanvas = readToken(darkBlock, '--dsc-rp-canvas')
  const rpCard = readToken(darkBlock, '--dsc-rp-card')

  assert.equal(canvas, sidebar)
  assert.equal(rpCanvas, sidebar)
  assert.equal(rpCard, workbench)
  assert.ok(hexLuminance(workbench) < hexLuminance('#1b1b1c'), 'workbench must stay darker than host native code blocks (#1b1b1c)')
  assert.ok(hexLuminance(workbench) < hexLuminance(sidebar), 'sidebar must be lighter than main workbench in dark mode')
  assert.ok(hexLuminance(workbench) < hexLuminance(surface), 'surface cards must gently lift above workbench')
  assert.ok(hexLuminance(surface) < hexLuminance(composerSurface), 'composer must lift higher than generic surface cards')
  assert.ok(hexLuminance(sidebar) < hexLuminance(composerSurface), 'composer must be the highest surface tier')

  // Sidebar interactive steps stay strictly ordered above the lifted sidebar ground.
  const btnSurface = readToken(darkBlock, '--dsc-btn-surface')
  const hover = readToken(darkBlock, '--dsc-hover')
  const selected = readToken(darkBlock, '--dsc-selected')
  assert.ok(hexLuminance(sidebar) < hexLuminance(btnSurface), 'sidebar button surface must lift above sidebar')
  assert.ok(hexLuminance(btnSurface) < hexLuminance(hover), 'hover must stay visible on both sidebar and account dock buttons')
  assert.ok(hexLuminance(hover) < hexLuminance(selected), 'selected state must step above hover')

  // Composer keeps dedicated high-DPI-legible borders and stronger focus feedback.
  assert.notEqual(readToken(darkBlock, '--dsc-composer-border'), readToken(darkBlock, '--dsc-composer-border-focus'))

  harness.dispose()
})
