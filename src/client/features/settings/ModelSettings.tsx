import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import type { ComposerModelPort, ModelGroup, ModelSnapshot } from '../../contracts/composer-model.ts'
import type { ModelOrder, SettingsPort, SettingsSnapshot } from '../../contracts/settings.ts'
import {
  MODEL_ORDER_BRAND,
  MODEL_ORDER_CATALOG,
  MODEL_ORDER_CUSTOM,
  MODEL_ORDER_ID,
  MODEL_ORDER_ROWS_MAX,
  MODEL_ORDERS,
  QUICK_PROVIDERS_MAX,
} from '../../contracts/settings.ts'
import { modelComparator, modelGroupName } from '../../shared/model-catalog.ts'
import { Toggle } from '../../ui/controls.tsx'

const EMPTY_MODEL: ModelSnapshot = {
  sessionId: null,
  phase: 'idle',
  groups: [],
  current: null,
  currentEntry: null,
  pending: null,
  error: null,
}

const noSubscribe = () => () => {}

interface OrderedModel {
  readonly key: string
  readonly provider: string
  readonly model: string
  readonly label: string
  readonly known: boolean
}

function orderLabel(value: ModelOrder, zh: boolean) {
  if (value === MODEL_ORDER_ID) return zh ? '按模型标识' : 'Model ID'
  if (value === MODEL_ORDER_BRAND) return zh ? '品牌优先' : 'Brand first'
  if (value === MODEL_ORDER_CATALOG) return zh ? '目录顺序' : 'Catalog order'
  return zh ? '自定义' : 'Custom'
}

function allOrderedModels(
  groups: readonly ModelGroup[],
  order: ModelOrder,
  rows: readonly string[],
  zh: boolean,
): OrderedModel[] {
  const known = groups.flatMap(group => group.models
    .slice()
    .sort(modelComparator(order, group.id, rows, () => null))
    .map(model => ({
      key: `${group.id}/${model.id}`,
      provider: group.id,
      model: model.id,
      label: `${modelGroupName(group.id, group.name, zh)} · ${model.name || model.id}`,
      known: true,
    })))
  const byKey = new Map(known.map(item => [item.key, item]))
  const ordered = rows.flatMap(row => {
    const found = byKey.get(row)
    if (found !== undefined) {
      byKey.delete(row)
      return [found]
    }
    return [{ key: row, provider: row.split('/')[0] ?? row, model: row.split('/').slice(1).join('/'), label: row, known: false }]
  })
  return [...ordered, ...byKey.values()].slice(0, MODEL_ORDER_ROWS_MAX)
}

