/**
 * The conversation port, as data plus two pure functions.
 *
 * `scripts/port-conversation.mjs` writes these files from the reference clone
 * and `scripts/check-conversation-port.mjs` proves the repo still matches, so
 * both read the same rename list and the same deliberate cuts.
 */

/** Reference path -> this repo's path, relative to `src/client`. */
export const FILES = [
  ['features/conversation/conversation.css', 'features/conversation/conversation.css'],
  ['compat/conversation-stream.ts', 'compat/conversation-stream.ts'],
  ['compat/changed-files.ts', 'compat/changed-files.ts'],
  ['compat/running-status.ts', 'compat/running-status.ts'],
  ['compat/conversation-fade.ts', 'compat/conversation-fade.ts'],
  ['compat/frame.ts', 'compat/frame.ts'],
  ['compat/conversation-process.ts', 'compat/conversation-process.ts'],
  ['features/conversation/process-expanded.css', 'features/conversation/process-expanded.css'],
  ['compat/tool-file-summary.ts', 'compat/tool-file-summary.ts'],
  ['compat/tool-call-groups.ts', 'compat/tool-call-groups.ts'],
  ['compat/tool-call-labels.ts', 'compat/tool-call-labels.ts'],
  ['compat/tool-call-details.ts', 'compat/tool-call-details.ts'],
  ['features/tool-calls/tool-calls.css', 'features/tool-calls/tool-calls.css'],
]

/**
 * Reference test -> this repo's test, relative to the two repositories' roots.
 *
 * The reference proves its adapters against hand-written element doubles rather
 * than a browser, so its tests port with nothing but the namespace rename and
 * run here unchanged — which is the point: the ported module and the ported
 * proof of it stay in step with the reference for the same reason the sources do.
 */
export const TEST_FILES = [
  ['tool-file-summary.test.ts', 'tool-file-summary.test.ts'],
  ['tool-call-groups.test.ts', 'tool-call-groups.test.ts'],
  ['tool-call-labels.test.ts', 'tool-call-labels.test.ts'],
  ['tool-call-details.test.ts', 'tool-call-details.test.ts'],
]

/**
 * Sections of the reference stylesheet this repo deliberately does not take.
 *
 * The header chrome (reference `conversation.css:219-561`, plus the root rule
 * that only hosts its two `@container` queries) is left out: this repo keeps
 * its own `conversation-header` feature, and those rules restyle host nodes
 * whose adapters (`features/conversation/header-actions/`) are out of scope
 * here. Everything the transcript and the reply surfaces need stays verbatim.
 */
export const CUTS = [
  {
    file: 'features/conversation/conversation.css',
    start: '/*\n * Conversation page: header chrome, transcript column and message surfaces.',
    end: '/* ChangedFiles is the host',
    replacement: null,
  },
  {
    file: 'features/conversation/conversation.css',
    start: 'body[data-dsh-deepclaude] .ST7X_W_header {',
    end: '/* Leave room between the final message/signature and the Composer stack. */',
    replacement: '/* Header chrome: not ported — see the note at the top of this file. */\n\n',
  },
  {
    file: 'features/conversation/conversation.css',
    start: '/* compat/reply-signature.ts seats this static mark',
    end: 'body[data-dsh-deepclaude] [data-turn-tail] [data-clock="end"] button:has(> svg:only-child) {',
    replacement:
      "/* Reply signature: not shipped here. The reference seats its author's mark at the\n"
      + '   latest settled reply (and paints a star variant); this repo leaves the turn tail\n'
      + "   bare, so the mark's rules and the starburst art stay out of the port. */\n\n",
  },
]

/**
 * Deliberate divergences from the reference, applied after the renames.
 *
 * Same shape and the same rule as the right-panel port: `from` is matched
 * verbatim in the renamed reference text, so a reference update that moves the
 * code fails the check loudly instead of letting a deviation rot into a no-op.
 * Every entry carries the reason this repo differs.
 */
