/**
 * The plain words of the running line.
 *
 * The line marks the host's own running row, so it knows one thing about the
 * turn from the DOM alone: whether the answer is streaming. While the answer is
 * still open the fish is thinking; once reply text streams it is writing. The
 * precise words (`activity.ts`) come from the host chat target, and every string
 * lives in one copy table so the two readers cannot drift.
 */
import { copyOf, REPLY_KEY, THINKING_KEY } from './activity.ts'
import type { ThemeLanguage } from './activity.ts'

export type RunningActivity = 'thinking' | 'reply'

/** The line's text, in the interface's language. */
export function runningPhrase(activity: RunningActivity, language: ThemeLanguage): string {
  return copyOf(activity === 'thinking' ? THINKING_KEY : REPLY_KEY, language)
}

/** The clock half of the line; the duration stays the host's own string. */
export function runningClock(duration: string, language: ThemeLanguage): string {
  if (!duration) return ''
  return language === 'zh' ? `用时 ${duration}` : `for ${duration}`
}