function QuickProvidersDialog(props: {
  readonly document: Document
  readonly trigger: HTMLElement | null
  readonly groups: readonly ModelGroup[]
  readonly chosen: readonly string[]
  readonly zh: boolean
  readonly onChange: (next: string[]) => void
  readonly onClose: () => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  const firstProvider = useRef<HTMLButtonElement>(null)
  const [position, setPosition] = useState({ left: 8, top: 8 })
  const [chosen, setChosen] = useState<readonly string[]>(props.chosen)
  const leadId = props.groups.find(group => group.id === 'deepseek-official' && group.models.length > 0)?.id
    ?? props.groups.find(group => group.id === 'deepseek-account' && group.models.length > 0)?.id
  const providers = props.groups.filter(group => group.models.length > 0 && group.id !== leadId && group.id !== 'deepseek-official')
  const known = new Set(providers.map(group => group.id))
  const stale = chosen.filter(id => id !== leadId && id !== 'deepseek-official' && !known.has(id))

  useEffect(() => setChosen(props.chosen), [props.chosen])
  useEffect(() => firstProvider.current?.focus(), [])

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const target = event.target
      const NodeType = props.document.defaultView?.Node
      if (NodeType === undefined || !(target instanceof NodeType)) return
      if (panel.current?.contains(target) === true || props.trigger?.contains(target) === true) return
      props.onClose()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      props.onClose()
      props.trigger?.focus()
    }
    props.document.addEventListener('pointerdown', onPointer, true)
    props.document.addEventListener('keydown', onKey, true)
    return () => {
      props.document.removeEventListener('pointerdown', onPointer, true)
      props.document.removeEventListener('keydown', onKey, true)
    }
  }, [props.document, props.onClose, props.trigger])

  useLayoutEffect(() => {
    const trigger = props.trigger
    if (trigger === null) return
    const place = () => {
      const box = trigger.getBoundingClientRect()
      const view = props.document.defaultView
      if (view === null) return
      const width = Math.min(300, view.innerWidth - 24)
      const height = panel.current?.offsetHeight ?? 180
      const left = Math.max(12, Math.min(box.right - width, view.innerWidth - width - 12))
      const top = box.bottom + 6 + height <= view.innerHeight - 12
        ? box.bottom + 6
        : Math.max(12, box.top - height - 6)
      setPosition({ left, top })
    }
    place()
    const view = props.document.defaultView
    view?.addEventListener('resize', place)
    props.document.addEventListener('scroll', place, true)
    return () => {
      view?.removeEventListener('resize', place)
      props.document.removeEventListener('scroll', place, true)
    }
  }, [props.document, props.trigger])

  const toggle = (id: string) => {
    const next = chosen.includes(id)
      ? chosen.filter(entry => entry !== id)
      : chosen.length >= QUICK_PROVIDERS_MAX ? chosen : [...chosen, id]
    setChosen(next)
    props.onChange([...next])
  }

  return createPortal(
    <div
      ref={panel}
      className="dsc-settings-popover"
      role="dialog"
      aria-label={props.zh ? '快捷供应商' : 'Quick providers'}
      style={position}
    >
      <div className="dsc-settings-popover-head">
        <strong>{props.zh ? '快捷供应商' : 'Quick providers'}</strong>
        <span>{props.zh ? '显示在一级模型列表' : 'Shown in the primary model level'}</span>
      </div>
      {providers.length === 0 && stale.length === 0 ? (
        <div className="dsc-settings-inline-status">
          {props.zh ? '当前没有可添加的供应商。' : 'No additional providers are available.'}
        </div>
      ) : null}
      <div className="dsc-settings-provider-list">
        {providers.map(provider => {
          const checked = chosen.includes(provider.id)
          return (
            <button
              ref={provider === providers[0] ? firstProvider : undefined}
              type="button"
              key={provider.id}
              className="dsc-settings-provider"
              role="checkbox"
              aria-checked={checked}
              disabled={!checked && chosen.length >= QUICK_PROVIDERS_MAX}
              onClick={() => toggle(provider.id)}
            >
              <span>{modelGroupName(provider.id, provider.name, props.zh)}</span>
              <span className="dsc-settings-provider-count">{provider.models.length}</span>
              <span className="dsc-settings-provider-check" aria-hidden="true">{checked ? '✓' : ''}</span>
            </button>
          )
        })}
        {stale.map(id => (
          <button type="button" key={id} className="dsc-settings-provider" role="checkbox" aria-checked="true" onClick={() => toggle(id)}>
            <span>{id}</span>
            <span className="dsc-settings-provider-count">{props.zh ? '已移除' : 'Removed'}</span>
            <span className="dsc-settings-provider-check" aria-hidden="true">✓</span>
          </button>
        ))}
      </div>
    </div>,
    props.document.body,
  )
}