export const DEVIATIONS = [
  {
    file: 'compat/frame.ts',
    why: 'This repo routes five one-shot passes through the scheduler and documents '
      + 'the continuous loops that keep their own frame loops; the note belongs on the '
      + 'shared interface.',
    from: ['/** One coalescing scheduler; `schedule` runs `task` once before the next paint. */'],
    to: [
      '/**',
      ' * One coalescing scheduler; `schedule` runs `task` once before the next paint.',
      ' *',
      ' * One-shot layout passes use this (`conversation-fade`, `right-panes`,',
      ' * `composer-layout`, `usage-seat`, `mascot-seat`). Continuous animations',
      ' * (`conversation-stream`, the Effort pixel field, `Reveal`) own their frame',
      ' * loops and are not routed through a one-shot scheduler. The post-commit',
      ' * callbacks in `pane-chrome` are single deferred actions, not coalescing',
      ' * schedulers, so they keep their own `requestAnimationFrame`.',
      ' */',
    ],
  },
  {
    file: 'compat/frame.ts',
    why: 'Documents the fallback delay the layout callers pass.',
    from: [' * @returns the scheduler; its task never runs after `cancel`.'],
    to: [
      ' * @param fallbackDelayMs - timeout used when the window has no animation frames.',
      ' * @returns the scheduler; its task never runs after `cancel`.',
    ],
  },
  {
    file: 'compat/frame.ts',
    why: 'The one-shot layout passes keep their previous zero-delay timeout fallback.',
    from: ['export function frameScheduler(task: () => void, win: Window | null = globalThis.window ?? null): FrameScheduler {'],
    to: [
      'export function frameScheduler(',
      '  task: () => void,',
      '  win: Window | null = globalThis.window ?? null,',
      '  fallbackDelayMs = 16,',
      '): FrameScheduler {',
    ],
  },
  {
    file: 'compat/frame.ts',
    why: 'Callers that coalesce layout passes pass 0; animation callers keep 16 ms.',
    from: ['      timer = setTimeout(run, 16);'],
    to: ['      timer = setTimeout(run, fallbackDelayMs);'],
  },
  {
    file: 'compat/tool-file-summary.ts',
    why: 'A settled run can touch dozens of files. The reference names the first two '
      + '(full paths, one action verb each) and appends "(N file operations)", which ran '
      + 'past the end of the collapsed row; count the edits instead and shorten a lone '
      + 'path to its basename. The names stay one click away on the member rows.',
    from: [
      "  const separator = language === 'zh' ? '、' : ', ';",
      '  for (const file of files.slice(0, 2)) {',
      '    if (parts.length) parts.push({ text: separator, tone: \'plain\' });',
      '    parts.push({ text: `${fileActionLabel(file.action, language)} `, tone: \'plain\' },',
      "      { text: file.name, tone: 'file' });",
      '  }',
      "  if (files.length > 2) parts.push({ text: language === 'zh' ? `（共 ${files.length} 次文件操作）`",
      "    : ` (${files.length} file operations)`, tone: 'plain' });",
      "  if (others.length) parts.push({ text: `${separator}${others.join(separator)}`, tone: 'plain' });",
    ],
    to: [
      "  const separator = language === 'zh' ? ' · ' : ', ';",
      '  if (files.length === 1) {',
      '    const file = files[0]!;',
      "    const name = file.name.split(/[\\\\/]/u).filter(Boolean).pop() ?? file.name;",
      '    parts.push({ text: `${fileActionLabel(file.action, language)} `, tone: \'plain\' },',
      "      { text: name, tone: 'file' });",
      '  } else if (files.length > 1) {',
      "    parts.push({ text: language === 'zh' ? `${files.length} 次文件改动`",
      "      : `${files.length} file changes`, tone: 'plain' });",
      '  }',
      "  if (others.length) parts.push({ text: `${files.length ? separator : ''}${others.join(separator)}`, tone: 'plain' });",
    ],
  },
  {
    file: 'compat/tool-call-labels.ts',
    why: 'the shared language detector lives in core/locale.ts',
    from: [
      "import type { Disposer } from '../core/cleanup.ts';",
    ],
    to: [
      "import type { Disposer } from '../core/cleanup.ts';",
      "import { themeLanguageOf } from '../core/locale.ts';",
    ],
  },
  {
    file: 'compat/tool-call-labels.ts',
    why: 'the shared language detector lives in core/locale.ts',
    from: [
      "      const chinese = document.documentElement.lang.toLowerCase().startsWith('zh');",
    ],
    to: [
      "      const chinese = themeLanguageOf(document) === 'zh';",
    ],
  },
  {
    file: 'compat/tool-call-groups.ts',
    why: 'the shared language detector lives in core/locale.ts',
    from: [
      "import type { Disposer } from '../core/cleanup.ts';",
      "import { ANCHOR, hostSelectors } from './host-dom.ts';",
    ],
    to: [
      "import type { Disposer } from '../core/cleanup.ts';",
      "import { themeLanguageOf } from '../core/locale.ts';",
      "import { ANCHOR, hostSelectors } from './host-dom.ts';",
    ],
  },
  {
    file: 'compat/tool-call-groups.ts',
    why: 'the shared language detector lives in core/locale.ts',
    from: [
      "  let language: 'zh' | 'en' = document.documentElement.lang.toLowerCase().startsWith('zh') ? 'zh' : 'en';",
    ],
    to: [
      "  let language: 'zh' | 'en' = themeLanguageOf(document);",
    ],
  },
  {
    file: 'compat/tool-call-groups.ts',
    why: 'the shared language detector lives in core/locale.ts',
    from: [
      "        const next = document.documentElement.lang.toLowerCase().startsWith('zh') ? 'zh' : 'en';",
    ],
    to: [
      '        const next = themeLanguageOf(document);',
    ],
  },
  {
    file: 'compat/tool-call-groups.ts',
    why: 'The collapsed summary is a meta line, not prose: a middle dot between the '
      + 'categories separates them the way the host separates its own row title from '
      + 'its preview, where an ideographic comma made one long run-on.',
    from: ["  return (counts.reasoning ? ['思考', ...parts] : parts).join('、');"],
    to: ["  return (counts.reasoning ? ['思考', ...parts] : parts).join(' · ');"],
  },
  {
    file: 'tool-file-summary.test.ts',
    why: 'Proves the deviation above: counted edits, shortened lone path, same totals.',
    from: [
      "test('mixed summaries retain filenames, bound the file list and aggregate complete statistics', () => {",
      "  const files = [toolFileSummary(row('write'))!, toolFileSummary(row('edit', 'ok', '+1', '-1'))!];",
      "  const parts = fileSummaryParts(files, ['Ran 1 command']);",
      "  assert.equal(parts.map(part => part.text).join(''), 'Wrote test.txt, Edited test.txt, Ran 1 command+3−1');",
      "  assert.deepEqual(parts.slice(-2), [{ text: '+3', tone: 'added' }, { text: '−1', tone: 'removed' }]);",
      '  const many = fileSummaryParts([...files, ...files], []);',
      "  assert.equal(many.filter(part => part.tone === 'file').length, 2);",
      "  assert.ok(many.some(part => part.text === ' (4 file operations)'));",
      "  assert.equal(fileSummaryParts([files[0]!, { action: 'edit', name: 'unknown.ts' }], []).some(part => part.tone === 'added'), false);",
      '});',
      '',
      "test('Chinese file summaries preserve paths and diff counts while translating actions and totals', () => {",
      "  const files = [{ action: 'write', name: 'Thought.ts', added: 2, removed: 0 },",
      "    { action: 'edit', name: '路径/文件.md', added: 1, removed: 3 }] as const;",
      "  const parts = fileSummaryParts(files, ['思考、运行 1 条命令'], 'zh');",
      "  assert.equal(parts.map(part => part.text).join(''), '已写入 Thought.ts、已编辑 路径/文件.md、思考、运行 1 条命令+3−3');",
      "  assert.deepEqual(parts.filter(part => part.tone === 'file').map(part => part.text), ['Thought.ts', '路径/文件.md']);",
      "  assert.ok(fileSummaryParts([...files, files[0]], [], 'zh').some(part => part.text === '（共 3 次文件操作）'));",
      '});',
    ],
    to: [
      "test('mixed summaries count the edits instead of naming them and aggregate complete statistics', () => {",
      "  const files = [toolFileSummary(row('write'))!, toolFileSummary(row('edit', 'ok', '+1', '-1'))!];",
      "  const parts = fileSummaryParts(files, ['Ran 1 command']);",
      "  assert.equal(parts.map(part => part.text).join(''), '2 file changes, Ran 1 command+3−1');",
      "  assert.deepEqual(parts.slice(-2), [{ text: '+3', tone: 'added' }, { text: '−1', tone: 'removed' }]);",
      '  const many = fileSummaryParts([...files, ...files], []);',
      "  assert.equal(many.filter(part => part.tone === 'file').length, 0);",
      "  assert.ok(many.some(part => part.text === '4 file changes'));",
      "  assert.equal(fileSummaryParts([files[0]!], []).filter(part => part.tone === 'file').length, 1);",
      "  assert.equal(fileSummaryParts([files[0]!, { action: 'edit', name: 'unknown.ts' }], []).some(part => part.tone === 'added'), false);",
      '});',
      '',
      "test('Chinese file summaries count edits, shorten a lone path and translate actions and totals', () => {",
      "  const files = [{ action: 'write', name: 'Thought.ts', added: 2, removed: 0 },",
      "    { action: 'edit', name: '路径/文件.md', added: 1, removed: 3 }] as const;",
      "  const parts = fileSummaryParts(files, ['思考 · 运行 1 条命令'], 'zh');",
      "  assert.equal(parts.map(part => part.text).join(''), '2 次文件改动 · 思考 · 运行 1 条命令+3−3');",
      "  assert.deepEqual(parts.filter(part => part.tone === 'file').map(part => part.text), []);",
      "  assert.equal(fileSummaryParts([files[1]], [], 'zh').slice(0, 2).map(part => part.text).join(''), '已编辑 文件.md');",
      "  assert.ok(fileSummaryParts([...files, files[0]], [], 'zh').some(part => part.text === '3 次文件改动'));",
      '});',
    ],
  },
  {
    file: 'tool-call-groups.test.ts',
    why: 'Follows the separator deviation above.',
    from: [
      "  assert.equal(toolGroupLabel(['reasoning', 'read', 'read', 'command'], 'zh'), '思考、读取 2 个文件、运行 1 条命令');",
      "  assert.equal(toolGroupLabel(['reasoning', 'reasoning', 'tool', 'tool'], 'zh'), '思考、调用 2 个工具');",
    ],
    to: [
      "  assert.equal(toolGroupLabel(['reasoning', 'read', 'read', 'command'], 'zh'), '思考 · 读取 2 个文件 · 运行 1 条命令');",
      "  assert.equal(toolGroupLabel(['reasoning', 'reasoning', 'tool', 'tool'], 'zh'), '思考 · 调用 2 个工具');",
    ],
  },
  {
    file: 'compat/tool-call-groups.ts',
    why: 'The running line names the turn\'s activity (大肥鱼…), not the tool: the '
      + 'activity table lives in its own module so the ported fold only marks the row.',
    from: [
      "import { fileActionLabel, fileSummaryParts, toolFileSummary, type ToolFileSummary } from './tool-file-summary.ts';",
    ],
    to: [
      "import { runningActivity } from './running-phrase.ts';",
      "import { fileActionLabel, fileSummaryParts, toolFileSummary, type ToolFileSummary } from './tool-file-summary.ts';",
    ],
  },
  {
    file: 'compat/tool-call-groups.ts',
    why: 'A pure-thinking turn has no non-reasoning run, so the reference\'s skip left '
      + 'the host row as the only indicator and this repo\'s running line absent. Keep a '
      + 'trailing reasoning-only run while the turn runs and nothing follows it — it is the '
      + 'turn\'s single running line — and drop it at turn end so the thought returns to its '
      + 'native disclosure.',
    from: [
      '    // Keep unchanged memberships intact: removing/readding visibility markers',
      '    // restarts native/CSS layout motion during every streamed content update.',
      "    const retained = new Set(runs.filter(run => !run.every(item => item.kind === 'reasoning'))",
      '      .flatMap(run => run.map(item => item.value)));',
      '    for (const group of previous.values()) {',
      '      for (const member of group.members) if (!retained.has(member)) unmark(member);',
      '    }',
      '    for (const run of runs) {',
      '      // A standalone thought already has a native disclosure of its own.',
      "      if (run.every(item => item.kind === 'reasoning')) continue;",
    ],
    to: [
      '    // Keep unchanged memberships intact: removing/readding visibility markers',
      '    // restarts native/CSS layout motion during every streamed content update.',
      "    // A thought that is the turn's whole activity keeps a row too: it is the",
      "    // turn's single running line, so a pure-thinking turn still shows one.",
      '    // Once the turn ends the thought goes back to its native disclosure.',
      '    // Reply text does not end the turn: the run stays the line\'s home while the',
      "    // answer streams, and only a later call (or the turn's end) takes it away.",
      '    const trailingRun = (last: Element): boolean => {',
      '      if (running === null) return false;',
      '      for (let seat: Element | null = last; seat !== null;',
      "        seat = seat.parentElement?.closest('[data-step-process]') ?? null) {",
      '        for (let sibling: Element | null = seat.nextElementSibling; sibling !== null;',
      '          sibling = sibling.nextElementSibling) {',
      "          if (sibling.hasAttribute('data-dsc-tool-group-toggle')",
      "            || sibling.hasAttribute('data-chat-running')) continue;",
      "          if (sibling.getAttribute('data-chat-group-part') === 'reasoning') continue;",
      "          if (sibling.getAttribute('data-chat-flow-kind') === 'assistant-step') continue;",
      '          return false;',
      '        }',
      '      }',
      '      return true;',
      '    };',
      "    const kept = runs.filter(run => !run.every(item => item.kind === 'reasoning')",
      '      || trailingRun(run[run.length - 1]!.value));',
      '    const retained = new Set(kept.flatMap(run => run.map(item => item.value)));',
      '    for (const group of previous.values()) {',
      '      for (const member of group.members) if (!retained.has(member)) unmark(member);',
      '    }',
      '    for (const run of kept) {',
    ],
  },
  {
    file: 'compat/tool-call-groups.ts',
    why: 'The row is the turn\'s running line: while the run is active (or settled with '
      + 'the turn still open) the button carries data-dsc-running-line so '
      + 'features/tool-calls/running-line.css and compat/running-line.ts can name the '
      + 'activity; the fold keeps its own text, so the reference tests stay verbatim.',
    from: [
      "      const current = [...run].reverse().find(item => item.kind !== 'reasoning')?.description;",
      '      const text = live?.description || (answered || failed ? summary : current || summary);',
    ],
    to: [
      "      const current = [...run].reverse().find(item => item.kind !== 'reasoning')?.description;",
      "      // The row is the turn's running line: mark what the fish is doing so the",
      "      // line's own layer can name it; the fold keeps its own text either way.",
      '      const trailing = trailingRun(run[run.length - 1]!.value);',
      '      const activity = live',
      "        ? runningActivity(live.kind === 'barrier' ? 'tool' : live.kind, live.file, true)",
      "        : (trailing ? (answered ? 'reply' : 'idle') : '');",
      "      if (activity) set(group.button, 'data-dsc-running-line', activity);",
      "      else if (group.button.hasAttribute('data-dsc-running-line')) group.button.removeAttribute('data-dsc-running-line');",
      '      const text = live?.description || (answered || failed ? summary : current || summary);',
    ],
  },
  {
    file: 'tool-call-groups.test.ts',
    why: 'A trailing settled thought is the turn\'s running line while the host row '
      + 'shows, so it keeps a row of its own: once the turn is running again the mixed '
      + 'run and that thought are two folds, not one.',
    from: [
      '    await deliver(second.row);',
      "    assert.equal(second.flow.getAttribute('data-dsc-tool-group-member'), 'open');",
      "    assert.equal(parent.querySelectorAll('[data-dsc-tool-group-toggle]').length, 1);",
    ],
    to: [
      '    await deliver(second.row);',
      "    assert.equal(second.flow.getAttribute('data-dsc-tool-group-member'), 'open');",
      "    // The trailing thought is the turn's running line while the host row shows.",
      "    assert.equal(parent.querySelectorAll('[data-dsc-tool-group-toggle]').length, 2);",
    ],
  },
  {
    file: 'compat/tool-call-details.ts',
    why: 'The clipboard writer is not tool-call-specific: the Files tree menu copies '
      + 'paths through the same async-then-execCommand fallback, so the writer moves to '
      + 'compat/clipboard.ts and this module keeps its export as a one-line alias. '
      + 'Two copies of that fallback would drift the moment one learns a new renderer '
      + 'quirk, and the command row is the only caller here that wants the behaviour.',
    from: [
      "import type { Disposer } from '../core/cleanup.ts';",
    ],
    to: [
      "import type { Disposer } from '../core/cleanup.ts';",
      "import { copyText } from './clipboard.ts';",
    ],
  },
  {
    file: 'compat/tool-call-details.ts',
    why: 'The writer itself now lives in compat/clipboard.ts; this module keeps the name '
      + 'its own callers and tests use, as an alias rather than a second implementation.',
    from: [
      'export async function writeCommandClipboard(document: Document, text: string): Promise<void> {',
      '  try {',
      '    const clipboard = document.defaultView?.navigator.clipboard;',
      '    if (clipboard?.writeText) { await clipboard.writeText(text); return; }',
      '  } catch { /* Embedded renderers may deny the async API; try the local fallback. */ }',
      '  const previous = document.activeElement as HTMLElement | null;',
      "  const field = document.createElement('textarea');",
      '  field.value = text;',
      "  field.setAttribute('readonly', '');",
      "  field.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';",
      '  document.body.append(field);',
      '  try {',
      '    field.select();',
      "    if (!document.execCommand?.('copy')) throw new Error('Clipboard copy failed');",
      '  } finally {',
      '    field.remove();',
      '    previous?.focus({ preventScroll: true });',
      '  }',
      '}',
    ],
    to: [
      '/** Shared with the Files tree menu; the writer itself lives in `compat/clipboard.ts`. */',
      'export const writeCommandClipboard = copyText;',
    ],
  },
]

