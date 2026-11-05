# Implementation Log

> **Archived (2026-11-04).** Completed v1 ticket log. Test counts and bundle sizes below are historical; current evidence is in [release notes](../../release-notes.md).

Tracker: [issues/](issues/). Spec: [../architecture-package/spec.md](../architecture-package/spec.md).

| Ticket | Status | Date | Evidence |
|---|---|---|---|
| 01 Theme activation and root markers | done | 2026-11-02 | 6 activation/dist tests; `npm run check` passes; client bundle 4,015 bytes; cleanup scope + marker lease; code-review fixes applied |
| 02 Design tokens and base shell styling | done | 2026-11-02 | `--dsc-*` token sheet + shell styling; 7 tests; literal-color gate; client bundle 5,734 bytes |
| 03 Host-build probe and unknown-build fallback | done | 2026-11-02 | Windows/macOS/unknown/pending detection; diagnostic; 11 tests; client bundle 9,412 bytes |
| 04 Compact settings shell and minimal UI kit | done | 2026-11-02 | Settings port/surface, row/switch/segmented, enable/density; 13 tests; client bundle 16,327 bytes |
| 05 Sidebar feature shell and search surface | done | 2026-11-02 | Search entry/surface, focus/Esc/shortcut, recent/empty; 17 tests; client bundle 22,809 bytes |
| 06 Sidebar search query, filters, results, and open actions | done | 2026-11-02 | Query/tabs/sections/active row/Enter open; 20 tests; client bundle 27,229 bytes |
| 07 Sidebar search host fallback and degraded states | done | 2026-11-02 | Title-only scope, missing-host fallback, empty/no-result, cleanup; 20 tests |
| 02–07 review fixes | done | 2026-11-02 | Real host adapter for settings/search; density token; enabled gating; search reset/tabs/ARIA; 22 tests; bundle 32,341 bytes |
| 08 Sidebar status groups and pinned rows | done | 2026-11-02 | Host-row grouping, pinned/current/collapse, sync; 23 tests; bundle 39,573 bytes |
| 09 Sidebar empty groups, workspace grouping, active/archived | done | 2026-11-02 | Workspace mode, empty sections, workspaceId mapping; 24 tests; bundle 40,494 bytes |
| 10 Sidebar edit-panels dialog and generic panel list | done | 2026-11-02 | Host panel registry, hidden persistence, glyph/list dialog; 26 tests; bundle 51,964 bytes |
| 11 Conversation header utilities and title actions | done | 2026-11-02 | Header utility + build status popover, native actions preserved; 28 tests; bundle 58,829 bytes |
| 12 Conversation process fold and summary chrome | done | 2026-11-02 | Step-count summary, host folding preserved; 30 tests; bundle 62,047 bytes |
| 13 Conversation tool-call chrome and plan/task notices | done | 2026-11-02 | Tool/notice annotations, host content preserved; 32 tests |
| 14 Conversation scroll pill | done | 2026-11-02 | Passive scroll progress pill, reduced motion; 32 tests; bundle 68,029 bytes |
| 15 Composer model picker core and host fallback | done | 2026-11-02 | Provider groups, selection write, native seat restore; 34 tests; bundle 75,198 bytes |
| 16 Composer model search, submenu, and unknown-model icons | done | 2026-11-02 | Search, provider collapse, icon fallback, Enter; 36 tests; bundle 77,897 bytes |
| 17 Composer Effort control and host fallback | done | 2026-11-02 | Range slider, reasoning selection, native seat restore; 38 tests; bundle 83,415 bytes |
| 18 Composer permission card, confirmation, and host fallback | done | 2026-11-02 | Risk rows, selection write, host confirmation preserved; 40 tests; bundle 90,493 bytes |
| 19 Composer context ring and missing-projection fallback | done | 2026-11-02 | Host pressure ring, native seat restore, no breakdown; 42 tests; bundle 95,331 bytes |
| 20 Composer attachment rail and host question-card styling | done | 2026-11-02 | Host-surface annotations, no attachment/question state; 44 tests; bundle 97,807 bytes |
| 21 Right sidebar DockKit shell and tab styling | done | 2026-11-02 | CSS-only DockKit token theme, no tab/geometry ownership; 45 tests; bundle 99,204 bytes |
| 22 Right sidebar pane boundaries and missing-service fallback | done | 2026-11-02 | Availability marker, no entries/registrations; 47 tests; bundle 100,523 bytes |
| 23 Optional bottom workbench with better-sidebar and absent fallback | done | 2026-11-02 | Availability detection, CSS-only bottom panel, no shell/geometry; 49 tests; bundle 102,365 bytes |
| 24 Browser entry conditional and system-browser fallback | done | 2026-11-02 | Host browser kind entry, no webview/tab registration; 51 tests; bundle 104,295 bytes |
| 25 Settings feature toggles | done | 2026-11-02 | 16 feature flags, live reinstall, config-form adapter; 52 tests; bundle 106,925 bytes |
| 26 Settings density, accent, radius, and optional font | done | 2026-11-02 | Appearance controls apply through --dsc-*; 53 tests; bundle 109,414 bytes |
| 27 Settings zh/en, persistence, live apply, integration auto-detect | done | 2026-11-02 | Live `<html lang>` copy switch, read-only integration chips, reload persistence; 56 tests; bundle 114,262 bytes |
| 28 Compatibility matrix, unknown-build fallback, duplicate-UI checks | done | 2026-11-02 | Host-faithful matrix smoke, fallback matrix, web gate, duplicate-UI guard; 62 tests; bundle 114,395 bytes |
| 29 Performance, bundle, forbidden-registration, and visual gates | done with exceptions | 2026-11-02 | 114,436-byte bundle; 4.5 ms model open / 6.4 ms Effort; observer+forbidden+ARIA tests; Chromium fixture screenshot; fixed sidebar-observer loop; real-host visual run deferred |
| 30 Docs, notices, and release sign-off | done (RC) | 2026-11-02 | README/release notes/requirements/ownership/spec/notices aligned; dependency audit clean; 67 tests; bundle 114,436 bytes; live-host visual run deferred |
