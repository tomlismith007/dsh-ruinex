/**
 * One process group's figures, and the sentence the folded group shows.
 *
 * The transcript keeps a settled turn's work in a process group. The group's
 * own header names the first three kinds it can count and nothing else
 * ("ran a command, read files and more"), so once the group folds, the header
 * is the only trace of the work. This module turns the rows into figures and a
 * sentence; it reads nothing from the page and writes nothing, so the counting
 * rule is testable without a document.
 *
 * Kinds come from the host's flow marks: an assistant step carrying the
 * reasoning part is a thought, any other assistant step is output (the
 * intermediate note counts here, because it is the model's own words), a
 * tool-call row is a call, and everything else is recorded.
 */

export type ProcessFigure = 'thinking' | 'output' | 'tool' | 'record'

/** The parts of a row this module is allowed to read. */
export interface ProcessRow {
  readonly kind: string | null
  readonly part: string | null
}

export interface ProcessCounts {
  readonly thinking: number
  readonly output: number
  readonly tool: number
  readonly record: number
}

const FIGURES: readonly ProcessFigure[] = ['thinking', 'output', 'tool', 'record']

const FULL: Readonly<Record<ProcessFigure, (count: number) => string>> = {
  thinking: count => `执行 ${count} 次思考`,
  output: count => `输出 ${count} 段文字`,
  tool: count => `调用 ${count} 次工具`,
  record: count => `记录 ${count} 条`,
}

const COMPACT: Readonly<Record<ProcessFigure, (count: number) => string>> = {
  thinking: count => `思考×${count}`,
  output: count => `输出×${count}`,
  tool: count => `工具×${count}`,
  record: count => `记录×${count}`,
}

const FULL_JOIN = '，'
const COMPACT_JOIN = ' · '

export function countProcessRows(rows: Iterable<ProcessRow>): ProcessCounts {
  let thinking = 0
  let output = 0
  let tool = 0
  let record = 0
  for (const row of rows) {
    if (row.kind === 'assistant-step') {
      if (row.part === 'reasoning') thinking += 1
      else output += 1
    } else if (row.kind === 'tool-call') {
      tool += 1
    } else {
      record += 1
    }
  }
  return { thinking, output, tool, record }
}

export function isSilent(counts: ProcessCounts): boolean {
  return counts.thinking === 0 && counts.output === 0 && counts.tool === 0 && counts.record === 0
}

function sentence(counts: ProcessCounts, forms: Readonly<Record<ProcessFigure, (count: number) => string>>, join: string): string {
  const parts: string[] = []
  for (const figure of FIGURES) {
    const count = counts[figure]
    if (count > 0) parts.push(forms[figure](count))
  }
  return parts.join(join)
}

/** 「执行 2 次思考，输出 1 段文字，调用 1 次工具」 — only the figures that exist. */
export function summarySentence(counts: ProcessCounts): string {
  return sentence(counts, FULL, FULL_JOIN)
}

/** 「思考×2 · 工具×1」 — the same figures when the header runs out of room. */
export function compactSentence(counts: ProcessCounts): string {
  return sentence(counts, COMPACT, COMPACT_JOIN)
}
