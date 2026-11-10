/**
 * What the running line says the fish is doing.
 *
 * The line marks the host's own running row, so it knows one thing about the
 * turn: whether the answer is streaming. While the answer is still open the fish
 * is thinking; once reply text streams it is writing. Nothing else is inferred —
 * the host row does not publish the call that is in flight.
 */
export type RunningActivity = 'thinking' | 'reply'

const PHRASES: Record<RunningActivity, { zh: string; en: string }> = {
  thinking: { zh: '大肥鱼正在思考', en: 'The big fat fish is thinking' },
  reply: { zh: '大肥鱼在写回答', en: 'The big fat fish is writing' },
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
