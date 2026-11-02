import type { ThemeFeature } from '../../activation.ts'
import type { ComposerHostSurfacesPort } from '../../contracts/composer-host-surfaces.ts'

const STYLE = `
[data-dsc-attachment="true"] {
  --dsc-attachment-marked: 1;
}

[data-dsc-question-card="true"] {
  --dsc-question-card-marked: 1;
}
`

export const composerHostSurfacesFeature: ThemeFeature = {
  id: 'composer-host-surfaces',
  install(env) {
    const surface: ComposerHostSurfacesPort | undefined = env.host.composerHostSurfaces
    if (surface === undefined) return

    const style = env.document.createElement('style')
    style.setAttribute('data-dsc-host-surfaces-style', 'true')
    style.textContent = STYLE
    env.document.head.append(style)

    let attachments: readonly HTMLElement[] = []
    let questions: readonly HTMLElement[] = []
    const clear = (nodes: readonly HTMLElement[], attr: string) => {
      for (const node of nodes) node.removeAttribute(attr)
    }

    const sync = () => {
      clear(attachments, 'data-dsc-attachment')
      clear(questions, 'data-dsc-question-card')
      attachments = surface.attachments()
      questions = surface.questionCards()
      for (const node of attachments) node.setAttribute('data-dsc-attachment', 'true')
      for (const node of questions) node.setAttribute('data-dsc-question-card', 'true')
    }

    const off = surface.subscribe(sync)
    sync()

    env.cleanup.add(() => {
      off()
      clear(attachments, 'data-dsc-attachment')
      clear(questions, 'data-dsc-question-card')
      attachments = []
      questions = []
      style.remove()
    })
  },
}
