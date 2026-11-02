import type { ThemeFeature } from '../../activation.ts'
import type { ConversationProcessSurfacePort } from '../../contracts/conversation-process.ts'

const STYLE = `
.dsc-process-count {
  margin-inline-start: 6px;
  color: var(--dsc-muted);
  font-size: 11px;
  white-space: nowrap;
}

[data-dsc-process="true"] {
  /* Host spacing/folding stays in charge; this only marks the annotated group. */
  --dsc-process-marked: 1;
}
`

export const conversationProcessFeature: ThemeFeature = {
  id: 'conversation-process',
  install(env) {
    const surface: ConversationProcessSurfacePort | undefined = env.host.conversationProcess
    if (surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-process-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    const summaries = new Map<HTMLElement, HTMLSpanElement>()

    const sync = () => {
      const allGroups = surface.groups()
      const turnGroups = allGroups.filter(group => group.hasAttribute('data-turn-process'))
      const groups = new Set(turnGroups.length > 0 ? turnGroups : allGroups)
      for (const [group, summary] of summaries) {
        if (groups.has(group) && group.isConnected) continue
        summary.remove()
        group.removeAttribute('data-dsc-process')
        summaries.delete(group)
      }
      for (const group of groups) {
        const nested = group.querySelectorAll('[data-step-process]').length
        const count = nested + (group.hasAttribute('data-step-process') ? 1 : 0)
        if (count === 0) continue
        group.setAttribute('data-dsc-process', 'true')
        let summary = summaries.get(group)
        if (summary === undefined) {
          summary = env.document.createElement('span')
          summary.className = 'dsc-process-count'
          summary.setAttribute('aria-hidden', 'true')
          group.append(summary)
          summaries.set(group, summary)
        }
        const text = `${count} ${count === 1 ? 'step' : 'steps'}`
        if (summary.textContent !== text) summary.textContent = text
      }
    }

    const off = surface.subscribe(sync)
    sync()

    env.cleanup.add(() => {
      off()
      for (const [group, summary] of summaries) {
        summary.remove()
        group.removeAttribute('data-dsc-process')
      }
      summaries.clear()
      style.remove()
    })
  },
}
