# Spec: dsh-deepclaude v1 DeepSeek Workbench

Status: implemented (v1); see [release notes](../../docs/release-notes.md)
Scope: v1 实现 (v1 implementation)
Host: DSH Desktop `0.2.1-rc.5`; Windows = Supported, macOS = Best-effort/unverified, DSH Web = Out of scope
Source documents: [Map](map.md), [Ownership matrix](../../docs/ownership-matrix.md), [Requirements](../../docs/requirements.md), [Glossary](../../GLOSSARY.md), [ADRs](../../docs/adr/), [Host API audit](research/host-api-audit.md), [Plugin integration audit](research/plugin-integration-audit.md)
Implementation tickets: [../dsh-deepclaude-v1/issues/](../dsh-deepclaude-v1/issues/) — 30 completed vertical slices

> The **架构包 (architecture package)** is the planning effort that produced this spec. This spec governed the **v1 实现 (v1 implementation)**, which is now complete. It did not authorize business implementation inside the original architecture-package effort.

---

## Problem Statement

DSH Desktop users who want a DeepSeek-branded, Claude-Code-Desktop-quality workbench currently have to choose between two bad options: themes that take over host DOM and break when the host or plugins change, and themes that only skin a few surfaces and leave the sidebar, conversation, composer, and right workbench feeling fragmented.

The user needs a coherent workbench layer that keeps the host's session data, actions, and installed plugins working — especially `dsh-better-sidebar`, `dsh-context`, `dshmarket`, and the task/skill plugins — while adding DeepSeek visual identity and a small set of high-value controls. They also need a spec that tells an implementing agent exactly what to build, what to delegate to the host, what to integrate from a plugin, and what to leave out, without silently expanding scope.

## Solution

Build one DSH Desktop theme plugin, `dsh-deepclaude`, with a React-first hybrid architecture:

- **Theme-owned**: a small shared UI kit, left-sidebar search/edit/status-grouping components, model picker, Effort slider, permission card, context ring, and a compact theme settings section.
- **Host-owned + theme CSS/tokens**: conversation Markdown/code/tables, streaming and follow, composer card/inline and attachments, host question card, header/view tabs, and the host right-sidebar DockKit.
- **Plugin-owned / integrated**: `dsh-better-sidebar` bottom workbench, `dsh-context` context surfaces, and the host browser tab when present.
- **DeepSeek-only visual**: DeepSeek branding and `--dsc-*` tokens; light/dark still follows the host; no Claude/DeepSeek brand switch.
- **Compatibility tiers**: Supported (verified installed matrix), Best-effort (public slots/ports), Unsupported (custom renderers, other themes, DOM replacers). No tab/viewer/`urlTarget` registration; no duplicate Files/Browser/Terminal/Context/fee UI.

The user gets a coherent DeepSeek workbench without losing the host or their plugins; the implementing agent gets explicit ownership, fallbacks, and acceptance criteria.

---

## User Stories

### Activation and host preservation

1. As a DSH user, I want to enable the theme without a full app restart where the host supports live activation, so that I can switch to it quickly.
2. As a DSH user, I want the theme to preserve host session actions, context menus, and ordering, so that I do not lose familiar behavior.
3. As a DSH user, I want to disable the theme and return to the stock UI without residue, so that the theme is safe to try.
4. As a plugin-heavy user, I want my installed plugins to keep working when the theme is active, so that the theme does not break my workflow.
5. As a DSH user, I want the theme to follow the host's light/dark preference, so that it matches my system and host settings.
6. As a user on an unknown DSH build, I want the theme to degrade to token-only and slot UI with a diagnostic, so that I do not get a broken layout or a silent total failure.
7. As a DSH user, I want the theme to show a clear supported-build state, so that I know when a host upgrade needs a compatibility update.
8. As a DSH user, I want the theme to avoid moving or replacing host React nodes when a slot or port exists, so that host updates are less likely to break it.

### Left sidebar

