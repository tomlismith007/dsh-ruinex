import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { ComposerModelPort } from '../../contracts/composer-model.ts'
import type { ComposerEffortPort } from '../../contracts/composer-effort.ts'
import type { ComposerAgentTeamPort } from '../../contracts/composer-agent-team.ts'
import type { ThemeLanguage } from '../../core/locale.ts'
import { EffortSlider } from '../../ui/effort/EffortSlider.tsx'
import { usePopover } from '../../ui/use-popover.ts'

export interface ModelPickerProps {
  readonly port: ComposerModelPort
  readonly language: ThemeLanguage
  readonly effort?: ComposerEffortPort
  readonly agentTeam?: ComposerAgentTeamPort
}

const NO_AGENT_TEAM_SNAPSHOT = {
  available: false,
  enabled: false,
  disabled: true,
  requiresConfirmation: false,
} as const

const NO_AGENT_TEAM: ComposerAgentTeamPort = {
  getSnapshot: () => NO_AGENT_TEAM_SNAPSHOT,
  subscribe: () => () => {},
  setEnabled: async () => ({ ok: false, message: '' }),
}

function shortModelName(name: string): string {
  const trimmed = name.trim()
  if (trimmed === '') return ''
  const providerSuffix = trimmed.search(/\s+[·•]\s+/u)
  if (providerSuffix > 0) return trimmed.slice(0, providerSuffix)
  const slash = trimmed.lastIndexOf('/')
  return slash >= 0 && slash < trimmed.length - 1 ? trimmed.slice(slash + 1) : trimmed
}

function compactModelName(name: string): string {
  const short = shortModelName(name)
  const parts = short.split(/\s+/u).filter(Boolean)
  return parts.length >= 3 && parts[0]!.length > 4
    ? parts.slice(1).join(' ')
    : short
}

