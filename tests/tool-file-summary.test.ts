import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileSummaryParts, toolFileSummary } from '../src/client/features/tool-calls/tool-file-summary.ts';

function row(tool: string, state = 'ok', added = '+2', removed = '-0') {
  const header = {
    querySelector(selector: string) {
      const text = selector.includes('_fileLink') ? 'test.txt' : selector.includes('_diffAdded') ? added
        : selector.includes('_diffRemoved') ? removed : undefined;
      return text === undefined ? null : { textContent: text };
    },
  };
  return { getAttribute: (name: string) => name === 'data-tool' ? tool : state,
    querySelector: () => header } as unknown as Element;
}

test('writes are not inferred to be creates; only successful native file headers are summarized', () => {
  assert.deepEqual(toolFileSummary(row('write')), { action: 'write', name: 'test.txt', added: 2, removed: 0 });
  assert.equal(toolFileSummary(row('edit'))?.action, 'edit');
  for (const state of ['running', 'preparing', 'error', 'stopped', 'awaiting-approval']) {
    assert.equal(toolFileSummary(row('write', state)), null);
  }
  assert.equal(toolFileSummary(row('str_replace_editor')), null);
  assert.equal(toolFileSummary({ getAttribute: () => 'ok' } as unknown as Element), null);
});

test('statistics accept native minus forms, reject incomplete values and never invent missing counts', () => {
  assert.equal(toolFileSummary(row('edit', 'ok', '+12', '−3'))?.removed, 3);
  for (const added of ['', '+', '+2 lines', '+999999999999999999999']) {
    const file = toolFileSummary(row('write', 'ok', added))!;
    assert.equal(file.added, undefined);
    assert.equal(fileSummaryParts([file], []).some(part => part.tone === 'added'), false);
  }
});

test('mixed summaries count the edits instead of naming them and aggregate complete statistics', () => {
  const files = [toolFileSummary(row('write'))!, toolFileSummary(row('edit', 'ok', '+1', '-1'))!];
  const parts = fileSummaryParts(files, ['Ran 1 command']);
  assert.equal(parts.map(part => part.text).join(''), '2 file changes, Ran 1 command+3−1');
  assert.deepEqual(parts.slice(-2), [{ text: '+3', tone: 'added' }, { text: '−1', tone: 'removed' }]);
  const many = fileSummaryParts([...files, ...files], []);
  assert.equal(many.filter(part => part.tone === 'file').length, 0);
  assert.ok(many.some(part => part.text === '4 file changes'));
  assert.equal(fileSummaryParts([files[0]!], []).filter(part => part.tone === 'file').length, 1);
  assert.equal(fileSummaryParts([files[0]!, { action: 'edit', name: 'unknown.ts' }], []).some(part => part.tone === 'added'), false);
});

test('Chinese file summaries count edits, shorten a lone path and translate actions and totals', () => {
  const files = [{ action: 'write', name: 'Thought.ts', added: 2, removed: 0 },
    { action: 'edit', name: '路径/文件.md', added: 1, removed: 3 }] as const;
  const parts = fileSummaryParts(files, ['思考 · 运行 1 条命令'], 'zh');
  assert.equal(parts.map(part => part.text).join(''), '2 次文件改动 · 思考 · 运行 1 条命令+3−3');
  assert.deepEqual(parts.filter(part => part.tone === 'file').map(part => part.text), []);
  assert.equal(fileSummaryParts([files[1]], [], 'zh').slice(0, 2).map(part => part.text).join(''), '已编辑 文件.md');
  assert.ok(fileSummaryParts([...files, files[0]], [], 'zh').some(part => part.text === '3 次文件改动'));
});