9. As a DSH user, I want to see and switch sessions in the left sidebar with DeepSeek styling, so that the main navigation feels like one product.
10. As a DSH user, I want to search sessions and projects with a keyboard-driven search surface, so that I can find work quickly.
11. As a DSH user, I want search to show recent items, type filters, and empty states, so that the search surface is useful before I type.
12. As a DSH user, I want to group sessions by status (input / working / ended) and pin important sessions, so that active work is easy to find.
13. As a DSH user, I want empty groups and pinned groups to behave predictably, so that grouping does not hide sessions unexpectedly.
14. As a DSH user, I want workspace/project grouping and active/archived views, so that I can navigate large workspaces.
15. As a DSH user, I want to edit which sidebar panels appear, so that I can keep the sidebar focused.
16. As a DSH user, I want sidebar navigation icons and labels to be consistent, so that I can scan entries quickly.
17. As a DSH user, I want settings, plugins, tasks, skills, and market entries to render generically in host order, so that installing a new plugin adds its entry without a theme release.
18. As a DSH user, I want the account row and footer actions to keep host behavior, so that account and plugin actions still work.
19. As a DSH user, I want no duplicate balance, cost, or peak UI in the sidebar, so that the theme does not compete with a fee plugin.
20. As a keyboard user, I want sidebar search, menus, and dialogs to support Tab/Arrow/Enter/Esc, so that I can work without a pointer.
21. As a screen-reader user, I want the sidebar's theme-owned controls to have names and states, so that I can understand what is selected.

### Conversation

22. As a DSH user, I want Markdown, prose, code blocks, inline code, tables, links, and blockquotes styled consistently, so that long answers are comfortable to read.
23. As a DSH user, I want streaming text and auto-follow to remain host-owned, so that the theme does not introduce a second scroll owner.
24. As a DSH user, I want new text to appear without jitter, so that reading a streaming answer is stable.
25. As a DSH user, I want the conversation header title, actions, and utilities to stay usable, so that I can rename, fork, archive, or open panels.
26. As a DSH user, I want the conversation/trajectory view tabs to keep host behavior, so that I can switch views without relearning navigation.
27. As a DSH user, I want process and reasoning groups to fold and unfold with clear chrome, so that I can review the model's work without clutter.
28. As a DSH user, I want tool-call summaries and detail chrome styled consistently, so that tool activity is scannable.
29. As a DSH user, I want plan and task notices styled without being reimplemented, so that scheduled/planned work stays understandable.
30. As a DSH user, I want a floating scroll indicator where it helps, so that I can find my position in long sessions.
31. As a DSH user, I want the conversation width and density to match the DeepSeek design system, so that the workbench feels coherent.
32. As a DSH user, I want empty, loading, and error states to use the theme's visual language, so that the interface feels complete.
33. As a reduced-motion user, I want streaming/fold/scroll animations to respect my preference, so that the interface does not make me uncomfortable.
34. As a screen-reader user, I want theme-added header/process/tool chrome to avoid duplicate or misleading announcements, so that host semantics remain authoritative.

### Composer

35. As a DSH user, I want the composer card and inline variant to share DeepSeek spacing, radius, and focus treatment, so that writing feels consistent across hero and conversation pages.
36. As a DSH user, I want a model picker with provider grouping, search, current selection, and model icons, so that I can switch models quickly.
37. As a DSH user, I want model search to support keyboard navigation and a clear empty state, so that large model catalogs remain usable.
38. As a DSH user, I want unknown models to get a fallback label/icon, so that the picker never renders a blank row.
39. As a DSH user, I want an Effort slider with keyboard support and a visible current level, so that I can control reasoning effort.
40. As a DSH user, I want the Effort control to fall back to the host control when the host exposes no effort service, so that the composer never loses the capability.
41. As a DSH user, I want a permission card/menu with risk labels and confirmation, so that I understand what I am granting.
42. As a DSH user, I want the context ring to match the host's context reading, so that I can judge when compaction is near.
43. As a DSH user, I want no theme-owned context breakdown panel in v1, so that I do not get a duplicate or inconsistent context UI.
44. As a DSH user, I want attachments to keep host upload, paste, and thumbnail behavior, so that the theme does not break file input.
45. As a DSH user, I want the host question card styled but not replaced, so that answering questions still uses the host's state and plan-review actions.
46. As a DSH user, I want send/stop, placeholder, and focus behavior to remain host-owned, so that keyboard shortcuts and IME behavior keep working.
47. As a DSH user, I want Hero workspace/mode chips and worktree controls to keep plugin behavior, so that workspace/branch management still works.
48. As a DSH user, I want no theme-owned cost, balance, or peak UI in the composer, so that fee plugins remain the single authority.
49. As a keyboard user, I want the model picker, Effort, and permission controls to be fully operable without a pointer, so that I can compose quickly.
50. As a screen-reader user, I want the model picker, Effort, permission card, and context ring to expose names, values, and state, so that they are usable non-visually.

