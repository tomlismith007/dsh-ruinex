import {
  useEffect,
  useId,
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
} from '../../contracts/settings.ts'
import { modelComparator, modelGroupName } from '../../shared/model-catalog.ts'
import { Row, Toggle } from '../../ui/controls.tsx'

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
  const baseId = useId().replace(/:/g, '')
  const [orderOpen, setOrderOpen] = useState(false)
  const orderRows = snapshot.modelOrderRows
  const groups = modelSnapshot.groups
  const chooseOrder = (value: ModelOrder) => {
    void port.write({ modelOrder: value })
    if (value !== MODEL_ORDER_CUSTOM) setOrderOpen(false)
  }

  useEffect(() => {
    model?.load?.()
  }, [model])

  const labels = zh ? {
    hover: '悬停打开模型菜单',
    rates: '峰谷费率',
    order: '模型排序',
    editOrder: '编辑顺序…',
  } : {
    hover: 'Open model menu on hover',
    rates: 'Peak-rate badges',
    order: 'Model order',
    editOrder: 'Edit order…',
  }

  return (
    <div className="dsc-settings-nested" data-dsc-model-settings>
      <Row
        id={`${baseId}-hover`}
        label={labels.hover}
        onActivate={() => void port.write({ modelHoverOpen: !snapshot.modelHoverOpen })}
      >
        <Toggle
          id={`${baseId}-hover`}
          label={labels.hover}
          checked={snapshot.modelHoverOpen}
          onChange={checked => void port.write({ modelHoverOpen: checked })}
        />
      </Row>

      <Row
        id={`${baseId}-rates`}
        label={labels.rates}
        onActivate={() => void port.write({ modelRateBadges: !snapshot.modelRateBadges })}
      >
        <Toggle
          id={`${baseId}-rates`}
          label={labels.rates}
          checked={snapshot.modelRateBadges}
          onChange={checked => void port.write({ modelRateBadges: checked })}
        />
      </Row>

      <Row id={`${baseId}-order`} label={labels.order}>
        <div className="dsc-settings-control dsc-settings-order-controls">
          <select
            className="dsc-settings-select"
            value={snapshot.modelOrder}
            aria-label={labels.order}
            onChange={event => chooseOrder(event.target.value as ModelOrder)}
          >
            {MODEL_ORDERS.map(value => <option value={value} key={value}>{orderLabel(value, zh)}</option>)}
          </select>
          {snapshot.modelOrder === MODEL_ORDER_CUSTOM ? (
            <button type="button" className="dsc-settings-text-button" onClick={() => setOrderOpen(true)}>
              {labels.editOrder}
            </button>
          ) : null}
        </div>
      </Row>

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
    </div>
  )
}
