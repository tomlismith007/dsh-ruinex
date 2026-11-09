/**
 * The correction sheet against the ported one, over the host's real row shape.
 *
 * The ported `tool-calls.css` keeps a reasoning row title-only, which was right
 * for a host that painted the same sentence twice and wrong for this one, where
 * the sibling after the shimmer's decoration is the only preview. These tests
 * hold both halves of that: the ported sheet really does hide it (so the bug is
 * reproduced here, not just described), and `row-preview.css` restores it — and
 * drops it again once the row is open, when the body underneath carries the
 * text.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import processFlatCss from '../src/client/features/conversation-process/process-flat.css';
import rowPreviewCss from '../src/client/features/tool-calls/row-preview.css';
import toolCallsCss from '../src/client/features/tool-calls/tool-calls.css';

/** One reasoning row, with the host's own class and data hooks. */
function transcript(summary: string): { window: JSDOM['window']; document: Document; style: (css: string) => void } {
  const dom = new JSDOM(`<!doctype html><html lang="en"><head></head><body data-dsh-deepclaude="true">
<div data-dsc-tool-group-toggle="true" aria-expanded="false"></div>
<div data-dsc-tool-group-member="open" data-dsc-tool-group-edge="only" data-dsc-tool-group-kind="reasoning">
  <div data-variant="think" data-preview="true" data-state="ok">
    <div data-disclosure-header="true">
      <div data-disclosure-row="true" role="button" tabindex="0" aria-expanded="false">
        <span></span>
        <span class="_title_k7ery_100">思考</span>
        <span data-shimmer-decoration="true"></span>
        ${summary}
      </div>
    </div>
  </div>
</div>
</body></html>`);
  const style = (css: string) => {
    const element = dom.window.document.createElement('style');
    element.textContent = css;
    dom.window.document.head.append(element);
  };
  return { window: dom.window, document: dom.window.document as unknown as Document, style };
}

const display = (window: JSDOM['window'], node: Element) => window.getComputedStyle(node).display;

test('the ported sheet hides the preview sibling, which is the bug', () => {
  const { window, document, style } = transcript('<span class="_summary_hk4jq_2"><span class="_summaryText_hk4jq_9">The reference has it.</span></span>');
  style(toolCallsCss);
  assert.equal(display(window, document.querySelector('._summary_hk4jq_2')!), 'none');
});

test('the correction sheet shows the preview, and hides it again once the row is open', () => {
  const { window, document, style } = transcript('<span class="_summary_hk4jq_2"><span class="_summaryText_hk4jq_9">The reference has it.</span></span>');
  style(toolCallsCss);
  style(rowPreviewCss);
  const row = document.querySelector('[data-disclosure-row]')!;
  const summary = document.querySelector('._summary_hk4jq_2')!;
  assert.equal(display(window, summary), 'block');
  row.setAttribute('aria-expanded', 'true');
  assert.equal(display(window, summary), 'none');
});

test('the process sheet drops the run card outline but keeps the member rows', () => {
  const { window, document, style } = transcript('<span>The reference has it.</span>');
  style(toolCallsCss);
  const member = document.querySelector('[data-dsc-tool-group-member="open"]')!;
  const before = window.getComputedStyle(member);
  assert.equal(before.paddingLeft, '10px');

  style(processFlatCss);
  const after = window.getComputedStyle(member);
  assert.equal(after.paddingLeft, '0px');
  assert.ok(processFlatCss.includes('[data-dsc-tool-group-member="open"]'));
  assert.ok(processFlatCss.includes('border: 0 !important'));
  assert.ok(processFlatCss.includes('border-radius: 0 !important'));
});

test('a host without a summary class still shows the span after the shimmer decoration', () => {
  const { window, document, style } = transcript('<span>The reference has it.</span>');
  style(toolCallsCss);
  style(rowPreviewCss);
  const row = document.querySelector('[data-disclosure-row]')!;
  const sibling = row.lastElementChild!;
  assert.equal(display(window, sibling), 'block');
  row.setAttribute('aria-expanded', 'true');
  assert.equal(display(window, sibling), 'none');
});
