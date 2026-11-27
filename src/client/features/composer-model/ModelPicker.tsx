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
import { SearchField } from './SearchField.tsx'
import type { SearchFieldHandle } from './SearchField.tsx'
import { SwappingLabel } from './SwappingLabel.tsx'
import { MODEL_COPY } from './copy.ts'
import { ANONYMOUS_MODEL_MARK } from './brand-assets.ts'
import {
  currentModelCopy,
  retainModelCopy,
  modelBrand,
  brandMatch,
  modelCopyVersion,
  modelDescription,
  subscribeModelCopy,
} from './model-copy.ts'
import { retainRateCatalog } from './rate-data.ts'
import { modelGroupName, releaseTag } from './model-data.ts'
import { currentOutside, levelOneSections, matchesModel, remainingGroups } from './model-projection.ts'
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

type Level = 'closed' | 'primary' | 'catalog'

interface ModelPreferences {
  readonly modelHoverOpen: boolean
  readonly quickProviders: readonly string[]
  readonly modelOrder: SettingsSnapshot['modelOrder']
  readonly modelOrderRows: readonly string[]
  readonly modelDescriptions: boolean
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
    quickProviders: settings.quickProviders,
    modelOrder: settings.modelOrder,
    modelOrderRows: settings.modelOrderRows,
    modelDescriptions: settings.modelDescriptions,
    modelRateBadges: settings.modelRateBadges,
    effortEnabled: settings.features['composer-effort'] !== false,
  }
}

function BrandedName({
  name,
  brand,
  anonymous = false,
}: {
  readonly name: string
  readonly brand: ReturnType<typeof brandMatch>
  readonly anonymous?: boolean
}) {
  if (brand === null) {
    if (!anonymous) return <span className="dsc-model-name">{name}</span>
    return (
      <span className="dsc-model-name" aria-label={name}>
        <span aria-hidden="true">
          <span
            className="dsc-model-combine dsc-model-anonymous"
            dangerouslySetInnerHTML={{ __html: ANONYMOUS_MODEL_MARK }}
          />
          {name}
        </span>
      </span>
    )
  }
  const head = brand.at < 0 ? '' : name.slice(0, brand.at)
  const tail = brand.at < 0
    ? name
    : name.slice(brand.at + brand.word.length).replace(/^[\s\-–—]+/u, '')
  return (
    <span className="dsc-model-name" aria-label={name}>
      <span aria-hidden="true">
        {head}
        <span className="dsc-model-combine" dangerouslySetInnerHTML={{ __html: brand.svg }} />
        {tail}
      </span>
    </span>
  )
}

function modelOptionId(base: string, level: Level, group: string, model: string) {
  return `${base}-${level}-${encodeURIComponent(group)}-${encodeURIComponent(model)}`
}

function groupListId(base: string, level: Level, group: string) {
  return `${base}-${level}-list-${encodeURIComponent(group)}`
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
  readonly showDescription: boolean
  readonly showRates: boolean
  readonly tabIndex: number
  readonly disabled: boolean
  readonly onFocus: () => void
  readonly onChoose: () => void
}) {
  const copy = currentModelCopy()
  const brandId = props.copyLoaded ? modelBrand(props.model.id, props.model.name) : null
  const brand = brandId === null ? null : brandMatch(brandId, props.model.name || props.model.id)
  const tag = releaseTag(props.group.id, props.model)
  // Once the copy index's brand table arrives, unclaimed models drop their
  // subtitle so a name-only row never pairs with a stray catalog sentence.
  const rulesLoaded = props.copyLoaded && copy !== null && copy.brandRules.length > 0
  const describes = !rulesLoaded || brandId !== null
  const anonymous = rulesLoaded && brand === null
  const description = props.showDescription && describes
    ? modelDescription(copy, props.group.id, props.model, props.language)
    : ''
  return (
    <button
      id={props.id}
      type="button"
      className={[
        'dsc-model-row',
        props.selected ? 'dsc-model-row-selected' : '',
        props.active ? 'dsc-model-row-active' : '',
        description === '' ? '' : 'dsc-model-row-described',
      ].filter(Boolean).join(' ')}
      role="option"
      aria-selected={props.selected}
      tabIndex={props.tabIndex}
      data-model-option="true"
      data-provider={props.group.id}
      data-model={props.model.id}
      data-brand={brandId ?? undefined}
      disabled={props.disabled}
      onFocus={props.onFocus}
      onClick={props.onChoose}
    >
      <span className="dsc-model-copy">
        <span className="dsc-model-line">
          <BrandedName name={props.model.name || props.model.id} brand={brand} anonymous={anonymous} />
          {tag === null ? null : <span className="dsc-model-tag">{tag}</span>}
        </span>
        {description === '' ? null : <span className="dsc-model-desc">{description}</span>}
      </span>
      {props.showRates ? (
        <RateBadge provider={props.group.id} modelId={props.model.id} language={props.language} />
      ) : null}
      <span className="dsc-model-check" aria-hidden="true">
        {props.selected ? (
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8.5l3.2 3.2L13 5" />
          </svg>
        ) : null}
      </span>
    </button>
  )
}

