from pathlib import Path

p = Path('src/client/compat/host-services.ts')
s = p.read_text(encoding='utf-8')

s = s.replace(
    "import { DEFAULT_APPEARANCE, FEATURE_TOGGLES } from '../contracts/settings.ts'",
    "import { DEFAULT_APPEARANCE, FEATURE_TOGGLES } from '../contracts/settings.ts'\nimport { persistMount } from '../core/persistent.ts'",
)

s = s.replace(
    """      button.addEventListener('click', open)
      sidebar.append(button)
      return () => button.remove()
    },
    applyHidden(hidden, panels) {""",
    """      button.addEventListener('click', open)
      return persistMount(sidebar, () => document.querySelector<HTMLElement>('[data-slot="sidebar"]'), button)
    },
    applyHidden(hidden, panels) {""",
)

s = s.replace(
    """function createConversationHeaderSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.header"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}""",
    """function createConversationHeaderSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      const region = document.querySelector<HTMLElement>('[data-slot="main.conversation"]')
      return persistMount(region, () => document.querySelector<HTMLElement>('[data-slot="conversation.session.header.corner"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.header"]'), element)
    },
  }
}""",
)

def replace_surface(name, ret, slot, hide):
    global s
    old = """function %s(document: Document): %s {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="%s"]')
      if (host === null) return () => {}
      const previous = [...host.children].map(child => ({
        child: child as HTMLElement,
        hidden: (child as HTMLElement).hidden,
      }))
      for (const entry of previous) entry.child.hidden = true
      host.append(element)
      return () => {
        element.remove()
        for (const entry of previous) entry.child.hidden = entry.hidden
      }
    },
  }
}""" % (name, name, slot)
    new = """function %s(document: Document): %s {
  return {
    mount(element) {
      const region = document.querySelector<HTMLElement>('[data-slot="main.conversation"]')
      return persistMount(region, () => document.querySelector<HTMLElement>('[data-slot="%s"]'), element%s)
    },
  }
}""" % (name, name, slot, ', { hideNative: true }' if hide else '')
    if old not in s:
        raise SystemExit('surface pattern missing: ' + name)
    s = s.replace(old, new)

replace_surface('createComposerModelSurface', 'ComposerModelSurfacePort', 'conversation.input.model', True)
replace_surface('createComposerEffortSurface', 'ComposerEffortSurfacePort', 'conversation.input.effort', True)
replace_surface('createComposerPermissionSurface', 'ComposerPermissionSurfacePort', 'conversation.input.permission', True)
replace_surface('createComposerContextSurface', 'ComposerContextSurfacePort', 'conversation.input.context', True)

s = s.replace(
    """      button.addEventListener('click', open)
      sidebar.prepend(button)
      return () => button.remove()
    },
  }
}""",
    """      button.addEventListener('click', open)
      return persistMount(sidebar, () => document.querySelector<HTMLElement>('[data-slot="sidebar"]'), button)
    },
  }
}""",
)

s = s.replace(
    """function createSettingsSurface(document: Document): SettingsSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="settings.section"]')
        ?? document.querySelector<HTMLElement>('[data-slot="settings"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}""",
    """function createSettingsSurface(document: Document): SettingsSurfacePort {
  return {
    mount(element) {
      const region = document.querySelector<HTMLElement>('[data-slot="main"]')
        ?? document.querySelector<HTMLElement>('[data-slot="main.conversation"]')
        ?? document.body
      return persistMount(region, () => document.querySelector<HTMLElement>('[data-slot="settings.section"]')
        ?? document.querySelector<HTMLElement>('[data-slot="settings"]'), element)
    },
  }
}""",
)

p.write_text(s, encoding='utf-8')
print('surfaces updated')