export const HEADER = `/*
 * Conversation page: transcript column and message surfaces.
 *
 * The transcript, its scroll behaviour, tool rendering and approval surfaces
 * stay entirely DSH's; only width, type and surface colours change. Host
 * classes are pinned in src/client/compat/host-dom.ts, which rewrites their
 * build prefixes per host build (compat/host-prefixes.ts).
 *
 * The reference's header-chrome section is not ported: this repo keeps its own
 * \`conversation-header\` feature, and those rules restyle host nodes whose
 * adapters (\`header-actions/\`) are out of scope here.
 */

`

export const RENAMES = [
  ['html[data-dsh-ccd-style="true"]', 'body[data-dsh-deepclaude]'],
  ["html[data-dsh-ccd-style='true']", 'body[data-dsh-deepclaude]'],
  ['data-ccd-', 'data-dsc-'],
  ['--ccd-', '--dsc-tx-'],
  ['ccd-', 'dsc-'],
  ["'../contracts/ports.ts'", "'../core/cleanup.ts'"],
  ['"../contracts/ports.ts"', '"../core/cleanup.ts"'],
  ["'../../shared/config.ts'", "'../contracts/conversation-style.ts'"],
  ['"../../shared/config.ts"', '"../contracts/conversation-style.ts"'],
  ["PersonalizationConfig['runningStyle']", 'RunningStyle'],
  // The host frontend hashes its CSS-module classes per web build. Match the
  // semantic name instead of freezing one build's hash; the trailing underscore
  // keeps `_markdownPreview`/`_markdownPayload` out of the transcript scope.
  ['._markdown_1ypvv_5', '[class*="_markdown_"]'],
  ['._fileMention_1ypvv_85', '[class*="_fileMention"]'],
  ['._linkIcon_1ypvv_94', '[class*="_linkIcon"]'],
]

