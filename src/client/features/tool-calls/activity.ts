/**
 * What the running turn is doing, in the theme's own words.
 *
 * The host's running row publishes a clock but not the call in flight, so the
 * line reads the chat target instead: the newest assistant block (reasoning or
 * reply) and the running tool call. A state carries a copy key; the file a call
 * works on, the description a command call declares and the clause the model's
 * reasoning is on are the model's own words and carry no key.
 *
 * Ported from the reference plugin (`shared/turn-activity.ts`,
 * `shared/file-tool.ts`, `shared/activity-phrase.ts`).
 */
import type { RunningLineReading } from '../../contracts/running-line.ts'

export type ThemeLanguage = 'zh' | 'en'

/** Words that are about a tool call: `detail` carries the call's own words. */
export interface ActivityWords {
  /** The copy key, or null where the model wrote the words itself (then `text`). */
  readonly key: string | null
  readonly text?: string
  readonly aboutCall?: 'detail' | 'generic'
  readonly params?: { readonly file: string }
}

export const THINKING_KEY = 'chatWaitThinking'
export const REPLY_KEY = 'chatWaitWriting'
export const OVERTIME_KEY = 'chatWaitOvertime'

export const ACTIVITY_THINKING: ActivityWords = { key: THINKING_KEY }
export const ACTIVITY_WRITING: ActivityWords = { key: REPLY_KEY }
export const ACTIVITY_TOOL_CALL: ActivityWords = { key: 'chatWaitToolCall', aboutCall: 'generic' }
export const ACTIVITY_TOOLS: ActivityWords = { key: 'chatWaitTools', aboutCall: 'generic' }

const COPY: Record<string, readonly [string, string]> = {
  chatWaitThinking: ['大肥鱼正在思考', 'The big fat fish is thinking'],
  chatWaitWriting: ['大肥鱼在写回答', 'The big fat fish is writing'],
  chatWaitToolCall: ['大肥鱼正在准备工具调用', 'The big fat fish is preparing a tool call'],
  chatWaitTools: ['大肥鱼正在调用工具', 'The big fat fish is running tools'],
  chatWaitReading: ['大肥鱼正在读取 {file}', 'The big fat fish is reading {file}'],
  chatWaitEditing: ['大肥鱼正在编辑 {file}', 'The big fat fish is editing {file}'],
  chatWaitWritingFile: ['大肥鱼正在写入 {file}', 'The big fat fish is writing {file}'],
  chatWaitOvertime: ['暂未响应', 'No response yet'],
}

/** One copy key in the reader's language. */
export function copyOf(key: string, language: ThemeLanguage, params?: { readonly file: string }): string {
  const pair = COPY[key]
  const text = pair === undefined ? key : pair[language === 'zh' ? 0 : 1]
  return params === undefined ? text : text.replaceAll('{file}', params.file)
}

/** The three file operations the host gives a file row. */
export type FileToolOperation = 'read' | 'edit' | 'write'

export function fileToolOperation(toolName: string): FileToolOperation | null {
  if (toolName === 'read') return 'read'
  if (toolName === 'edit') return 'edit'
  if (toolName === 'write') return 'write'
  return null
}

/** A path's own name: the piece after its last separator. */
export function fileName(path: string): string {
  const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return at === -1 ? path : path.slice(at + 1)
}

export interface FileToolCall {
  readonly operation: FileToolOperation
  readonly file: string
}

/** The file one call works on, or null where it names none. */
export function fileToolCall(call: { phase?: string; name?: string; argsRaw?: unknown }): FileToolCall | null {
  if (call.phase !== 'start') return null
  const operation = fileToolOperation(call.name ?? '')
  if (operation === null) return null
  const args = callArgsOf(call.argsRaw)
  const path = args === null ? undefined : callString(args, ['path', 'file_path'])
  if (path === undefined) return null
  const file = fileName(path)
  return file === '' ? null : { operation, file }
}

export type CallArgs = Record<string, unknown>

function callArgsOf(argsRaw: unknown): CallArgs | null {
  if (typeof argsRaw !== 'string') return callArgsOfObject(argsRaw)
  let value: unknown
  try {
    value = JSON.parse(argsRaw)
  } catch {
    return null
  }
  return callArgsOfObject(value)
}

function callArgsOfObject(value: unknown): CallArgs | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  return value as CallArgs
}

function callString(args: CallArgs, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = args[key]
    if (typeof value === 'string' && value !== '') return value
  }
  return undefined
}

