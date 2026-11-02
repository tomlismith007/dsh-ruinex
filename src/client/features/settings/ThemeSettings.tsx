import { useEffect, useSyncExternalStore } from 'react'
import { FEATURE_TOGGLES } from '../../contracts/settings.ts'
import type { SettingsPort } from '../../contracts/settings.ts'
import { Row, SegmentedControl, Switch } from '../../ui/controls.tsx'

export interface ThemeSettingsProps {
  readonly port: SettingsPort
  readonly document: Document
}

export function ThemeSettings({ port, document }: ThemeSettingsProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)

  useEffect(() => {
    document.body.setAttribute('data-dsc-density', snapshot.density)
    return () => {
      document.body.removeAttribute('data-dsc-density')
    }
  }, [document, snapshot.density])

  return (
    <section className="dsc-settings" data-dsc-settings aria-label="DeepSeek theme settings">
      <Row id="dsc-enabled" label="Enabled" description="Apply the DeepSeek workbench layer.">
        <Switch
          id="dsc-enabled"
          label="Enabled"
          checked={snapshot.enabled}
          onChange={enabled => port.write({ enabled })}
        />
      </Row>
      <div className="dsc-settings-feature-title">Features</div>
      {FEATURE_TOGGLES.map(toggle => (
        <Row key={toggle.id} id={`dsc-feature-${toggle.id}`} label={toggle.label}>
          <Switch
            id={`dsc-feature-${toggle.id}`}
            label={toggle.label}
            checked={snapshot.features[toggle.id] !== false}
            onChange={checked => port.write({
              features: { ...snapshot.features, [toggle.id]: checked },
            })}
          />
        </Row>
      ))}
      <Row id="dsc-density" label="Density" description="Choose the spacing of the theme surfaces.">
        <SegmentedControl
          id="dsc-density"
          label="Density"
          value={snapshot.density}
          options={[
            { value: 'comfortable', label: 'Comfortable' },
            { value: 'compact', label: 'Compact' },
          ]}
          onChange={density => port.write({ density })}
        />
      </Row>
    </section>
  )
}
