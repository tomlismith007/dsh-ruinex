import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { ThemeLanguage } from '../../core/locale.ts'

export interface AgentTeamDialogProps {
  readonly document: Document
  readonly language: ThemeLanguage
  readonly pending: boolean
  readonly error: string | null
  readonly onCancel: () => void
  readonly onConfirm: () => void
}

export function AgentTeamDialog({ document, language, pending, error, onCancel, onConfirm }: AgentTeamDialogProps) {
  const cancel = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLElement>(null)
  const zh = language === 'zh'
  useEffect(() => {
    cancel.current?.focus()
  }, [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !pending) {
        event.preventDefault()
        onCancel()
        return
      }
      if (event.key !== 'Tab' || dialog.current === null) return
      const focusable = [...dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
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
  }, [document, onCancel, pending])
  return createPortal(
    <div
      className="dsc-model-dialog-backdrop"
      onPointerDown={event => {
        if (event.target === event.currentTarget && !pending) onCancel()
      }}
    >
      <section
        ref={dialog}
        className="dsc-model-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dsc-model-dialog-title"
        aria-describedby="dsc-model-dialog-desc"
      >
        <h2 id="dsc-model-dialog-title">
          {zh ? '确认停用智能体团队协作？' : 'Disable agent teamwork?'}
        </h2>
        <p id="dsc-model-dialog-desc">
          {zh
            ? '对话过程中停用智能体团队协作，将停止共享任务工具和团队协调指令。'
            : 'Disabling agent teamwork during a conversation stops shared task tools and team coordination.'}
        </p>
        <p>
          {zh
            ? '停用后可能影响缓存复用、增加后续 token 用量与开销，并影响当前任务的协作效果。'
            : 'This may affect cache reuse, increase later token use and cost, and change collaboration on the current task.'}
        </p>
        {error === null ? null : <p className="dsc-model-dialog-error" role="alert">{error}</p>}
        <div className="dsc-model-dialog-actions">
          <button ref={cancel} type="button" disabled={pending} onClick={onCancel}>
            {zh ? '取消' : 'Cancel'}
          </button>
          <button type="button" className="dsc-model-dialog-primary" disabled={pending} onClick={onConfirm}>
            {pending ? (zh ? '停用中…' : 'Disabling…') : (zh ? '确认停用' : 'Disable')}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  )
}