/**
 * Rewrite one reference file into this repo's namespace.
 *
 * @param text - the reference file's contents.
 * @param file - the destination path (decides the local config type name).
 * @returns the file as this repo stores it.
 */
export function port(text, file) {
  let next = text.replaceAll('\r\n', '\n')
  for (const [from, to] of RENAMES) next = next.split(from).join(to)
  const type = file.endsWith('running-status.ts') ? 'RunningStyle' : null
  if (type !== null) {
    next = next.split('import type { PersonalizationConfig }').join(`import type { ${type} }`)
  }
  for (const cut of CUTS) {
    if (cut.file !== file) continue
    const start = next.indexOf(cut.start)
    const end = start < 0 ? -1 : next.indexOf(cut.end, start)
    if (start < 0 || end < 0) {
      throw new Error(`conversation port: cut markers missing in ${file}: ${cut.start.slice(0, 48)}`)
    }
    next = next.slice(0, start) + (cut.replacement ?? HEADER) + next.slice(end)
  }
  for (const deviation of DEVIATIONS) {
    if (deviation.file !== file) continue
    const from = deviation.from.join('\n')
    if (!next.includes(from)) {
      throw new Error(`conversation port: deviation no longer applies in ${file}: ${from.slice(0, 48)}`)
    }
    next = next.split(from).join(deviation.to.join('\n'))
  }
  return next
}
