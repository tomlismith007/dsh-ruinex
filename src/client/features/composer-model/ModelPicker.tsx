import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { EffortSlider } from '../../ui/effort/EffortSlider.tsx'
import { themeLanguageOf } from '../../core/locale.ts'
import type { ThemeLanguage } from '../../core/locale.ts'
import type {
  ComposerModelOptionsPort,
  ComposerModelPort,
  ModelCurrentEntry,
  ModelEntry,
  ModelGroup,
  ModelMenuOptionsSnapshot,
} from '../../contracts/composer-model.ts'
import type { ComposerEffortPort } from '../../contracts/composer-effort.ts'
import type { AgentTeamSnapshot, ComposerAgentTeamPort } from '../../contracts/composer-agent-team.ts'
import type { SettingsPort, SettingsSnapshot } from '../../contracts/settings.ts'
import { DEFAULT_MODEL_SETTINGS } from '../../contracts/settings.ts'
import { AgentTeamDialog } from './AgentTeamDialog.tsx'
import { FloatingTooltip } from './FloatingTooltip.tsx'
import { PluginOptionRow } from './PluginOptionRow.tsx'
import { RateBadge } from './RateBadge.tsx'
import { SwappingLabel } from './SwappingLabel.tsx'
import { MODEL_COPY } from './copy.ts'
import { ANONYMOUS_MODEL_MARK } from './brand-assets.ts'
import {
  brandMark,
  currentModelCopy,
  modelBrand,
  modelCopyVersion,
  retainModelCopy,
  subscribeModelCopy,
} from './model-copy.ts'
import { retainRateCatalog } from './rate-data.ts'
import { modelGroupName } from './model-data.ts'
import { visibleModelGroups } from './model-projection.ts'
import { modelComparator } from './model-order.ts'

const NO_AGENT_TEAM_SNAPSHOT: AgentTeamSnapshot = {
  available: false,
  enabled: false,
  disabled: true,
  requiresConfirmation: false,
}

const NO_AGENT_TEAM: ComposerAgentTeamPort = {
  getSnapshot: () => NO_AGENT_TEAM_SNAPSHOT,
  subscribe: () => () => {},
  setEnabled: async () => ({ ok: false, message: '' }),
}

const NO_MODEL_OPTIONS_SNAPSHOT: ModelMenuOptionsSnapshot = {
  sessionId: null,
  entries: [],
}

const NO_MODEL_OPTIONS: ComposerModelOptionsPort = {
  getSnapshot: () => NO_MODEL_OPTIONS_SNAPSHOT,
  subscribe: () => () => {},
}

const NO_SETTINGS: SettingsSnapshot = {
  enabled: true,
  features: {},
  ...DEFAULT_MODEL_SETTINGS,
  accent: '',
  radius: 0,
  font: '',
}

const noSubscribe = () => () => {}
const noSettings = () => NO_SETTINGS
const BODY_MODEL_ATTRIBUTE = 'data-dsc-model'
const EXIT_DURATION_MS = 120
const TOAST_DURATION_MS = 3200

interface ModelPreferences {
  readonly modelHoverOpen: boolean
  readonly modelOrder: SettingsSnapshot['modelOrder']
  readonly modelOrderRows: readonly string[]
  readonly modelRateBadges: boolean
  readonly effortEnabled: boolean
}

interface PickerPosition {
  readonly left: number
  readonly top: number
}

interface DisplayedGroup {
  readonly group: ModelGroup
  readonly label: string
  readonly models: readonly ModelEntry[]
}

export interface ModelPickerProps {
  readonly port: ComposerModelPort
  readonly document: Document
  readonly effort?: ComposerEffortPort
  readonly agentTeam?: ComposerAgentTeamPort
  readonly modelOptions?: ComposerModelOptionsPort
  readonly settings?: SettingsPort
  readonly language?: ThemeLanguage
  readonly disabled?: boolean
  readonly markBody?: boolean
}

