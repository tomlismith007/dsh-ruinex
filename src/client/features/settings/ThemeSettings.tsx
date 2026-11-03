import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { FEATURE_TOGGLES } from '../../contracts/settings.ts'
import { observeThemeLanguage } from '../../core/locale.ts'
import type { HostServices } from '../../contracts/host.ts'
import type { SettingsPort } from '../../contracts/settings.ts'
import { Row, SegmentedControl, Switch } from '../../ui/controls.tsx'

export interface ThemeSettingsProps {
  readonly port: SettingsPort
  readonly document: Document
  readonly host?: HostServices
}

export function ThemeSettings({ port, document, host }: ThemeSettingsProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const locale = useMemo(() => observeThemeLanguage(document), [document])
  const language = useSyncExternalStore(locale.subscribe, locale.getSnapshot, locale.getSnapshot)
  const zh = language === 'zh'
  const copy = zh ? {
    enabled: '启用', description: '应用 DeepSeek 工作台外观。', features: '功能',
    accent: '强调色', radius: '圆角', font: '界面字体', density: '密度',
    densityDescription: '选择主题表面的间距。', comfortable: '舒适', compact: '紧凑',
    integrations: '已探测集成', on: '可用', off: '未安装', systemDefault: '系统默认',
    section: 'DeepSeek 主题设置',
    integrationLabels: { search: '搜索', groups: '状态分组', editor: '编辑侧栏', bottom: '底部工作台', browser: '浏览器' },
  } : {
    enabled: 'Enabled', description: 'Apply the DeepSeek workbench layer.', features: 'Features',
    accent: 'Accent', radius: 'Radius', font: 'UI font', density: 'Density',
    densityDescription: 'Choose the spacing of the theme surfaces.', comfortable: 'Comfortable', compact: 'Compact',
    integrations: 'Detected integrations', on: 'available', off: 'not installed', systemDefault: 'System default',
    section: 'DeepSeek theme settings',
    integrationLabels: { search: 'Search', groups: 'Status groups', editor: 'Sidebar editor', bottom: 'Bottom workbench', browser: 'Browser' },
  }
  const integrations = [
    { id: 'search', label: copy.integrationLabels.search, on: host?.search !== undefined },
    { id: 'groups', label: copy.integrationLabels.groups, on: host?.sidebarGroups !== undefined },
    { id: 'editor', label: copy.integrationLabels.editor, on: host?.sidebarPanels !== undefined },
    { id: 'bottom', label: copy.integrationLabels.bottom, on: host?.bottomWorkbench?.getSnapshot().available === true },
    { id: 'browser', label: copy.integrationLabels.browser, on: host?.browserEntry?.available === true },
  ]

  useEffect(() => {
    const body = document.body
    body.setAttribute('data-dsc-density', snapshot.density)
    body.style.setProperty('--dsc-accent', snapshot.accent)
    body.style.setProperty('--dsc-radius', `${snapshot.radius}px`)
    const font = snapshot.font.replace(/[^\p{L}\p{N} ._-]/gu, '').trim()
    if (font === '') body.style.removeProperty('--dsc-font-ui')
    else body.style.setProperty('--dsc-font-ui', `"${font}", var(--dsc-font-ui)`)
    return () => {
      body.removeAttribute('data-dsc-density')
      body.style.removeProperty('--dsc-accent')
      body.style.removeProperty('--dsc-radius')
      body.style.removeProperty('--dsc-font-ui')
    }
  }, [document, snapshot.density, snapshot.accent, snapshot.radius, snapshot.font])

  return (
    <section className="dsc-settings" data-dsc-settings aria-label="DeepClaude settings">
      <div className="dsc-settings-brand">DeepClaude</div>
      <Row id="dsc-enabled" label={copy.enabled} description={copy.description}>
        <Switch
          id="dsc-enabled"
          label={copy.enabled}
          checked={snapshot.enabled}
          onChange={enabled => port.write({ enabled })}
        />
      </Row>
      <div className="dsc-settings-feature-title">{copy.features}</div>
      <div className="dsc-settings-integrations" aria-label={copy.integrations}>
        {integrations.map(item => <span key={item.id} className="dsc-settings-integration" data-active={item.on ? 'true' : 'false'}>{item.label}: {item.on ? copy.on : copy.off}</span>)}
      </div>
      {FEATURE_TOGGLES.map(toggle => (
        <Row key={toggle.id} id={`dsc-feature-${toggle.id}`} label={zh ? toggle.labelZh : toggle.label}>
          <Switch
            id={`dsc-feature-${toggle.id}`}
            label={zh ? toggle.labelZh : toggle.label}
            checked={snapshot.features[toggle.id] !== false}
            onChange={checked => port.write({
              features: { ...snapshot.features, [toggle.id]: checked },
            })}
          />
        </Row>
      ))}
      <Row id="dsc-accent" label={copy.accent}>
        <input className="dsc-settings-input" type="color" aria-label={copy.accent} value={snapshot.accent} onChange={event => port.write({ accent: event.target.value })} />
      </Row>
      <Row id="dsc-radius" label={copy.radius}>
        <input className="dsc-settings-input" type="range" min={0} max={16} step={1} aria-label={copy.radius} value={snapshot.radius} onChange={event => port.write({ radius: Number(event.target.value) })} />
      </Row>
      <Row id="dsc-font" label={copy.font}>
        <input className="dsc-settings-input" type="text" aria-label={copy.font} placeholder={copy.systemDefault} value={snapshot.font} onChange={event => port.write({ font: event.target.value })} />
      </Row>
      <Row id="dsc-density" label={copy.density} description={copy.densityDescription}>
        <SegmentedControl
          id="dsc-density"
          label={copy.density}
          value={snapshot.density}
          options={[
            { value: 'comfortable', label: copy.comfortable },
            { value: 'compact', label: copy.compact },
          ]}
          onChange={density => port.write({ density })}
        />
      </Row>
    </section>
  )
}
