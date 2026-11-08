import { useEffect, useId, useRef, useSyncExternalStore } from 'react'
import type { ThemeLanguage } from '../../core/locale.ts'
import type { SidebarPanel, SidebarPanelsPort } from '../../contracts/sidebar-panels.ts'

export interface EditorState {
  isOpen(): boolean
  subscribe(listener: () => void): () => void
}

export interface SidebarEditorProps {
  readonly state: EditorState
  readonly port: SidebarPanelsPort
  readonly glyph: (panel: SidebarPanel) => Element | null
  readonly language: ThemeLanguage
  readonly onClose: () => void
}

function PanelGlyph({ glyph }: { readonly glyph: Element | null }) {
  const seat = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const node = seat.current
    if (node === null) return
    node.replaceChildren()
    if (glyph !== null) node.append(glyph.cloneNode(true))
    return () => node.replaceChildren()
  }, [glyph])
  return <span className="dsc-editor-glyph" ref={seat} aria-hidden="true" />
}

export function SidebarEditor({ state, port, glyph, language, onClose }: SidebarEditorProps) {
  const open = useSyncExternalStore(state.subscribe, state.isOpen, state.isOpen)
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const dialog = useRef<HTMLDivElement>(null)
  const title = useId()

  useEffect(() => {
    if (!open) return
    dialog.current?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = [...(dialog.current?.querySelectorAll<HTMLElement>('button, input') ?? [])]
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (first === undefined || last === undefined) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="dsc-editor-overlay" data-dsc-sidebar-editor>
      <div
        ref={dialog}
        className="dsc-editor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
      >
        <div className="dsc-editor-head">
          <span id={title}>{language === 'zh' ? '编辑侧栏' : 'Edit sidebar'}</span>
          <button type="button" className="dsc-editor-done" onClick={onClose}>{language === 'zh' ? '完成' : 'Done'}</button>
        </div>
        <ul className="dsc-editor-list">
          {snapshot.panels.map(panel => (
            <li key={panel.id}>
              <label className="dsc-editor-row">
                <input
                  type="checkbox"
                  checked={!snapshot.hidden.has(panel.id)}
                  onChange={event => port.setHidden(panel.id, !event.currentTarget.checked)}
                />
                <PanelGlyph glyph={glyph(panel)} />
                <span className="dsc-editor-label">{panel.label}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