### Right workbench

51. As a DSH user, I want the host right-sidebar DockKit to keep its Files/Git/Tasks/Terminal/Context tabs, so that the theme does not duplicate the workbench.
52. As a DSH user, I want the right sidebar to share the DeepSeek surface, border, and density tokens, so that panels feel integrated.
53. As a `dsh-better-sidebar` user, I want the bottom workbench to keep drag/dual/float/zoom behavior, so that my terminal layout is preserved.
54. As a DSH user without `dsh-better-sidebar`, I want the theme to use the native right sidebar and render no bottom shell, so that the layout does not break.
55. As a DSH user without a host browser kind, I want the Browser entry hidden and external links sent to the system browser, so that there is no dead button.
56. As a DSH user, I want the Context tab to come from `dsh-context` when present, so that the theme does not build a second context page.
57. As a DSH user, I want the right workbench's scroll surfaces to use the theme's scroll pill/scrollbar treatment, so that long file/terminal content is easy to navigate.
58. As a DSH user, I want the theme to clean up observers and injected nodes when the workbench closes, so that switching plugins/sessions does not leak.
59. As a plugin-heavy user, I want no duplicate Files, Browser, Terminal, Context, or fee surfaces, so that I can trust which component owns the data.

### Settings and appearance

60. As a DSH user, I want a compact DeepSeek theme settings section, so that I can control the theme without a second settings center.
61. As a DSH user, I want feature toggles for the v1 surfaces, so that I can disable a feature that conflicts with my workflow.
62. As a DSH user, I want density, accent, and radius controls, so that I can tune the workbench to my screen.
63. As a DSH user, I want an optional font choice, so that I can keep the default or use my own UI font.
64. As a DSH user, I want third-party integrations to be auto-detected, so that I do not have to toggle every plugin manually.
65. As a DSH user, I want my settings to persist and apply live where the host supports it, so that I do not need a restart.
66. As a Chinese/English user, I want theme-owned copy in my interface language, so that the settings and fallbacks are understandable.

### Compatibility and maintenance

67. As a plugin-heavy user, I want the theme to declare Supported/Best-effort/Unsupported tiers, so that I know what is tested.
68. As a DSH user, I want the theme to preserve `data-dsh-deepclaude` and `data-dsc-theme` markers and host dark-theme semantics, so that ecosystem plugins classify the page correctly.
69. As a DSH user, I want the theme to avoid `sidebarRightTabs`, tab, viewer, and `urlTarget` registrations, so that it cannot create duplicate workbench surfaces.
70. As a macOS user, I want the theme to state that macOS rc.5 is Best-effort/unverified, so that I know the support boundary.
71. As a maintainer, I want a host build probe and supported-build table, so that a host upgrade has an explicit compatibility path.
72. As an implementing agent, I want every fallback and forbidden registration to be testable, so that I cannot silently expand scope.

---

## Implementation Decisions

### Architecture

- Use React 18 + TypeScript + esbuild, one package, client-side plugin entry, plus the minimal Cordis/DSH host loader entry. The host provides React and Cordis services; the theme does not bundle them. No Node-side routes/services until a feature proves they are necessary.
- Use the host's slots for new UI, host services/ports for data, and a small compat layer only where the host exposes no service. Do not build a custom scheduler or manifest engine in v1.
- Feature modules own their components, ports, and styles. A typed feature environment provides config, host ports, logger, and a cleanup scope; teardown runs in reverse acquisition order and isolates failures.
- Keep the top-level service injection minimal (`slots`, `theme`, `locale`); use feature-level injection or `ctx.get` for optional services.
- Use a small shared UI kit for components used by two or more features: button, icon button, popover, dialog, segmented control, slider, switch, tooltip, scroll area. Use host primitives where stable; do not copy official components or build a Storybook-scale kit.

