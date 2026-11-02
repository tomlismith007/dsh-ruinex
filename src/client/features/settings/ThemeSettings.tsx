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
      <Row id="dsc-accent" label="Accent">
        <input className="dsc-settings-input" type="color" aria-label="Accent" value={snapshot.accent} onChange={event => port.write({ accent: event.target.value })} />
      </Row>
      <Row id="dsc-radius" label="Radius">
        <input className="dsc-settings-input" type="range" min={0} max={16} step={1} aria-label="Radius" value={snapshot.radius} onChange={event => port.write({ radius: Number(event.target.value) })} />
      </Row>
      <Row id="dsc-font" label="UI font">
        <input className="dsc-settings-input" type="text" aria-label="UI font" placeholder="System default" value={snapshot.font} onChange={event => port.write({ font: event.target.value })} />
      </Row>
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