function preferencesFrom(settings: SettingsSnapshot): ModelPreferences {
  return {
    modelHoverOpen: settings.modelHoverOpen,
    modelOrder: settings.modelOrder,
    modelOrderRows: settings.modelOrderRows,
    modelRateBadges: settings.modelRateBadges,
    effortEnabled: settings.features['composer-effort'] !== false,
  }
}

function modelOptionId(base: string, group: string, model: string) {
  return `${base}-${encodeURIComponent(group)}-${encodeURIComponent(model)}`
}

function groupListId(base: string, group: string) {
  return `${base}-list-${encodeURIComponent(group)}`
}

function optionButtons(layer: HTMLElement | null) {
  return layer === null ? [] : [...layer.querySelectorAll<HTMLButtonElement>('[data-model-option="true"]')]
}

function ModelRow(props: {
  readonly id: string
  readonly group: ModelGroup
  readonly model: ModelEntry
  readonly selected: boolean
  readonly active: boolean
  readonly language: ThemeLanguage
  readonly copyLoaded: boolean
  readonly showRates: boolean
  readonly disabled: boolean
  readonly onFocus: () => void
  readonly onChoose: () => void
}) {
  const copy = currentModelCopy()
  const brandId = props.copyLoaded ? modelBrand(props.model.id, props.model.name) : null
  const markSvg = brandMark(brandId)
  const rulesLoaded = props.copyLoaded && copy !== null && copy.brandRules.length > 0
  const anonymous = markSvg === null && rulesLoaded
  const displayName = props.model.name || props.model.id
  return (
    <button
      id={props.id}
      type="button"
      className={[
        'dsc-model-row',
        props.selected ? 'dsc-model-row-selected' : '',
        props.active ? 'dsc-model-row-active' : '',
      ].filter(Boolean).join(' ')}
      role="option"
      aria-selected={props.selected}
      tabIndex={0}
      data-model-option="true"
      data-provider={props.group.id}
      data-model={props.model.id}
      data-brand={brandId ?? undefined}
      disabled={props.disabled}
      onFocus={props.onFocus}
      onClick={props.onChoose}
    >
      <span
        className={[
          'dsc-model-mark',
          anonymous ? 'dsc-model-mark-anonymous' : '',
        ].filter(Boolean).join(' ')}
        aria-hidden="true"
        dangerouslySetInnerHTML={
          markSvg !== null
            ? { __html: markSvg }
            : anonymous
              ? { __html: ANONYMOUS_MODEL_MARK }
              : undefined
        }
      />
      <span className="dsc-model-main">
        <span className="dsc-model-name">{displayName}</span>
      </span>
      {props.showRates ? (
        <RateBadge provider={props.group.id} modelId={props.model.id} language={props.language} />
      ) : null}
      <span className="dsc-model-check" aria-hidden="true">
        {props.selected ? (
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8.5l3.2 3.2L13 5" />
          </svg>
        ) : null}
      </span>
    </button>
  )
}