### Module and port shapes

- **Theme activation** owns config loading, feature installation, root markers, stylesheet mounting, and teardown. It exposes no global API.
- **Feature module** shape: an identity, an install function receiving the typed feature environment, and a cleanup registration. A feature may declare the host services it reads and the fallback it uses.
- **Feature environment** provides the adopted config, a logger, a cleanup scope, and the port set. It does not expose the raw host context to components.
- **Cleanup scope** owns every observer, timer, listener, injected node, and React root; release is reverse-order and failure-isolated.
- **HostBuildPort**: platform (`windows` / `macos` / `web`), build state (`identified` / `pending` / `unknown`), supported-build identity, and a diagnostic. Unknown builds select token-only behavior.
- **SidebarPorts**: sessions/workspace snapshots and subscriptions, panel registry, view state, and open-session actions. Theme-owned search/edit components read these; they do not own session state.
- **SearchPort**: recent items, query results, content-hit availability, and open actions. It returns a typed unavailable state when the host has no search service.
- **ModelDirectoryPort**: provider/model snapshot, selected model, model metadata, and selection write. It returns unavailable when the host does not publish model directories.
- **EffortPort**: available effort levels, current value, and write. It returns unavailable when the host exposes no effort control.
- **PermissionPort**: permission levels, current value, risk labels, confirmation, and write. It returns unavailable when the host picker must be used.
- **ContextProjectionPort**: context-pressure and breakdown reads. The v1 context ring uses the pressure read; the breakdown panel is not built.
- **WorkbenchPort**: host DockKit tab existence/open/focus, the optional `dsh-better-sidebar` presence/capability snapshot, and the host browser-kind check. It exposes no tab/viewer/`urlTarget` registration.
- **SettingsPort**: config-form snapshot, subscription, scalar/path writes, and revision fencing. Theme settings are a compact section over this port.
- **LocalePort**: language detection and theme-owned copy lookup. Host copy remains host-owned.
- **Shared UI kit**: button, icon button, popover, dialog, segmented control, slider, switch, tooltip, and scroll area. Each component exposes accessible names/states and uses `--dsc-*` tokens.
- **Theme config schema**: enabled; feature flags for sidebar/search/status groups/conversation chrome/model picker/Effort/permissions/context ring/right-workbench theme; appearance fields for density/accent/radius/optional font. No cost/balance/peak fields.

### Ownership and host integration

- **Host-owned** surfaces get CSS and design tokens only; do not move or replace host React nodes.
- **Theme-owned** surfaces are custom React components mounted in host slots.
- **Host-slot extension** surfaces append small components (for example header utilities) without taking single-occupancy slots.
- **Plugin-owned** surfaces use public hooks and scoped tokens; do not duplicate them.
- Do not replace `sidebar`, `sidebar.workspaces`, `sidebar.settings`, `main.conversation`, `conversation.header`, `conversation.session.header`, or `conversation.composer.bar`.
- Do not register `sidebarRightTabs`, tabs, file viewers, or `urlTarget`.
- Preserve `[data-slot]` anchors, `display: contents` on any wrapper around the conversation slot, and the host's composer/scroll anchors.

### Root markers, tokens, and appearance

- Publish `data-dsh-deepclaude` and `data-dsc-theme` on `document.body`, and preserve `data-ds-dark-theme` / `color-scheme`.
- Token prefix: `--dsc-*`. One CSS token source and one TypeScript token map; no JSON-generated token pipeline in v1.
- DeepSeek-only: DeepSeek accent and brand, Claude-Code-Desktop-like density and layout, no brand skin switch. Light/dark follows the host.
- Use semantic surface/ink/border tokens and a small public token set; feature-private tokens stay private.
- Third-party seams: scoped `--lc-*` under `dsh-context`'s `.lc-root`; no cost-meter seam.

### Left sidebar

