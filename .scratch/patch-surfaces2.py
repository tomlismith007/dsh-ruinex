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

old_header = """function createConversationHeaderSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.header"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}"""
new_header = """function createConversationHeaderSurface(document: Document): ConversationHeaderSurfacePort {
  return {
    mount(element) {
      const region = document.querySelector<HTMLElement>('[data-slot="main.conversation"]')
      return persistMount(region, () => document.querySelector<HTMLElement>('[data-slot="conversation.session.header.corner"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.session.header.utilities"]')
        ?? document.querySelector<HTMLElement>('[data-slot="conversation.header"]'), element)
    },
  }
}"""
if old_header not in s:
    raise SystemExit('header pattern missing')
s = s.replace(old_header, new_header)

def replace_surface(fn, ret, slot):
    global s
    old = ("function " + fn + "(document: Document): " + ret + " {\n"
           "  return {\n"
           "    mount(element) {\n"
           "      const host = document.querySelector<HTMLElement>('[data-slot=\"" + slot + "\"]')\n"
           "      if (host === null) return () => {}\n"
           "      const previous = [...host.children].map(child => ({\n"
           "        child: child as HTMLElement,\n"
           "        hidden: (child as HTMLElement).hidden,\n"
           "      }))\n"
           "      for (const entry of previous) entry.child.hidden = true\n"
           "      host.append(element)\n"
           "      return () => {\n"
           "        element.remove()\n"
           "        for (const entry of previous) entry.child.hidden = entry.hidden\n"
           "      }\n"
           "    },\n"
           "  }\n"
           "}")
    new = ("function " + fn + "(document: Document): " + ret + " {\n"
           "  return {\n"
           "    mount(element) {\n"
           "      const region = document.querySelector<HTMLElement>('[data-slot=\"main.conversation\"]')\n"
           "      return persistMount(region, () => document.querySelector<HTMLElement>('[data-slot=\"" + slot + "\"]'), element, { hideNative: true })\n"
           "    },\n"
           "  }\n"
           "}")
    if old not in s:
        raise SystemExit('surface pattern missing: ' + fn)
    s = s.replace(old, new)

replace_surface('createComposerModelSurface', 'ComposerModelSurfacePort', 'conversation.input.model')
replace_surface('createComposerEffortSurface', 'ComposerEffortSurfacePort', 'conversation.input.effort')
replace_surface('createComposerPermissionSurface', 'ComposerPermissionSurfacePort', 'conversation.input.permission')
replace_surface('createComposerContextSurface', 'ComposerContextSurfacePort', 'conversation.input.context')

old_search = """      button.addEventListener('click', open)
      sidebar.prepend(button)
      return () => button.remove()
    },
  }
}"""
new_search = """      button.addEventListener('click', open)
      return persistMount(sidebar, () => document.querySelector<HTMLElement>('[data-slot="sidebar"]'), button)
    },
  }
}"""
if old_search not in s:
    raise SystemExit('search pattern missing')
s = s.replace(old_search, new_search)

old_settings = """function createSettingsSurface(document: Document): SettingsSurfacePort {
  return {
    mount(element) {
      const host = document.querySelector<HTMLElement>('[data-slot="settings.section"]')
        ?? document.querySelector<HTMLElement>('[data-slot="settings"]')
      if (host === null) return () => {}
      host.append(element)
      return () => element.remove()
    },
  }
}"""
new_settings = """function createSettingsSurface(document: Document): SettingsSurfacePort {
  return {
    mount(element) {
      const region = document.querySelector<HTMLElement>('[data-slot="main"]')
        ?? document.querySelector<HTMLElement>('[data-slot="main.conversation"]')
        ?? document.body
      return persistMount(region, () => document.querySelector<HTMLElement>('[data-slot="settings.section"]')
        ?? document.querySelector<HTMLElement>('[data-slot="settings"]'), element)
    },
  }
}"""
if old_settings not in s:
    raise SystemExit('settings pattern missing')
s = s.replace(old_settings, new_settings)

p.write_text(s, encoding='utf-8')
print('surfaces updated')
