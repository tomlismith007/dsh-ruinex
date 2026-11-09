import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { FEATURE_GROUPS, FEATURE_TOGGLES } from '../../contracts/settings.ts'
import { observeThemeLanguage } from '../../core/locale.ts'
import { DRAFT_MEMORY_CLEARED_EVENT } from '../../../shared/constants.ts'
import type { HostServices } from '../../contracts/host.ts'
import type { SettingsPort, SettingsSnapshot } from '../../contracts/settings.ts'
import { Row, SegmentedControl, Toggle } from '../../ui/controls.tsx'
import { clearDraftMemory } from '../composer-memory/store.ts'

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
    enabled: '启用', description: '应用 DeepSeek 工作台外观。',
    enabledCount: '已开启', appearance: '界面',
    density: '密度',
    densityDescription: '选择主题表面的间距。', comfortable: '舒适', compact: '紧凑',
    integrations: '已探测集成', on: '可用', off: '未安装',
    section: 'DeepSeek 主题设置',
    draftMemory: '已记住的草稿', draftMemoryDescription: '草稿记忆只保存在此设备；清除后无法恢复。',
    clearDrafts: '清除', draftsCleared: '已清除', draftsFailed: '清除失败，请重试',
    saveFailed: '保存失败，已还原为上次生效的值。',
    integrationLabels: { search: '搜索', groups: '状态分组', editor: '编辑侧栏', bottom: '底部工作台', browser: '浏览器' },
  } : {
    enabled: 'Enabled', description: 'Apply the DeepSeek workbench layer.',
    enabledCount: 'on', appearance: 'Appearance',
    density: 'Density',
    densityDescription: 'Choose the spacing of the theme surfaces.', comfortable: 'Comfortable', compact: 'Compact',
    integrations: 'Detected integrations', on: 'available', off: 'not installed',
    section: 'DeepSeek theme settings',
    draftMemory: 'Remembered drafts', draftMemoryDescription: 'Draft memory stays on this device; clearing cannot be undone.',
    clearDrafts: 'Clear', draftsCleared: 'Cleared', draftsFailed: 'Clear failed; try again',
    saveFailed: 'Save failed; the last applied value is still in effect.',
    integrationLabels: { search: 'Search', groups: 'Status groups', editor: 'Sidebar editor', bottom: 'Bottom workbench', browser: 'Browser' },
  }
  const integrations = [
    { id: 'search', label: copy.integrationLabels.search, on: host?.search !== undefined },
    { id: 'groups', label: copy.integrationLabels.groups, on: host?.sidebarGroups !== undefined },
    { id: 'editor', label: copy.integrationLabels.editor, on: host?.sidebarPanels !== undefined },
    { id: 'bottom', label: copy.integrationLabels.bottom, on: host?.bottomWorkbench?.getSnapshot().available === true },
    { id: 'browser', label: copy.integrationLabels.browser, on: host?.browserEntry?.available === true },
  ]
  const groups = FEATURE_GROUPS.map(group => {
    const toggles = FEATURE_TOGGLES.filter(toggle => toggle.group === group.id)
    return {
      group,
      toggles,
      enabled: toggles.filter(toggle => snapshot.features[toggle.id] !== false).length,
    }
  })
  const [cleared, setCleared] = useState(false)
  const [clearError, setClearError] = useState(false)
  const [saveError, setSaveError] = useState(false)

  useEffect(() => {
    if (!cleared) return
    const timer = window.setTimeout(() => setCleared(false), 2000)
    return () => window.clearTimeout(timer)
  }, [cleared])

  const persist = (patch: Partial<SettingsSnapshot>) => {
    setSaveError(false)
    void port.write(patch).then(
      ok => { if (!ok) setSaveError(true) },
      () => setSaveError(true),
    )
  }

  const clearDrafts = async () => {
    setClearError(false)
    try {
      await clearDraftMemory(document.defaultView?.indexedDB)
      document.dispatchEvent(new CustomEvent(DRAFT_MEMORY_CLEARED_EVENT))
      setCleared(true)
    } catch {
      setClearError(true)
    }
  }

  return (
    <section className="dsc-settings" data-dsc-settings aria-label={copy.section}>
      <header className="dsc-settings-header">
        <div className="dsc-settings-brand">DeepClaude</div>
        <div className="dsc-settings-hero" data-on={snapshot.enabled ? 'true' : 'false'}>
          <div className="dsc-settings-hero-top">
            <div className="dsc-settings-copy">
              <div className="dsc-settings-hero-title">{copy.enabled}</div>
              <div className="dsc-settings-hero-description">{copy.description}</div>
            </div>
            <Toggle
              id="dsc-enabled"
              label={copy.enabled}
              checked={snapshot.enabled}
              onChange={enabled => persist({ enabled })}
            />
          </div>
          <div className="dsc-settings-integrations" aria-label={copy.integrations}>
            {integrations.map(item => (
              <span key={item.id} className="dsc-settings-integration" data-active={item.on ? 'true' : 'false'}>
                {item.label} {item.on ? copy.on : copy.off}
              </span>
            ))}
          </div>
        </div>
      </header>
      <div className="dsc-settings-body">
        {saveError ? <div className="dsc-settings-error" role="alert">{copy.saveFailed}</div> : null}
        {groups.map(({ group, toggles, enabled }) => (
          <div className="dsc-settings-group" key={group.id}>
            <div className="dsc-settings-group-head">
              <div className="dsc-settings-group-title">{zh ? group.labelZh : group.label}</div>
              <div className="dsc-settings-group-count">{enabled} / {toggles.length} {copy.enabledCount}</div>
            </div>
            <div className="dsc-settings-card">
              {toggles.map(toggle => {
                const label = zh ? toggle.labelZh : toggle.label
                return (
                  <Row key={toggle.id} id={`dsc-feature-${toggle.id}`} label={label}>
                    <Toggle
                      id={`dsc-feature-${toggle.id}`}
                      label={label}
                      checked={snapshot.features[toggle.id] !== false}
                      onChange={checked => persist({
                        features: { ...snapshot.features, [toggle.id]: checked },
                      })}
                    />
                  </Row>
                )
              })}
              {group.id === 'data' ? (
                <Row id="dsc-clear-drafts" label={copy.draftMemory} description={copy.draftMemoryDescription}>
                  <button
                    type="button"
                    className="dsc-settings-button"
                    id="dsc-clear-drafts"
                    onClick={() => void clearDrafts()}
                  >
                    {clearError ? copy.draftsFailed : cleared ? copy.draftsCleared : copy.clearDrafts}
                  </button>
                </Row>
              ) : null}
            </div>
          </div>
        ))}
        <div className="dsc-settings-group">
          <div className="dsc-settings-group-head">
            <div className="dsc-settings-group-title">{copy.appearance}</div>
          </div>
          <div className="dsc-settings-card">
            <Row id="dsc-density" label={copy.density} description={copy.densityDescription}>
              <SegmentedControl
                id="dsc-density"
                label={copy.density}
                value={snapshot.density}
                options={[
                  { value: 'comfortable', label: copy.comfortable },
                  { value: 'compact', label: copy.compact },
                ]}
                onChange={density => persist({ density })}
              />
            </Row>
          </div>
        </div>
      </div>
    </section>
  )
}