- Theme-owned: search entry/palette, edit-sidebar dialog, status grouping/pinned/empty-group behavior, sidebar icons/labels for theme-owned rows.
- Host-owned + CSS: session rows, workspace/project list, account row/footer, plugin entries, settings/plugins/market/task/skill entries.
- Append to list slots; do not replace the sidebar or its workspace/settings slots.
- Status grouping reads the host session store and is reversible; it does not write session state.
- Generic panel-list rendering preserves host order and any plugin entries; no hardcoded panel names.
- No theme-owned balance/cost/peak UI; no `dsh-cost-meter` dependency.

### Conversation

- Host renders message structure, Markdown, code, tables, streaming, follow/auto-scroll, and tool-call data. The theme applies tokens/CSS only.
- Theme-owned injections are limited to header utilities/title actions, process-summary/fold chrome, tool-call outer chrome, and plan/task notices.
- Preserve host view tabs and host scroll ownership; do not create a second scroll owner.
- Add a scroll pill only where it does not fight the host's follow behavior; clean up its observer.
- Respect reduced motion for theme-added animation.

### Composer

- Host-owned: composer card/inline structure, input, send/stop, placeholder, IME/focus, attachment upload/thumbnails, host question card, command/slash menu.
- Theme-owned: model picker (provider grouping, search, submenu, icons), Effort slider, permission card/menu, context ring.
- Model picker reads the host model directory service; on absence, the host picker remains.
- Effort reads host reasoning-effort capability; on absence, the host control remains.
- Permission card reads host permission services/projection; preserve risk labels and confirmation; on absence, the host picker remains.
- Context ring reads the host context-pressure projection; hide when no projection exists.
- No theme-owned context breakdown panel, cost, balance, or peak UI.
- The host question card is styled via its DOM/attributes and the plan-review action slot; do not render a second card.
- Use composer sub-slots and owner callbacks for attachments; do not own attachment state.

### Right workbench

- The right sidebar is the host DockKit; theme it once. Do not write plugin-specific right-column selectors.
- `dsh-better-sidebar` owns the bottom workbench. If present, theme its stable `data-dsh-*` hooks and tokens; do not rewrite center-column margins or wrap `main.conversation` in a real box.
- If better-sidebar is absent, do not render a bottom shell; use the native right sidebar.
- Browser is shown only when the host exposes the browser kind; otherwise hide it and use the system browser.
- Do not own drag/dual/float/zoom geometry; preserve plugin/host behavior.
- Theme the scroll pill/scrollbar across the right sidebar, bottom workbench, and conversation with a shared implementation.

### Settings and configuration

- One compact theme settings section registered through the host config form.
- v1 settings: feature toggles, density, accent, radius; font optional.
- Third-party integrations are auto-detected; no manual integration toggles.
- No full appearance panel; no custom settings center.
- zh/en copy for theme-owned strings; host copy remains host-owned.

### Compatibility, host builds, and fallbacks

- Windows DSH `0.2.1-rc.5` = Supported; macOS rc.5 = Best-effort/unverified; DSH Web = Out of scope.
- Maintain a supported-build table based on the host frame class and platform, plus a runtime probe. Unknown builds degrade to token-only + slot UI with a diagnostic.
- Compatibility tiers: Supported (verified installed matrix), Best-effort (public slots/ports), Unsupported (custom renderers, other themes, DOM replacers).
- `dsh-cost-meter` is uninstalled and not supported; no cost/balance/peak fallback.
- Optional peers: `dsh-better-sidebar` and `dsh-context`, detected with `ctx.get` and capability checks; never put them in top-level `inject`.
- Four-way fallback: all supported plugins present / no better-sidebar / no host `sidebarRight` or `sidebarRightTabs` / no browser kind.

### Error handling, lifecycle, and performance

- Failures in one feature must not prevent other features from mounting; report and tear down the failing feature.
- Every observer, timer, listener, and injected node is owned by a cleanup scope and released on unmount/session change.
- One MutationObserver per scope; no per-component document-wide observers.
- Hard budget: client bundle < 1.5 MB.
- Target: no > 50 ms long task on model-menu/Effort open in the reference environment; record measurements and document exceptions.
- No Playwright dependency; real-host verification uses the agent browser.

---

## Testing Decisions

### Testing seams

Use two seams, in this order:

