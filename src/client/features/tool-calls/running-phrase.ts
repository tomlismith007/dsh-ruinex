/**
 * What the running line says the fish is doing.
 *
 * The line is the trailing tool-call run's own disclosure row (`data-dsc-running-line`
 * is set on it by `compat/tool-call-groups.ts`), so the phrase follows the live
 * activity the host already publishes on the run: a thought, a read, a command,
 * a file edit. When the run has settled but the turn is still working, there is
 * nothing in flight and the fish is between tasks — or writing the answer, when
 * the turn has moved on to reply text and the run is still its trailing content.
 */
import type { ToolFileSummary } from './tool-file-summary.ts'
import type { ToolGroupKind } from './tool-call-groups.ts'

export type RunningActivity =
  | 'thinking' | 'read' | 'write' | 'edit' | 'code' | 'command' | 'tool' | 'reply' | 'idle'

/** Editing these is editing code, not prose; the phrase says so. */
const CODE_FILE =
  /\.(?:[cm]?[jt]sx?|json|css|html?|mdx?|ya?ml|toml|py|rs|go|java|kt|rb|php|sh|ps1|sql|vue|svelte)$/iu

const PHRASES: Record<RunningActivity, { zh: string; en: string }> = {
  thinking: { zh: '大肥鱼正在思考', en: 'The big fat fish is thinking' },
  read: { zh: '大肥鱼在读文件', en: 'The big fat fish is reading' },
  write: { zh: '大肥鱼在写文件', en: 'The big fat fish is writing' },
  edit: { zh: '大肥鱼在改文件', en: 'The big fat fish is editing' },
  code: { zh: '大肥鱼在改代码', en: 'The big fat fish is editing code' },
  command: { zh: '大肥鱼在运行命令', en: 'The big fat fish is running a command' },
  tool: { zh: '大肥鱼在调用工具', en: 'The big fat fish is using a tool' },
  reply: { zh: '大肥鱼在写回答', en: 'The big fat fish is writing' },
  idle: { zh: '大肥鱼在吃白饭', en: 'The big fat fish is loafing' },
}

/**
 * The activity a run's live item stands for.
 *
 * `live` is false for a settled run the turn has not moved past yet: the fish
 * has no call in flight, so the line idles rather than naming a finished tool.
 */
export function runningActivity(
  kind: ToolGroupKind, file: ToolFileSummary | undefined, live: boolean,
): RunningActivity {
  if (!live) return 'idle'
  if (kind === 'reasoning') return 'thinking'
  if (kind === 'read') return 'read'
  if (kind === 'command') return 'command'
  if (kind === 'tool' && file !== undefined) {
    if (file.action === 'write') return 'write'
    return CODE_FILE.test(file.name) ? 'code' : 'edit'
  }
  return 'tool'
}

/** The line's text, in the interface's language. */
export function runningPhrase(activity: RunningActivity, language: 'zh' | 'en'): string {
  return PHRASES[activity][language]
}

/** The clock half of the line; the duration stays the host's own string. */
export function runningClock(duration: string, language: 'zh' | 'en'): string {
  if (!duration) return ''
  return language === 'zh' ? `用时 ${duration}` : `for ${duration}`
}