export function ModelPicker({ port, language, effort, agentTeam }: ModelPickerProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const teamPort = agentTeam ?? NO_AGENT_TEAM
  const team = useSyncExternalStore(teamPort.subscribe, teamPort.getSnapshot, teamPort.getSnapshot)
  const { open, setOpen, root, trigger: button } = usePopover()
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const [teamPending, setTeamPending] = useState(false)
  const [teamConfirm, setTeamConfirm] = useState(false)
  const [teamError, setTeamError] = useState<string | null>(null)
  const search = useRef<HTMLInputElement>(null)
  const zh = language === 'zh'

  useEffect(() => {
    if (open) search.current?.focus()
    else {
      setTeamConfirm(false)
      setTeamError(null)
    }
  }, [open])

  const needle = query.trim().toLocaleLowerCase()
  const providers = snapshot.providers.map(provider => ({
    ...provider,
    models: provider.models.filter(model => needle === ''
      || model.name.toLocaleLowerCase().includes(needle)
      || provider.name.toLocaleLowerCase().includes(needle)),
  })).filter(provider => provider.models.length > 0)
  const visible = providers.flatMap(provider => (
    needle !== '' || !collapsed.has(provider.id) ? provider.models : []
  ))

  const chooseFirst = () => {
    const first = visible[0]
    if (first === undefined) return
    port.select(first)
    setOpen(false)
    button.current?.focus()
  }

  const focusRow = (position: 'first' | 'last') => {
    const rows = [...(root.current?.querySelectorAll<HTMLButtonElement>('.dsc-model-row') ?? [])]
    const target = position === 'first' ? rows[0] : rows[rows.length - 1]
    target?.focus()
  }

  const onSearchKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      chooseFirst()
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    focusRow(event.key === 'ArrowDown' ? 'first' : 'last')
  }

  const toggleProvider = (id: string) => {
    const next = new Set(collapsed)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setCollapsed(next)
  }

  const writeTeam = (enabled: boolean) => {
    if (team.disabled || teamPending) return
    setTeamPending(true)
    setTeamError(null)
    void teamPort.setEnabled(enabled).then(result => {
      if (!result.ok) setTeamError(result.message)
      setTeamConfirm(false)
    }, (error: unknown) => {
      setTeamError(error instanceof Error ? error.message : String(error))
    }).finally(() => { setTeamPending(false) })
  }

  const toggleTeam = () => {
    if (team.enabled && team.requiresConfirmation) {
      setTeamConfirm(true)
      return
    }
    writeTeam(!team.enabled)
  }

  return (
    <>
      <span ref={root} className="dsc-model-picker" data-dsc-model-picker>
        <button
          ref={button}
          type="button"
          className="dsc-model-trigger"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={snapshot.selected === null
            ? (zh ? '选择模型' : 'Select model')
            : `${zh ? '模型' : 'Model'}: ${snapshot.selected.name}`}
          title={snapshot.selected?.name ?? (zh ? '模型' : 'Model')}
          onClick={() => setOpen(value => !value)}
        >
          <span className="dsc-model-label">
            {snapshot.selected === null
              ? (zh ? '模型' : 'Model')
              : shortModelName(snapshot.selected.name)}
          </span>
          <span className="dsc-model-label-compact" aria-hidden="true">
            {snapshot.selected === null
              ? (zh ? '模型' : 'Model')
              : compactModelName(snapshot.selected.name)}
          </span>
        </button>
        {open ? (
          <div className="dsc-model-popover" role="dialog" aria-label={zh ? '选择模型' : 'Model picker'}>
            <input
              ref={search}
              className="dsc-model-search"
              placeholder={zh ? '搜索模型' : 'Search models'}
              aria-label={zh ? '搜索模型' : 'Search models'}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={onSearchKey}
            />
            <div className="dsc-model-scroll">
              {providers.length === 0 ? <div className="dsc-model-empty">{zh ? '暂无模型' : 'No models'}</div> : providers.map(provider => {
                const expanded = needle !== '' || !collapsed.has(provider.id)
                return (
                  <div className="dsc-model-provider" key={provider.id}>
                    <button
                      type="button"
                      className="dsc-model-provider-name"
                      aria-expanded={expanded}
                      onClick={() => toggleProvider(provider.id)}
                    >
                      {provider.name}
                    </button>
                    {expanded ? provider.models.map(model => (
                      <button
                        key={`${provider.id}:${model.id}`}
                        type="button"
                        className="dsc-model-row"
                        data-icon={model.icon ?? model.name.charAt(0).toUpperCase()}
                        data-provider={provider.id}
                        aria-pressed={snapshot.selected?.id === model.id && snapshot.selected?.provider === provider.id}
                        title={model.name}
                        onClick={() => {
                          port.select(model)
                          setOpen(false)
                          button.current?.focus()
                        }}
                      >
                        <span className="dsc-model-name">{model.name}</span>
                        <span className="dsc-model-check" aria-hidden="true" />
                      </button>
                    )) : null}
                  </div>
                )
              })}
            </div>
            {team.available ? (
              <div className="dsc-model-host-options">
                {teamConfirm ? (
                  <div className="dsc-agent-team-confirm" role="group" aria-label={zh ? '停用智能体团队协作' : 'Disable agent teamwork'}>
                    <div className="dsc-agent-team-confirm-copy">
                      <strong>{zh ? '确认停用智能体团队协作？' : 'Disable agent teamwork?'}</strong>
                      <span>{zh
                        ? '对话过程中停用后，将停止共享任务工具和团队协调指令。'
                        : 'Disabling during a conversation stops shared task tools and team coordination.'}</span>
                    </div>
                    <div className="dsc-agent-team-actions">
                      <button type="button" onClick={() => setTeamConfirm(false)}>
                        {zh ? '取消' : 'Cancel'}
                      </button>
                      <button type="button" className="dsc-agent-team-danger" onClick={() => writeTeam(false)}>
                        {zh ? '停用' : 'Disable'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="dsc-agent-team-row">
                    <span className="dsc-agent-team-label">
                      {zh ? '启用智能体团队协作' : 'Enable agent teamwork'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      className="dsc-agent-team-switch"
                      aria-checked={team.enabled}
                      aria-label={zh ? '启用智能体团队协作' : 'Enable agent teamwork'}
                      disabled={team.disabled || teamPending}
                      onClick={toggleTeam}
                    >
                      <span aria-hidden="true" />
                    </button>
                  </div>
                )}
                {teamError === null ? null : <div className="dsc-agent-team-error" role="alert">{teamError}</div>}
              </div>
            ) : null}
          </div>
        ) : null}
      </span>
      {effort === undefined ? null : <EffortSlider port={effort} language={language} />}
    </>
  )
}