function ProviderGroup(props: {
  readonly base: string
  readonly group: ModelGroup
  readonly label: string
  readonly models: readonly ModelEntry[]
  readonly current: ModelCurrentEntry | null
  readonly collapsed: boolean
  readonly language: ThemeLanguage
  readonly copyLoaded: boolean
  readonly preferences: ModelPreferences
  readonly activeId: string | null
  readonly pending: boolean
  readonly onToggle: () => void
  readonly onActivate: (id: string) => void
  readonly onChoose: (group: ModelGroup, model: ModelEntry, selected: boolean) => void
}) {
  const headingId = `${props.base}-heading-${encodeURIComponent(props.group.id)}`
  const listId = groupListId(props.base, props.group.id)
  const zh = props.language === 'zh'
  return (
    <section
      className="dsc-model-group"
      data-provider-group={props.group.id}
      aria-labelledby={headingId}
    >
      <div className="dsc-model-group-head" data-collapsed={props.collapsed ? 'true' : 'false'}>
        <button
          id={headingId}
          type="button"
          className="dsc-model-group-toggle"
          aria-expanded={!props.collapsed}
          aria-controls={listId}
          title={props.collapsed ? MODEL_COPY[zh ? 'zh' : 'en'].expand : MODEL_COPY[zh ? 'zh' : 'en'].collapse}
          onClick={props.onToggle}
        >
          <span className="dsc-model-rule-name">{props.label}</span>
          <span className="dsc-model-rule-line" aria-hidden="true" />
          <span className="dsc-model-group-meta" aria-hidden="true">
            <span className="dsc-model-group-count">{props.models.length}</span>
            <svg viewBox="0 0 12 12" width="10" height="10">
              <path
                d="M3 4.5 6 7.5l3-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </button>
      </div>
      {props.collapsed ? null : (
        <div
          id={listId}
          className="dsc-model-group-list"
          role="listbox"
          aria-multiselectable="false"
          aria-labelledby={headingId}
        >
          {props.models.map(model => {
            const id = modelOptionId(props.base, props.group.id, model.id)
            const selected = props.current?.group.id === props.group.id && props.current.model.id === model.id
            return (
              <ModelRow
                key={`${props.group.id}:${model.id}`}
                id={id}
                group={props.group}
                model={model}
                selected={selected}
                active={props.activeId === id}
                language={props.language}
                copyLoaded={props.copyLoaded}
                showRates={props.preferences.modelRateBadges}
                disabled={props.pending}
                onFocus={() => props.onActivate(id)}
                onChoose={() => props.onChoose(props.group, model, selected)}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}

export function ModelPicker({
  port,
  document,
  effort,
  agentTeam,
  modelOptions,
  settings,
  language,
  disabled = false,
  markBody = false,
}: ModelPickerProps) {
  const snapshot = useSyncExternalStore(port.subscribe, port.getSnapshot, port.getSnapshot)
  const teamPort = agentTeam ?? NO_AGENT_TEAM
  const team = useSyncExternalStore(teamPort.subscribe, teamPort.getSnapshot, teamPort.getSnapshot)
  const optionsPort = modelOptions ?? NO_MODEL_OPTIONS
  const optionsSnapshot = useSyncExternalStore(
    optionsPort.subscribe,
    optionsPort.getSnapshot,
    optionsPort.getSnapshot,
  )
  const settingsSnapshot = useSyncExternalStore(
    settings === undefined ? noSubscribe : settings.subscribe,
    settings === undefined ? noSettings : settings.getSnapshot,
    settings === undefined ? noSettings : settings.getSnapshot,
  )
  const preferences = preferencesFrom(settingsSnapshot)
  useSyncExternalStore(subscribeModelCopy, modelCopyVersion, modelCopyVersion)
  const copyVersion = modelCopyVersion()
  const copy = currentModelCopy()
  const languageValue = language ?? themeLanguageOf(document)
  const zh = languageValue === 'zh'
  const words = MODEL_COPY[zh ? 'zh' : 'en']
  const base = useId().replace(/:/g, '')
  const popoverId = `${base}-popover`
  const seatRef = useRef<HTMLSpanElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const positionKey = useRef('')
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const exitGhosts = useRef(new Map<HTMLElement, Animation>())
  const selectionEpoch = useRef(0)
  const openedByHover = useRef(false)
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const [focusEdge, setFocusEdge] = useState<'none' | 'first' | 'last'>('none')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [selectionError, setSelectionError] = useState<string | null>(null)
  const [teamPending, setTeamPending] = useState(false)
  const [teamError, setTeamError] = useState<string | null>(null)
  const [teamDialog, setTeamDialog] = useState(false)
  const [teamDialogPending, setTeamDialogPending] = useState(false)
  const [teamDialogError, setTeamDialogError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [cardPosition, setCardPosition] = useState<PickerPosition>({ left: 8, top: 8 })
  const [lastSession, setLastSession] = useState(snapshot.sessionId)

  useEffect(() => {
    return retainModelCopy()
  }, [])

  useEffect(() => {
    port.load?.()
  }, [port])

  useEffect(() => {
    if (!preferences.modelRateBadges) return
    return retainRateCatalog()
  }, [preferences.modelRateBadges])

  const clearTimers = () => {
    if (openTimer.current !== null) clearTimeout(openTimer.current)
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
    openTimer.current = null
    closeTimer.current = null
  }

  const clearExitGhosts = () => {
    for (const [ghost, animation] of exitGhosts.current) {
      animation.cancel()
      ghost.remove()
    }
    exitGhosts.current.clear()
  }

  const showNotice = (message: string) => {
    if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
    setNotice(message)
    noticeTimer.current = setTimeout(() => {
      noticeTimer.current = null
      setNotice(null)
    }, TOAST_DURATION_MS)
  }

  const animateExitCard = (card: HTMLElement | null) => {
    if (card === null || typeof card.animate !== 'function') return
    const reduce = document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    if (reduce || card.getBoundingClientRect().height <= 0) return
    const ghost = card.cloneNode(true) as HTMLElement
    ghost.removeAttribute('id')
    for (const node of ghost.querySelectorAll('[id]')) node.removeAttribute('id')
    ghost.setAttribute('aria-hidden', 'true')
    ghost.setAttribute('data-closing', 'true')
    ghost.style.pointerEvents = 'none'
    ghost.style.zIndex = '2147483645'
    const sourceScroll = card.querySelector<HTMLElement>('.dsc-model-body')
    const ghostScroll = ghost.querySelector<HTMLElement>('.dsc-model-body')
    document.body.appendChild(ghost)
    if (sourceScroll !== null && ghostScroll !== null) ghostScroll.scrollTop = sourceScroll.scrollTop
    const animation = ghost.animate(
      [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(4px)' }],
      { duration: EXIT_DURATION_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    )
    exitGhosts.current.set(ghost, animation)
    animation.onfinish = () => {
      exitGhosts.current.delete(ghost)
      ghost.remove()
    }
  }

  const pointerNear = (element: HTMLElement | null) => {
    if (element === null || pointer.current === null) return false
    const box = element.getBoundingClientRect()
    return pointer.current.x >= box.left - 8
      && pointer.current.x <= box.right + 8
      && pointer.current.y >= box.top - 8
      && pointer.current.y <= box.bottom + 8
  }

  const closeMenu = (returnFocus: boolean) => {
    selectionEpoch.current += 1
    clearTimers()
    animateExitCard(popoverRef.current)
    setOpen(false)
    setCollapsed(new Set())
    setFocusEdge('none')
    setActiveId(null)
    setPendingKey(null)
    setSelectionError(null)
    setTeamError(null)
    setTeamDialog(false)
    openedByHover.current = false
    if (returnFocus) triggerRef.current?.focus()
  }

  const scheduleClose = () => {
    if (openTimer.current !== null) {
      clearTimeout(openTimer.current)
      openTimer.current = null
    }
    if (!open || teamDialog) return
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      if (pointerNear(popoverRef.current)) {
        scheduleClose()
        return
      }
      closeMenu(false)
    }, 150)
  }

  const cancelClose = () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
    if (openTimer.current !== null) clearTimeout(openTimer.current)
    closeTimer.current = null
    openTimer.current = null
  }

  const openMenu = (fromHover: boolean, focus: 'none' | 'first' | 'last') => {
    cancelClose()
    clearExitGhosts()
    openedByHover.current = fromHover
    setOpen(true)
    setFocusEdge(focus)
    setSelectionError(null)
  }

  useEffect(() => {
    if (snapshot.sessionId === lastSession) return
    setLastSession(snapshot.sessionId)
    closeMenu(false)
  }, [snapshot.sessionId, lastSession])

  useEffect(() => {
    if (!open) return
    const onPointerMove = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY }
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      const NodeType = document.defaultView?.Node
      if (NodeType === undefined || !(target instanceof NodeType)) return
      if (seatRef.current?.contains(target) === true || layerRef.current?.contains(target) === true) return
      closeMenu(false)
    }
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target
      const NodeType = document.defaultView?.Node
      if (NodeType === undefined || !(target instanceof NodeType)) return
      if (seatRef.current?.contains(target) === true || layerRef.current?.contains(target) === true) return
      closeMenu(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return
      event.preventDefault()
      closeMenu(true)
    }
    document.addEventListener('pointermove', onPointerMove, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      pointer.current = null
      document.removeEventListener('pointermove', onPointerMove, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [document, open])

  useEffect(() => () => {
    clearTimers()
    clearExitGhosts()
    if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
  }, [])

  const visibleGroups = useMemo(() => visibleModelGroups(snapshot.groups), [snapshot.groups])
  const sortedGroups = useMemo<DisplayedGroup[]>(() => {
    return visibleGroups.map(group => {
      const comparator = modelComparator(preferences.modelOrder, group.id, preferences.modelOrderRows, modelBrand)
      return {
        group,
        label: modelGroupName(group.id, group.name, zh),
        models: group.models.slice().sort(comparator),
      }
    })
  }, [copyVersion, preferences.modelOrder, preferences.modelOrderRows, visibleGroups, zh])

  useEffect(() => {
    if (!open || focusEdge === 'none') return
    const buttons = optionButtons(layerRef.current)
    const target = focusEdge === 'last' ? buttons[buttons.length - 1] : buttons[0]
    target?.focus()
    setFocusEdge('none')
  }, [focusEdge, open])

  const position = () => {
    const anchor = seatRef.current
    const popover = popoverRef.current
    if (anchor === null || popover === null) return
    const view = document.defaultView
    if (view === null) return
    const margin = 8
    const anchorBox = anchor.getBoundingClientRect()
    const width = popover.offsetWidth
    const height = popover.offsetHeight
    const left = Math.max(margin, Math.min(anchorBox.right - width, view.innerWidth - width - margin))
    const above = anchorBox.top - 6 - height
    const top = above >= margin
      ? above
      : Math.max(margin, Math.min(anchorBox.bottom + 6, view.innerHeight - height - margin))
    const nextKey = `${left}:${top}`
    if (positionKey.current === nextKey) return
    positionKey.current = nextKey
    setCardPosition({ left, top })
  }

  useLayoutEffect(() => {
    if (!open) return
    position()
    const view = document.defaultView
    const resume = () => position()
    view?.addEventListener('resize', resume)
    document.addEventListener('scroll', resume, true)
    const Resize = view?.ResizeObserver
    const observer = Resize === undefined ? null : new Resize(resume)
    if (observer !== null && popoverRef.current !== null) observer.observe(popoverRef.current)
    return () => {
      view?.removeEventListener('resize', resume)
      document.removeEventListener('scroll', resume, true)
      observer?.disconnect()
    }
  }, [collapsed, copyVersion, open])

  const choose = async (group: ModelGroup, model: ModelEntry, alreadySelected: boolean) => {
    if (pendingKey !== null) return
    if (alreadySelected) {
      closeMenu(true)
      return
    }
    const epoch = ++selectionEpoch.current
    const key = `${group.id}/${model.id}`
    setPendingKey(key)
    setSelectionError(null)
    try {
      const result = await port.select({ provider: group.id, model: model.id })
      if (epoch !== selectionEpoch.current) return
      if (!result.ok) {
        setSelectionError(`${words.chooseFailed}${result.message}`)
        setPendingKey(null)
        return
      }
      setPendingKey(null)
      closeMenu(true)
    } catch (error) {
      if (epoch !== selectionEpoch.current) return
      setPendingKey(null)
      setSelectionError(`${words.chooseFailed}${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const onSeatHoverOpen = () => {
    if (disabled || !preferences.modelHoverOpen || open || closeTimer.current !== null) return
    openTimer.current = setTimeout(() => {
      openTimer.current = null
      openMenu(true, 'none')
    }, 100)
  }

  const popoverKeyboard = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
    const buttons = optionButtons(layerRef.current)
    if (buttons.length === 0) return
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    let next = at
    if (event.key === 'ArrowDown') next = at < 0 ? 0 : (at + 1) % buttons.length
    else if (event.key === 'ArrowUp') next = at <= 0 ? buttons.length - 1 : at - 1
    else if (event.key === 'Home') next = 0
    else next = buttons.length - 1
    event.preventDefault()
    buttons[next]?.focus()
  }

  const teamChange = async (enabled: boolean) => {
    if (team.disabled || teamPending) return
    setTeamPending(true)
    setTeamError(null)
    try {
      const result = await teamPort.setEnabled(enabled)
      if (!result.ok) setTeamError(result.message)
    } catch (error) {
      setTeamError(error instanceof Error ? error.message : String(error))
    } finally {
      setTeamPending(false)
    }
  }

  const toggleTeam = () => {
    if (team.disabled || teamPending) return
    if (team.enabled && team.requiresConfirmation) {
      closeMenu(false)
      setTeamDialogError(null)
      setTeamDialog(true)
      return
    }
    void teamChange(!team.enabled)
  }

  const confirmTeamOff = async () => {
    if (teamDialogPending) return
    setTeamDialogPending(true)
    setTeamDialogError(null)
    try {
      const result = await teamPort.setEnabled(false)
      if (!result.ok) {
        setTeamDialogError(result.message)
        return
      }
      setTeamDialog(false)
      triggerRef.current?.focus()
    } catch (error) {
      setTeamDialogError(error instanceof Error ? error.message : String(error))
    } finally {
      setTeamDialogPending(false)
    }
  }

  const current = snapshot.currentEntry
  const triggerLabel = current === null ? words.select : current.model.name
  const ariaLabel = current === null
    ? words.select
    : `${zh ? '选择模型，当前' : 'Select model, currently'} ${current.model.name}`
  const showLoading = snapshot.groups.length === 0 && (snapshot.phase === 'idle' || snapshot.phase === 'loading' || snapshot.phase === 'selecting')
  const showError = selectionError ?? snapshot.error
  const optionEntries = optionsSnapshot.entries
  const optionSessionId = optionsSnapshot.sessionId ?? snapshot.sessionId ?? ''
  const showFooter = team.available || optionEntries.length > 0

  useEffect(() => {
    if (!markBody) return
    if (current === null) document.body.removeAttribute(BODY_MODEL_ATTRIBUTE)
    else document.body.setAttribute(BODY_MODEL_ATTRIBUTE, `${current.group.id}/${current.model.id}`)
    return () => {
      document.body.removeAttribute(BODY_MODEL_ATTRIBUTE)
    }
  }, [current, document, markBody])

  return (
    <>
      <span ref={seatRef} className="dsc-model-seat" data-dsc-model-picker>
        <span className="dsc-model-seat-part">
          <button
            ref={triggerRef}
            type="button"
            className="dsc-model-trigger"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={popoverId}
            aria-label={ariaLabel}
            title={current?.model.name ?? words.select}
            disabled={disabled}
            onMouseEnter={onSeatHoverOpen}
            onMouseLeave={scheduleClose}
            onClick={() => {
              if (!open) {
                openMenu(false, 'none')
                return
              }
              if (openedByHover.current) {
                openedByHover.current = false
                return
              }
              closeMenu(true)
            }}
            onKeyDown={event => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                if (!open) openMenu(false, event.key === 'ArrowUp' ? 'last' : 'first')
                else {
                  const buttons = optionButtons(layerRef.current)
                  ;(event.key === 'ArrowDown' ? buttons[0] : buttons[buttons.length - 1])?.focus()
                }
              }
            }}
          >
            <SwappingLabel
              className="dsc-model-trigger-label"
              text={triggerLabel}
              loading={current === null}
            />
          </button>
        </span>
        {effort === undefined || !preferences.effortEnabled ? null : <EffortSlider port={effort} language={languageValue} />}
        {showError === null ? null : <span className="dsc-sr-only" role="alert">{showError}</span>}
      </span>

      {!open ? null : createPortal(
        <div ref={layerRef} className="dsc-model-layer" onKeyDown={popoverKeyboard}>
          <div
            ref={popoverRef}
            id={popoverId}
            className="dsc-model-popover"
            role="dialog"
            aria-label={words.select}
            aria-busy={pendingKey !== null || undefined}
            style={{ left: cardPosition.left, top: cardPosition.top }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
          >
            <div className="dsc-model-body">
              {showError === null ? null : <div className="dsc-model-error" role="alert">{showError}</div>}
              {showLoading ? <div className="dsc-model-status">{words.loading}</div> : null}
              {!showLoading && sortedGroups.length === 0 ? <div className="dsc-model-status">{words.empty}</div> : null}
              {!showLoading ? sortedGroups.map(item => (
                <ProviderGroup
                  key={item.group.id}
                  base={base}
                  group={item.group}
                  label={item.label}
                  models={item.models}
                  current={current}
                  collapsed={collapsed.has(item.group.id)}
                  language={languageValue}
                  copyLoaded={copy !== null}
                  preferences={preferences}
                  activeId={activeId}
                  pending={pendingKey !== null}
                  onToggle={() => {
                    const next = new Set(collapsed)
                    if (next.has(item.group.id)) next.delete(item.group.id)
                    else next.add(item.group.id)
                    setCollapsed(next)
                  }}
                  onActivate={setActiveId}
                  onChoose={(group, model, selected) => void choose(group, model, selected)}
                />
              )) : null}
            </div>
            {showFooter ? (
              <div className="dsc-model-footer">
                {team.available ? (
                  <div
                    className="dsc-model-team"
                    role="group"
                    data-disabled={team.disabled || teamPending || undefined}
                    onClick={toggleTeam}
                  >
                    <span className="dsc-model-team-label">
                      <span>{words.team}</span>
                      <FloatingTooltip label={words.teamDescription} side="top" delayMs={300}>
                        <button
                          type="button"
                          className="dsc-model-team-info"
                          aria-label={words.teamInfo}
                          onClick={event => event.stopPropagation()}
                        >
                          <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="8" cy="8" r="6" />
                            <path d="M8 7.4v3.2" />
                            <circle cx="8" cy="5.2" r="0.45" fill="currentColor" stroke="none" />
                          </svg>
                        </button>
                      </FloatingTooltip>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      className="dsc-model-team-switch"
                      aria-checked={team.enabled}
                      aria-label={words.team}
                      disabled={team.disabled || teamPending}
                      onClick={event => {
                        event.stopPropagation()
                        toggleTeam()
                      }}
                    >
                      <span aria-hidden="true" />
                    </button>
                    {teamError === null ? null : <span className="dsc-model-team-error" role="alert">{teamError}</span>}
                  </div>
                ) : null}
                {optionEntries.map(entry => (
                  <PluginOptionRow
                    key={entry.id}
                    entry={entry}
                    sessionId={optionSessionId}
                    locked={pendingKey !== null}
                    dismiss={() => closeMenu(false)}
                    reportFailure={showNotice}
                    openPane={() => showNotice(words.pluginPaneUnsupported)}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </div>,
        document.body,
      )}

      {notice === null ? null : createPortal(
        <div className="dsc-model-toast" role="status">
          {notice}
        </div>,
        document.body,
      )}

      {teamDialog ? (
        <AgentTeamDialog
          document={document}
          language={languageValue}
          pending={teamDialogPending}
          error={teamDialogError}
          onCancel={() => {
            if (teamDialogPending) return
            setTeamDialog(false)
            triggerRef.current?.focus()
          }}
          onConfirm={() => void confirmTeamOff()}
        />
      ) : null}
    </>
  )
}