function ProviderGroup(props: {
  readonly base: string
  readonly level: Level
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
  readonly showRule?: boolean
  readonly onToggle: () => void
  readonly onActivate: (id: string) => void
  readonly onChoose: (group: ModelGroup, model: ModelEntry) => void
}) {
  const headingId = `${props.base}-heading-${encodeURIComponent(props.group.id)}`
  const listId = groupListId(props.base, props.level, props.group.id)
  const zh = props.language === 'zh'
  return (
    <section
      className="dsc-model-group"
      data-provider-group={props.group.id}
      aria-labelledby={props.label === '' ? undefined : headingId}
    >
      {props.label === '' ? (
        props.showRule === false ? null : <div className="dsc-model-rule" role="separator" />
      ) : (
        <div className="dsc-model-rule dsc-model-rule-titled">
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
            <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true">
              <path
                d="M2 3l2 2 2-2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      )}
      {props.collapsed ? null : (
        <div
          id={listId}
          className="dsc-model-group-list"
          role="listbox"
          aria-multiselectable="false"
          aria-labelledby={props.label === '' ? undefined : headingId}
          aria-label={props.label === '' ? props.group.name : undefined}
        >
          {props.models.map(model => {
            const id = modelOptionId(props.base, props.level, props.group.id, model.id)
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
                showDescription={props.level === 'primary' && props.preferences.modelDescriptions}
                showRates={props.preferences.modelRateBadges}
                tabIndex={props.level === 'primary' ? 0 : -1}
                disabled={props.pending}
                onFocus={() => props.onActivate(id)}
                onChoose={() => props.onChoose(props.group, model)}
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
  const primaryId = `${base}-primary`
  const catalogId = `${base}-catalog`
  const searchId = `${base}-search`
  const seatRef = useRef<HTMLSpanElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLDivElement>(null)
  const catalogRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<SearchFieldHandle>(null)
  const positionKey = useRef('')
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const cardSizes = useRef<{ primary: number | null; catalog: number | null }>({
    primary: null,
    catalog: null,
  })
  const heightAnimations = useRef(new Map<HTMLElement, Animation>())
  const exitGhosts = useRef(new Map<HTMLElement, Animation>())
  const resizeOnCommit = useRef(false)
  const selectionEpoch = useRef(0)
  const openedByHover = useRef(false)
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const subCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [level, setLevel] = useState<Level>('closed')
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const [focusMode, setFocusMode] = useState<'none' | 'search' | 'first'>('none')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [selectionError, setSelectionError] = useState<string | null>(null)
  const [teamPending, setTeamPending] = useState(false)
  const [teamError, setTeamError] = useState<string | null>(null)
  const [teamDialog, setTeamDialog] = useState(false)
  const [teamDialogPending, setTeamDialogPending] = useState(false)
  const [teamDialogError, setTeamDialogError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [positions, setPositions] = useState<{ primary: PickerPosition, catalog: PickerPosition | null }>({
    primary: { left: 8, top: 8 },
    catalog: null,
  })
  const [lastSession, setLastSession] = useState(snapshot.sessionId)
  const menuState = useRef({ level, query })
  menuState.current = { level, query }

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
    if (subCloseTimer.current !== null) clearTimeout(subCloseTimer.current)
    openTimer.current = null
    closeTimer.current = null
    subCloseTimer.current = null
  }

  const clearHeightAnimations = () => {
    for (const animation of heightAnimations.current.values()) animation.cancel()
    heightAnimations.current.clear()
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
    const sourceScroll = card.querySelector<HTMLElement>('.dsc-model-body, .dsc-model-scroll')
    const ghostScroll = ghost.querySelector<HTMLElement>('.dsc-model-body, .dsc-model-scroll')
    document.body.appendChild(ghost)
    if (sourceScroll !== null && ghostScroll !== null) ghostScroll.scrollTop = sourceScroll.scrollTop
    const animation = ghost.animate(
      [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.99)' }],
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

  const resizeThrough = (
    element: HTMLElement | null,
    previous: number | null,
  ): number | null => {
    if (element === null) return null
    const running = heightAnimations.current.get(element)
    const wasAnimating = running?.playState === 'running'
    const from = wasAnimating ? element.getBoundingClientRect().height : previous
    running?.cancel()
    heightAnimations.current.delete(element)
    const to = element.getBoundingClientRect().height
    if (from === null || Math.abs(to - from) < 1 || typeof element.animate !== 'function') return to
    const reduce = document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    if (reduce) return to
    const animation = element.animate(
      [{ height: `${from}px` }, { height: `${to}px` }],
      { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
    heightAnimations.current.set(element, animation)
    animation.onfinish = () => {
      if (heightAnimations.current.get(element) === animation) heightAnimations.current.delete(element)
    }
    return to
  }

  const closeMenu = (returnFocus: boolean) => {
    selectionEpoch.current += 1
    clearTimers()
    clearHeightAnimations()
    animateExitCard(primaryRef.current)
    animateExitCard(catalogRef.current)
    cardSizes.current = { primary: null, catalog: null }
    resizeOnCommit.current = false
    setLevel('closed')
    setQuery('')
    setCollapsed(new Set())
    setFocusMode('none')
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
    if (level === 'closed' || teamDialog) return
    const searchInput = searchRef.current?.input ?? null
    if (searchInput !== null && document.activeElement === searchInput) return
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      if (pointerNear(primaryRef.current) || pointerNear(catalogRef.current)) {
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
    if (subCloseTimer.current !== null) clearTimeout(subCloseTimer.current)
    subCloseTimer.current = null
  }

  const openPrimary = (fromHover: boolean, focus: 'none' | 'first') => {
    cancelClose()
    clearExitGhosts()
    openedByHover.current = fromHover
    setLevel('primary')
    setFocusMode(focus)
    setSelectionError(null)
  }

  const openCatalog = (focusSearch: boolean, initialQuery?: string) => {
    cancelClose()
    clearExitGhosts()
    openedByHover.current = false
    setLevel('catalog')
    setQuery(initialQuery ?? '')
    setFocusMode(focusSearch ? 'search' : 'none')
    setSelectionError(null)
  }

  useEffect(() => {
    if (snapshot.sessionId === lastSession) return
    setLastSession(snapshot.sessionId)
    closeMenu(false)
  }, [snapshot.sessionId, lastSession])

  useEffect(() => {
    if (level === 'closed') return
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
      const current = menuState.current
      if (current.level === 'catalog' && current.query !== '') {
        event.preventDefault()
        searchRef.current?.clearWithDissolve()
        searchRef.current?.focus()
        return
      }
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
  }, [document, level, query])

  useEffect(() => () => {
    clearTimers()
    clearHeightAnimations()
    clearExitGhosts()
    if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
  }, [])

  const groups = snapshot.groups
  const levelOne = useMemo(
    () => levelOneSections(groups, preferences.quickProviders),
    [groups, preferences.quickProviders],
  )
  const remaining = useMemo(() => remainingGroups(groups, levelOne), [groups, levelOne])
  const outside = useMemo(() => currentOutside(snapshot, levelOne), [levelOne, snapshot])
  const sortedGroups = useMemo(() => {
    const order = (group: ModelGroup) => {
      const groupComparator = modelComparator(preferences.modelOrder, group.id, preferences.modelOrderRows, modelBrand)
      return group.models.slice().sort(groupComparator)
    }
    return levelOne.map(group => ({
      group,
      label: group.id === 'deepseek-official' ? '' : modelGroupName(group.id, group.name, zh),
      models: order(group),
    }))
  }, [copyVersion, levelOne, preferences.modelOrder, preferences.modelOrderRows, zh])

  const needle = query.trim().toLocaleLowerCase()
  const catalogDisplay = useMemo(() => {
    const source = level === 'catalog' && needle === '' && remaining.length === 0 ? groups : remaining
    const selected = level === 'catalog' && needle !== '' ? groups : source
    return selected.flatMap(group => {
      const models = group.models
        .slice()
        .sort(modelComparator(preferences.modelOrder, group.id, preferences.modelOrderRows, modelBrand))
        .filter(model => matchesModel(group, model, needle))
      return models.length === 0 ? [] : [{
        group,
        label: modelGroupName(group.id, group.name, zh),
        models,
      }]
    })
  }, [copyVersion, groups, level, needle, preferences.modelOrder, preferences.modelOrderRows, remaining, zh])

  const catalogOptions = useMemo(() => catalogDisplay.flatMap(group => group.models.map(model => ({
    id: modelOptionId(base, 'catalog', group.group.id, model.id),
    group: group.group,
    model,
  }))), [base, catalogDisplay])

  useEffect(() => {
    if (level !== 'catalog') return
    const first = catalogOptions[0]?.id ?? null
    setActiveId(current => current !== null && catalogOptions.some(option => option.id === current) ? current : first)
  }, [catalogOptions, level, needle])

  useEffect(() => {
    if (level !== 'catalog' || activeId === null || document.activeElement !== searchRef.current?.input) return
    const option = document.getElementById(activeId)
    option?.scrollIntoView?.({ block: 'nearest' })
  }, [activeId, document, level])

  useEffect(() => {
    if (focusMode === 'none') return
    if (focusMode === 'search') searchRef.current?.focus()
    else optionButtons(layerRef.current)[0]?.focus()
    setFocusMode('none')
  }, [focusMode, level])

  const position = () => {
    const anchor = seatRef.current
    const primary = primaryRef.current
    if (anchor === null || primary === null) return
    const view = document.defaultView
    if (view === null) return
    const margin = 8
    const anchorBox = anchor.getBoundingClientRect()
    const primaryWidth = primary.offsetWidth
    const primaryHeight = primary.offsetHeight
    const left = Math.max(margin, Math.min(anchorBox.right - primaryWidth, view.innerWidth - primaryWidth - margin))
    const above = anchorBox.top - 6 - primaryHeight
    const top = above >= margin
      ? above
      : Math.max(margin, Math.min(anchorBox.bottom + 6, view.innerHeight - primaryHeight - margin))
    let catalogPosition: PickerPosition | null = null
    const catalog = catalogRef.current
    if (catalog !== null) {
      const width = catalog.offsetWidth
      const height = catalog.offsetHeight
      let catalogLeft = left + primaryWidth + 2
      if (catalogLeft + width > view.innerWidth - margin) {
        catalogLeft = Math.max(margin, left - 4 - width)
      }
      const preferred = top + Math.max(0, primaryHeight - height)
      const catalogTop = Math.max(margin, Math.min(preferred, view.innerHeight - height - margin))
      catalogPosition = { left: catalogLeft, top: catalogTop }
    }
    const nextKey = `${left}:${top}:${catalogPosition?.left ?? ''}:${catalogPosition?.top ?? ''}`
    if (positionKey.current === nextKey) return
    positionKey.current = nextKey
    setPositions({ primary: { left, top }, catalog: catalogPosition })
  }

  useLayoutEffect(() => {
    if (level === 'closed') return
    if (resizeOnCommit.current) {
      cardSizes.current = {
        primary: resizeThrough(primaryRef.current, cardSizes.current.primary),
        catalog: resizeThrough(catalogRef.current, cardSizes.current.catalog),
      }
      resizeOnCommit.current = false
    } else if (![...heightAnimations.current.values()].some(animation => animation.playState === 'running')) {
      cardSizes.current = {
        primary: primaryRef.current?.getBoundingClientRect().height ?? null,
        catalog: catalogRef.current?.getBoundingClientRect().height ?? null,
      }
    }
    position()
    const view = document.defaultView
    const resume = () => position()
    view?.addEventListener('resize', resume)
    document.addEventListener('scroll', resume, true)
    const Resize = view?.ResizeObserver
    const observer = Resize === undefined ? null : new Resize(resume)
    if (observer !== null) {
      if (primaryRef.current !== null) observer.observe(primaryRef.current)
      if (catalogRef.current !== null) observer.observe(catalogRef.current)
    }
    return () => {
      view?.removeEventListener('resize', resume)
      document.removeEventListener('scroll', resume, true)
      observer?.disconnect()
    }
  }, [collapsed, copyVersion, level, needle, query])

  const choose = async (group: ModelGroup, model: ModelEntry) => {
    if (pendingKey !== null) return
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
    if (disabled || !preferences.modelHoverOpen || level !== 'closed' || closeTimer.current !== null) return
    openTimer.current = setTimeout(() => {
      openTimer.current = null
      openPrimary(true, 'none')
    }, 100)
  }

  const onMoreHoverOpen = () => {
    if (!preferences.modelHoverOpen) return
    if (openTimer.current !== null) clearTimeout(openTimer.current)
    cancelClose()
    openTimer.current = setTimeout(() => {
      openTimer.current = null
      if (level === 'primary') openCatalog(false)
    }, 100)
  }

  const foldCatalog = () => {
    animateExitCard(catalogRef.current)
    setLevel('primary')
    setQuery('')
    setFocusMode('none')
  }

  const onMoreHoverLeave = () => {
    if (openTimer.current !== null) clearTimeout(openTimer.current)
    openTimer.current = null
    if (level !== 'catalog') return
    if (subCloseTimer.current !== null) clearTimeout(subCloseTimer.current)
    subCloseTimer.current = setTimeout(() => {
      subCloseTimer.current = null
      if (pointerNear(catalogRef.current) || catalogRef.current?.matches(':hover')) {
        onMoreHoverLeave()
        return
      }
      foldCatalog()
    }, 150)
  }

  const searchKeyboard = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End' && event.key !== 'Enter') return
    if (catalogOptions.length === 0) return
    const at = activeId === null ? -1 : catalogOptions.findIndex(option => option.id === activeId)
    let next = at
    if (event.key === 'ArrowDown') next = at < 0 ? 0 : Math.min(catalogOptions.length - 1, at + 1)
    else if (event.key === 'ArrowUp') next = at <= 0 ? 0 : at - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = catalogOptions.length - 1
    if (event.key === 'Enter') {
      event.preventDefault()
      const option = catalogOptions[at < 0 ? 0 : at]
      if (option !== undefined) void choose(option.group, option.model)
      return
    }
    event.preventDefault()
    const option = catalogOptions[next]
    if (option === undefined) return
    setActiveId(option.id)
  }

  const primaryKeyboard = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
    const target = event.target
    const ElementType = document.defaultView?.Element
    const textEntry = ElementType !== undefined && target instanceof ElementType
      && target.closest('input, textarea, select') !== null
    if (event.key.length === 1 && event.key !== ' ' && !textEntry) {
      event.preventDefault()
      openCatalog(true, event.key)
      return
    }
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
  const currentTag = current === null ? null : releaseTag(current.group.id, current.model)
  const triggerLabel = current === null ? words.select : current.model.name
  const ariaLabel = current === null
    ? words.select
    : `${zh ? '选择模型，当前' : 'Select model, currently'} ${current.model.name}${currentTag === null ? '' : ` ${currentTag}`}`
  const showLoading = snapshot.groups.length === 0 && (snapshot.phase === 'idle' || snapshot.phase === 'loading' || snapshot.phase === 'selecting')
  const showError = selectionError ?? snapshot.error
  const optionEntries = optionsSnapshot.entries
  const optionSessionId = optionsSnapshot.sessionId ?? snapshot.sessionId ?? ''
  const showFooter = remaining.length > 0 || team.available || optionEntries.length > 0

  useEffect(() => {
    if (!markBody) return
    if (current === null) document.body.removeAttribute(BODY_MODEL_ATTRIBUTE)
    else document.body.setAttribute(BODY_MODEL_ATTRIBUTE, `${current.group.id}/${current.model.id}`)
    return () => {
      document.body.removeAttribute(BODY_MODEL_ATTRIBUTE)
    }
  }, [current, document, markBody])

  const renderGroup = (item: DisplayedGroup, index: number) => {
    const isCollapsed = needle === '' && collapsed.has(item.group.id)
    return (
      <ProviderGroup
        key={item.group.id}
        base={base}
        level="primary"
        group={item.group}
        label={item.label}
        models={item.models}
        current={current}
        collapsed={isCollapsed}
        language={languageValue}
        copyLoaded={copy !== null}
        preferences={preferences}
        activeId={activeId}
        pending={pendingKey !== null}
        showRule={!(index === 0 && item.label === '')}
        onToggle={() => {
          resizeOnCommit.current = true
          const next = new Set(collapsed)
          if (next.has(item.group.id)) next.delete(item.group.id)
          else next.add(item.group.id)
          setCollapsed(next)
        }}
        onActivate={setActiveId}
        onChoose={(group, model) => void choose(group, model)}
      />
    )
  }

  return (
    <>
      <span ref={seatRef} className="dsc-model-seat" data-dsc-model-picker>
        <span className="dsc-model-seat-part">
          <button
            ref={triggerRef}
            type="button"
            className="dsc-model-trigger"
            aria-haspopup="dialog"
            aria-expanded={level !== 'closed'}
            aria-controls={level === 'catalog' ? catalogId : primaryId}
            aria-label={ariaLabel}
            title={current?.model.name ?? words.select}
            disabled={disabled}
            onMouseEnter={onSeatHoverOpen}
            onMouseLeave={scheduleClose}
            onClick={() => {
              if (level === 'closed') {
                openPrimary(false, 'none')
                return
              }
              if (openedByHover.current) {
                openedByHover.current = false
                return
              }
              closeMenu(true)
            }}
            onKeyDown={event => {
              if (
                level === 'closed'
                && event.key.length === 1
                && !event.ctrlKey
                && !event.metaKey
                && !event.altKey
                && !event.nativeEvent.isComposing
              ) {
                event.preventDefault()
                openCatalog(true, event.key)
                return
              }
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                if (level === 'closed') openPrimary(false, 'first')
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
            {currentTag === null ? null : <span className="dsc-model-tag">{currentTag}</span>}
          </button>
        </span>
        {effort === undefined || !preferences.effortEnabled ? null : <EffortSlider port={effort} language={languageValue} />}
        {showError === null ? null : <span className="dsc-sr-only" role="alert">{showError}</span>}
      </span>

      {level === 'closed' ? null : createPortal(
        <div ref={layerRef} className="dsc-model-layer" onKeyDown={primaryKeyboard}>
          <div
            ref={primaryRef}
            id={primaryId}
            className="dsc-model-popover dsc-model-popover-primary"
            role="dialog"
            aria-label={words.select}
            aria-busy={pendingKey !== null || undefined}
            style={{ left: positions.primary.left, top: positions.primary.top }}
            onMouseEnter={cancelClose}
            onMouseOver={event => {
              if (level !== 'catalog') return
              const searchInput = searchRef.current?.input ?? null
              if (searchInput !== null && document.activeElement === searchInput) return
              const target = event.target
              const ElementType = document.defaultView?.Element
              if (ElementType !== undefined && target instanceof ElementType && target.closest('.dsc-model-more') !== null) {
                if (subCloseTimer.current !== null) clearTimeout(subCloseTimer.current)
                subCloseTimer.current = null
                return
              }
              onMoreHoverLeave()
            }}
            onMouseLeave={scheduleClose}
          >
            <div className="dsc-model-body">
              {showError === null ? null : <div className="dsc-model-error" role="alert">{showError}</div>}
              {showLoading ? <div className="dsc-model-status">{words.loading}</div> : null}
              {!showLoading && snapshot.groups.length === 0 ? <div className="dsc-model-status">{words.empty}</div> : null}
              {!showLoading ? sortedGroups.map(renderGroup) : null}
              {outside === null ? null : (() => {
                const outsideHeadingId = `${base}-outside-heading-${encodeURIComponent(outside.group.id)}`
                const outsideLabel = outside.group.id === 'deepseek-official'
                  ? ''
                  : modelGroupName(outside.group.id, outside.group.name, zh)
                const outsideRowId = modelOptionId(base, 'primary', outside.group.id, outside.model.id)
                return (
                  <section
                    className="dsc-model-group"
                    data-provider-group={outside.group.id}
                    aria-labelledby={outsideLabel === '' ? undefined : outsideHeadingId}
                  >
                    {outsideLabel === '' ? null : (
                      <div className="dsc-model-rule dsc-model-rule-titled">
                        <span id={outsideHeadingId} className="dsc-model-rule-name">
                          {outsideLabel}
                        </span>
                      </div>
                    )}
                    <div
                      id={groupListId(base, 'primary', outside.group.id)}
                      className="dsc-model-group-list"
                      role="listbox"
                      aria-multiselectable="false"
                      aria-labelledby={outsideLabel === '' ? undefined : outsideHeadingId}
                      aria-label={outsideLabel === '' ? outside.group.name : undefined}
                    >
                      <ModelRow
                        id={outsideRowId}
                        group={outside.group}
                        model={outside.model}
                        selected
                        active={activeId === outsideRowId}
                        language={languageValue}
                        copyLoaded={copy !== null}
                        showDescription={preferences.modelDescriptions}
                        showRates={preferences.modelRateBadges}
                        tabIndex={0}
                        disabled={pendingKey !== null}
                        onFocus={() => setActiveId(outsideRowId)}
                        onChoose={() => closeMenu(true)}
                      />
                    </div>
                  </section>
                )
              })()}
            </div>
            {showFooter ? (
              <div className="dsc-model-footer">
                <div className="dsc-model-divider" role="separator" />
                {remaining.length > 0 ? (
                  <button
                    type="button"
                    className="dsc-model-more"
                    aria-haspopup="dialog"
                    aria-expanded={level === 'catalog'}
                    aria-controls={catalogId}
                    onMouseEnter={onMoreHoverOpen}
                    onMouseLeave={onMoreHoverLeave}
                    onClick={() => {
                      if (level === 'catalog') {
                        foldCatalog()
                        triggerRef.current?.focus()
                      } else {
                        openCatalog(true)
                      }
                    }}
                  >
                    <span>{words.more}</span>
                    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" />
                    </svg>
                  </button>
                ) : null}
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
                          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="8" cy="8" r="6.2" />
                            <path d="M8 7.2v3.6" />
                            <circle cx="8" cy="5.1" r=".35" fill="currentColor" stroke="none" />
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

          {level === 'catalog' ? (
            <div
              ref={catalogRef}
              id={catalogId}
              className="dsc-model-popover dsc-model-popover-catalog"
              role="dialog"
              aria-label={words.more}
              style={{
                left: positions.catalog?.left ?? positions.primary.left,
                top: positions.catalog?.top ?? positions.primary.top,
              }}
              onMouseEnter={cancelClose}
              onMouseLeave={scheduleClose}
            >
              <SearchField
                ref={searchRef}
                id={searchId}
                query={query}
                placeholder={words.search}
                clearLabel={words.clearSearch}
                ariaControls={catalogDisplay.map(item => groupListId(base, 'catalog', item.group.id)).join(' ')}
                activeDescendant={activeId ?? undefined}
                onChange={event => {
                  resizeOnCommit.current = true
                  setQuery(event.target.value)
                  setSelectionError(null)
                }}
                onClear={() => {
                  resizeOnCommit.current = true
                  setQuery('')
                  setActiveId(null)
                  setSelectionError(null)
                }}
                onKeyDown={searchKeyboard}
              />
              <div className="dsc-model-scroll">
                {catalogOptions.length === 0 ? (
                  <div className="dsc-model-status">{needle === '' ? words.empty : words.noMatches}</div>
                ) : catalogDisplay.map(item => (
                  <ProviderGroup
                    key={item.group.id}
                    base={base}
                    level="catalog"
                    group={item.group}
                    label={item.label}
                    models={item.models}
                    current={current}
                    collapsed={needle === '' && collapsed.has(item.group.id)}
                    language={languageValue}
                    copyLoaded={copy !== null}
                    preferences={preferences}
                    activeId={activeId}
                    pending={pendingKey !== null}
                    onToggle={() => {
                      resizeOnCommit.current = true
                      const next = new Set(collapsed)
                      if (next.has(item.group.id)) next.delete(item.group.id)
                      else next.add(item.group.id)
                      setCollapsed(next)
                    }}
                    onActivate={setActiveId}
                    onChoose={(group, model) => void choose(group, model)}
                  />
                ))}
              </div>
            </div>
          ) : null}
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