/** The wording for what the running turn is doing, or null when there is none. */
export function activityWords(reading: RunningLineReading, precise = true): ActivityWords | null {
  if (reading.turn === null) return null
  if (reading.call !== null) return precise ? toolWords(reading.call) : ACTIVITY_TOOLS
  const newest = reading.newestKind
  if (newest === 'reasoning') {
    if (!precise) return ACTIVITY_THINKING
    const phrase = reading.reasoningText === null ? null : activityPhrase(reading.reasoningText)
    return phrase === null ? ACTIVITY_THINKING : { key: null, text: phrase }
  }
  if (newest === 'tool-call') return ACTIVITY_TOOL_CALL
  if (newest === null) return null
  return ACTIVITY_WRITING
}

/** The words one call says, or the generic tool words. */
function toolWords(call: { phase?: string; name?: string; argsRaw?: unknown }): ActivityWords {
  const file = fileToolCall(call)
  if (file !== null) {
    const activity = file.operation === 'read' ? ACTIVITY_FILE.read
      : file.operation === 'edit' ? ACTIVITY_FILE.edit : ACTIVITY_FILE.write
    return { ...activity, params: { file: file.file } }
  }
  const description = callDescription(call)
  if (description !== null) return { key: null, text: description, aboutCall: 'detail' }
  return ACTIVITY_TOOLS
}

const ACTIVITY_FILE: Record<FileToolOperation, ActivityWords> = {
  read: { key: 'chatWaitReading', aboutCall: 'detail' },
  edit: { key: 'chatWaitEditing', aboutCall: 'detail' },
  write: { key: 'chatWaitWritingFile', aboutCall: 'detail' },
}

/**
 * The description a call declares for itself (`description`), first line only.
 * Only a started call is read: a preparing call's JSON is cut off mid-stream.
 */
export function callDescription(call: { phase?: string; argsRaw?: unknown }): string | null {
  if (call.phase !== 'start') return null
  const args = callArgsOf(call.argsRaw)
  const description = args === null ? undefined : callString(args, ['description'])
  if (description === undefined) return null
  const line = (description.split('\n', 1)[0] ?? '').replace(/\s+/gu, ' ').trim()
  if (line === '') return null
  return line.charAt(0).toUpperCase() + line.slice(1)
}

const PHRASE_TAIL_CHARS = 800
const SENTENCE_END = /[.!?…。！？]\s*$/u
const QUALIFIERS = new Set(['not', 'now', 'currently', 'still', 'just', 'already', 'again', 'simply', 'only', 'also', 'really'])
const AUXILIARIES = new Set(['am', 'is', 'are', "'m", "'re", 'have', 'has', 'had', "'ve"])
const NOMINAL_ING = new Set(['nothing', 'anything', 'everything', 'something', 'thing', 'morning', 'evening'])
const PARTICIPLE = /^[a-z]+ing$/iu

function endedSentences(text: string): string[] {
  const tail = text.length <= PHRASE_TAIL_CHARS ? text : text.slice(-PHRASE_TAIL_CHARS)
  const ended: string[] = []
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' })
  for (const { segment } of segmenter.segment(tail)) {
    if (!SENTENCE_END.test(segment)) break
    const cut = segment.trim().replace(/[.!?…。！？]$/u, '').trim()
    if (cut !== '') ended.push(cut)
  }
  return ended
}

function stripMarkup(text: string): string {
  return text
    .replace(/\[([^\]]*)\]\([^)]*\)/gu, '$1')
    .replace(/[*_`~#]/gu, ' ')
    .replace(/「[^」]*」|『[^』]*』|“[^”]*”|"[^"]*"/gu, ' ')
}

/** The clause the model says it is on, or null when its sentence has none. */
export function activityPhrase(text: string): string | null {
  const sentences = endedSentences(stripMarkup(text))
  if (sentences.length === 0) return null
  const sentence = sentences[sentences.length - 1]
  if (sentence === undefined) return null
  const words = sentence.split(/\s+/u)
  for (let index = 0; index < words.length; index += 1) {
    const bare = (words[index] ?? '').toLowerCase().replace(/[^a-z']/gu, '')
    if (!AUXILIARIES.has(bare) && bare !== "'s") continue
    let at = index + 1
    let qualifiers = 0
    let negated = false
    while (at < words.length && qualifiers < 2) {
      const qualifier = (words[at] ?? '').toLowerCase().replace(/[^a-z]/gu, '')
      if (!QUALIFIERS.has(qualifier)) break
      if (qualifier === 'not') negated = true
      at += 1
      qualifiers += 1
    }
    if (negated) continue
    const participle = (words[at] ?? '').toLowerCase().replace(/[^a-z]/gu, '')
    if (!PARTICIPLE.test(participle) || NOMINAL_ING.has(participle)) continue
    // The clause is the participle and what follows it, cut at punctuation.
    const clause = (words.slice(at).join(' ').split(/[,;:—–)）,；：）]/u)[0] ?? '').trim()
    if (clause === '') continue
    return clause.charAt(0).toUpperCase() + clause.slice(1)
  }
  return null
}