function CustomOrderDialog(props: {
  readonly document: Document
  readonly language: 'zh' | 'en'
  readonly groups: readonly ModelGroup[]
  readonly initial: readonly string[]
  readonly order: ModelOrder
  readonly onCancel: () => void
  readonly onReset: () => void
  readonly onSave: (rows: string[]) => void
}) {
  const zh = props.language === 'zh'
  const cancel = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLElement>(null)
  const [rows, setRows] = useState<OrderedModel[]>(() => allOrderedModels(
    props.groups,
    props.order === MODEL_ORDER_CUSTOM ? MODEL_ORDER_ID : props.order,
    props.initial,
    zh,
  ))
  const limitNote = props.groups.reduce((count, group) => count + group.models.length, 0) > MODEL_ORDER_ROWS_MAX
    ? zh ? `最多保存前 ${MODEL_ORDER_ROWS_MAX} 个模型；其余模型按标识顺序排列。` : `The first ${MODEL_ORDER_ROWS_MAX} models are stored; the rest follow ID order.`
    : null

  useEffect(() => cancel.current?.focus(), [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        props.onCancel()
        return
      }
      if (event.key !== 'Tab' || dialog.current === null) return
      const focusable = [...dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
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
    props.document.addEventListener('keydown', onKey, true)
    return () => props.document.removeEventListener('keydown', onKey, true)
  }, [props.document, props.onCancel])

  const move = (index: number, delta: number) => {
    const next = rows.slice()
    const at = index + delta
    if (at < 0 || at >= next.length) return
    const [item] = next.splice(index, 1)
    if (item === undefined) return
    next.splice(at, 0, item)
    setRows(next)
  }

  return createPortal(
    <div
      className="dsc-settings-modal-backdrop"
      onPointerDown={event => {
        if (event.target === event.currentTarget) props.onCancel()
      }}
    >
      <section ref={dialog} className="dsc-settings-modal" role="dialog" aria-modal="true" aria-labelledby="dsc-model-order-title">
        <h2 id="dsc-model-order-title">{zh ? '自定义模型顺序' : 'Custom model order'}</h2>
        <p>{zh ? '按从上到下的顺序排列模型。未单独列出的模型按标识顺序排在后面。' : 'Models follow this top-to-bottom order. Models left out follow in ID order.'}</p>
        {limitNote === null ? null : <p className="dsc-settings-inline-status">{limitNote}</p>}
        {rows.length === 0 ? (
          <p className="dsc-settings-inline-status">{zh ? '当前没有可排列的模型目录。' : 'No model catalog is available to order.'}</p>
        ) : (
          <div className="dsc-settings-order-list" role="list">
            {rows.map((row, index) => (
              <div className="dsc-settings-order-row" role="listitem" key={row.key}>
                <span className="dsc-settings-order-label">
                  {row.label}
                  {row.known ? null : <span className="dsc-settings-inline-status">{zh ? '不可用' : 'Unavailable'}</span>}
                </span>
                <span className="dsc-settings-order-actions">
                  <button type="button" aria-label={`${zh ? '上移' : 'Move up'} ${row.label}`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                  <button type="button" aria-label={`${zh ? '下移' : 'Move down'} ${row.label}`} disabled={index === rows.length - 1} onClick={() => move(index, 1)}>↓</button>
                  <button type="button" aria-label={`${zh ? '移除' : 'Remove'} ${row.label}`} onClick={() => setRows(rows.filter((_, at) => at !== index))}>×</button>
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="dsc-settings-modal-actions">
          <button type="button" onClick={props.onReset}>{zh ? '恢复目录顺序' : 'Restore catalog order'}</button>
          <span />
          <button ref={cancel} type="button" onClick={props.onCancel}>{zh ? '取消' : 'Cancel'}</button>
          <button type="button" className="dsc-settings-modal-primary" disabled={rows.length === 0} onClick={() => props.onSave(rows.map(row => row.key))}>
            {zh ? '保存' : 'Save'}
          </button>
        </div>
      </section>
    </div>,
    props.document.body,
  )
}

export function ModelSettings({ port, model, snapshot, document, zh }: {
  readonly port: SettingsPort
  readonly model?: ComposerModelPort
  readonly snapshot: SettingsSnapshot
  readonly document: Document
  readonly zh: boolean
}) {
  const modelSnapshot = useSyncExternalStore(
    model?.subscribe ?? noSubscribe,
    model?.getSnapshot ?? (() => EMPTY_MODEL),
    model?.getSnapshot ?? (() => EMPTY_MODEL),
  )
  const pickerEnabled = snapshot.features['composer-model'] !== false
  const disabled = !pickerEnabled
  const baseId = useId().replace(/:/g, '')
  const quickTrigger = useRef<HTMLButtonElement>(null)
  const [quickOpen, setQuickOpen] = useState(false)
  const [orderOpen, setOrderOpen] = useState(false)
  const orderRows = snapshot.modelOrderRows
  const groups = modelSnapshot.groups
  const quickCount = snapshot.quickProviders.length
  const chooseOrder = (value: ModelOrder) => {
    void port.write({ modelOrder: value })
    if (value !== MODEL_ORDER_CUSTOM) setOrderOpen(false)
  }

  useEffect(() => {
    model?.load?.()
  }, [model])

  return (
    <>
      <div className={['dsc-settings-model-row', disabled ? 'dsc-settings-model-row-disabled' : ''].filter(Boolean).join(' ')}>
        <div className="dsc-settings-copy">
          <div className="dsc-settings-label">{zh ? '模型描述' : 'Model descriptions'}</div>
          <div className="dsc-settings-inline-desc">{zh ? '在一级模型中显示一行定位说明。' : 'Show a positioning line under models in the primary level.'}</div>
        </div>
        <div className="dsc-settings-control">
          <Toggle
            id={`${baseId}-descriptions`}
            label={zh ? '模型描述' : 'Model descriptions'}
            checked={snapshot.modelDescriptions}
            disabled={disabled}
            onChange={checked => void port.write({ modelDescriptions: checked })}
          />
        </div>
      </div>

      <div className={['dsc-settings-model-row', disabled ? 'dsc-settings-model-row-disabled' : ''].filter(Boolean).join(' ')}>
        <div className="dsc-settings-copy">
          <div className="dsc-settings-label">{zh ? '悬停打开模型菜单' : 'Open the model menu on hover'}</div>
          <div className="dsc-settings-inline-desc">{zh ? '停留 100 毫秒打开；移开后保留 150 毫秒宽限。' : 'Open after 100 ms; wait 150 ms after leaving.'}</div>
        </div>
        <div className="dsc-settings-control">
          <Toggle
            id={`${baseId}-hover`}
            label={zh ? '悬停打开模型菜单' : 'Open the model menu on hover'}
            checked={snapshot.modelHoverOpen}
            disabled={disabled}
            onChange={checked => void port.write({ modelHoverOpen: checked })}
          />
        </div>
      </div>

      <div className={['dsc-settings-model-row', disabled ? 'dsc-settings-model-row-disabled' : ''].filter(Boolean).join(' ')}>
        <div className="dsc-settings-copy">
          <div className="dsc-settings-label">{zh ? '快捷供应商' : 'Quick providers'}</div>
          <div className="dsc-settings-inline-desc">{zh ? '勾选的供应商会跟随官方或账号模型进入一级列表。' : 'Selected providers follow the official or account route in the primary level.'}</div>
        </div>
        <div className="dsc-settings-control">
          <button
            ref={quickTrigger}
            type="button"
            className="dsc-settings-select"
            aria-haspopup="dialog"
            aria-expanded={quickOpen}
            disabled={disabled}
            onClick={() => setQuickOpen(value => !value)}
          >
            {quickCount === 0 ? (zh ? '未选择' : 'None') : `${quickCount}`}
          </button>
        </div>
      </div>

      <div className={['dsc-settings-model-row', disabled ? 'dsc-settings-model-row-disabled' : ''].filter(Boolean).join(' ')}>
        <div className="dsc-settings-copy">
          <div className="dsc-settings-label">{zh ? '模型排序' : 'Model order'}</div>
          <div className="dsc-settings-inline-desc">{zh ? '控制每个供应商分组内的模型顺序。' : 'Control model order within each provider group.'}</div>
        </div>
        <div className="dsc-settings-control dsc-settings-order-controls">
          <select
            className="dsc-settings-select"
            value={snapshot.modelOrder}
            aria-label={zh ? '模型排序' : 'Model order'}
            disabled={disabled}
            onChange={event => chooseOrder(event.target.value as ModelOrder)}
          >
            {MODEL_ORDERS.map(value => <option value={value} key={value}>{orderLabel(value, zh)}</option>)}
          </select>
          {snapshot.modelOrder === MODEL_ORDER_CUSTOM ? (
            <button type="button" className="dsc-settings-text-button" disabled={disabled} onClick={() => setOrderOpen(true)}>
              {zh ? '编辑顺序…' : 'Edit order…'}
            </button>
          ) : null}
        </div>
      </div>

      <div className={['dsc-settings-model-row', disabled ? 'dsc-settings-model-row-disabled' : ''].filter(Boolean).join(' ')}>
        <div className="dsc-settings-copy">
          <div className="dsc-settings-label">{zh ? '峰谷费率' : 'Peak-rate badges'}</div>
          <div className="dsc-settings-inline-desc">{zh ? '在模型行显示当前倍率与切换倒计时。' : 'Show the current multiplier and switch countdown on model rows.'}</div>
        </div>
        <div className="dsc-settings-control">
          <Toggle
            id={`${baseId}-rates`}
            label={zh ? '峰谷费率' : 'Peak-rate badges'}
            checked={snapshot.modelRateBadges}
            disabled={disabled}
            onChange={checked => void port.write({ modelRateBadges: checked })}
          />
        </div>
      </div>

      {quickOpen ? (
        <QuickProvidersDialog
          document={document}
          trigger={quickTrigger.current}
          groups={groups}
          chosen={snapshot.quickProviders}
          zh={zh}
          onChange={next => void port.write({ quickProviders: next })}
          onClose={() => setQuickOpen(false)}
        />
      ) : null}

      {orderOpen && snapshot.modelOrder === MODEL_ORDER_CUSTOM ? (
        <CustomOrderDialog
          document={document}
          language={zh ? 'zh' : 'en'}
          groups={groups}
          initial={orderRows}
          order={snapshot.modelOrder}
          onCancel={() => setOrderOpen(false)}
          onReset={() => {
            void port.write({ modelOrder: MODEL_ORDER_CATALOG, modelOrderRows: [] })
            setOrderOpen(false)
          }}
          onSave={next => {
            void port.write({ modelOrder: MODEL_ORDER_CUSTOM, modelOrderRows: next })
            setOrderOpen(false)
          }}
        />
      ) : null}
    </>
  )
}