1. **Primary seam — plugin activation**: invoke the theme plugin through its public activation entry with a host-faithful test harness that provides slots, fake services/ports, a document, and a cleanup scope. Assert user-visible DOM, behavior, fallbacks, and teardown. This is the highest seam that can exercise all feature modules without depending on host internals.
2. **Compatibility seam — real DSH Desktop**: run the plugin in the actual host via the agent browser, using the supported plugin matrix and the supported Windows rc.5 host. Assert that host slots, DockKit panes, composer, and plugin coexistence work; capture a visual checklist.

The primary seam is preferred for most tests. The real-host seam is reserved for host contracts, plugin coexistence, and unknown-build/fallback behavior. If the two seams need to change, update this spec before implementation.

### What makes a good test

- Test external behavior: what the user sees, what host service is called, what fallback appears, what is cleaned up.
- Do not test private class names, CSS-module hashes, internal component state, or implementation details.
- Contract tests may assert public host markers, slot names, and service shapes; they must fail loudly when the host contract changes.
- Visual tests are checklists/screenshots, not pixel-perfect regressions.

### Modules to test

- Theme activation, feature registry, cleanup scope, and failure isolation.
- Root markers/tokens and the token-to-CSS contract.
- Left sidebar: search, edit sidebar, status grouping, generic panel list, host row preservation.
- Conversation: header utilities, process/tool chrome, plan/task notices, scroll pill, reduced motion.
- Composer: model picker and fallback, Effort and fallback, permission and fallback, context ring and missing projection, attachment host behavior, host question card styling.
- Right workbench: DockKit theming, better-sidebar present/absent, browser present/absent, no duplicate tabs, scroll pill, teardown.
- Settings: feature toggles, density/accent/radius, persistence, zh/en copy.
- Host build probe and unknown-build degradation.
- Forbidden registrations: no `sidebarRightTabs`, tabs, viewers, or `urlTarget`.
- Compatibility matrix: supported plugins and fallback paths.

### Prior art

- `dsh-claude-desktop-theme`: `node:test` unit tests, browser fixtures, architecture-boundary checks, host-prefix probe, package checks.
- `dsh-claude-style`: contract tables/probes, behaviour specs, smoke/faults layers; borrow the probe discipline, not the selectors or engine.
- Agent browser: real-host visual/compatibility checks, used instead of Playwright.

### Acceptance gates

Hard gates:

- TypeScript typecheck passes.
- Architecture-boundary check passes.
- No forbidden tab/viewer/`urlTarget` registrations.
- Client bundle < 1.5 MB.
- Agent-browser compatibility smoke passes on the supported matrix.

Targets:

- Model menu/Effort open has no > 50 ms long task; measurements recorded.
- Agent-browser visual checklist passes.
- Keyboard/ARIA checks for theme-owned controls pass.
- No duplicate Files/Browser/Terminal/Context/fee UI.

---

## Out of Scope

- Home layout, statistics/heatmap, pets, greetings.
- Brand skin switching (Claude/DeepSeek), Claude/Anthropic fonts, Clawd art, Sodium engine.
- Context breakdown panel, Context page, cost, balance, peak/off-peak UI.
- A custom interactive question card; v1 styles the host card and uses plan-review actions.
- A full custom settings center.
- A custom Markdown/message renderer.
- Custom file-tree, terminal, or browser engines.
- Deep DOM theming of third-party plugins.
- DSH Web profile.
- Business implementation beyond the interface skeleton in the architecture-package effort.
- Playwright fixtures; real-host verification uses the agent browser.

## Further Notes

- `dsh-cost-meter` was uninstalled by the user; the research report's fee findings are historical evidence, not a v1 dependency.
- macOS rc.5 is unverified because only a Windows host is available. Do not claim macOS support without an `app.asar` prefix/shell check.
- The host API audit found the interactive question card has no public component API; v1 styles the host card and uses the plan-review action slot.
- The host API audit found rc.5 Windows reuses the rc.3 prefix table 24/24; update the build identity/diagnostics for rc.5.
- The UI component inventory is a reference-coverage menu, not a v1 scope decision; [ownership-matrix.md](../../docs/ownership-matrix.md) is authoritative for v1.
- The Wayfinder map/tickets remain the decision history; this spec is the implementation-facing synthesis.
