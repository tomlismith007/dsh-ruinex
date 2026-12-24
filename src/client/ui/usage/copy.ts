/**
 * Every string the usage card renders, in one place: the card has three
 * readings (workspaces, input/output, the last seven days) plus the compact
 * 28-day pulse view shared with the header whale popover.
 */
import { USAGE_WEEKS } from '../../../shared/usage.ts'
import type { ThemeLanguage } from '../../core/locale.ts'

export interface UsageCopy {
  /** `Token 分布` */
  readonly distributionTitle: string
  /** `累计 536.3M · 按维度拆分` */
  readonly distributionSubtitle: (total: string) => string
  /** `tokens · 累计` */
  readonly cumulativeUnit: string
  /** `tokens`, used on its own in the heatmap tooltip. */
  readonly tokenUnit: string
  readonly workspaceTitle: string
  readonly workspaceCenter: string
  readonly ioTitle: string
  readonly ioNote: string
  readonly input: string
  readonly output: string
  readonly cache: string
  readonly other: string
  readonly weekTitle: string
  readonly weekTotalUnit: string
  readonly weekSubtitle: (range: string) => string
  readonly compactTotalLabel: string
  readonly compactWeekLabel: string
  readonly compactWeekSubtitle: (total: string, activeDays: string, streak: string) => string
  readonly narrowTitle: string
  readonly narrowSubtitle: (activeDays: string, streak: string, sessions: string) => string
  readonly pulseCaption: string
  readonly pulseEmpty: string
  readonly pulseSummary: (weekTotal: string, peak: string) => string
  readonly pulseReadout: (dateLabel: string, weekday: string, reading: string) => string
  readonly average: string
  readonly peak: string
  readonly usefulDays: string
  readonly today: string
  readonly heatTitle: string
  readonly heatSubtitle: string
  readonly activeDays: string
  readonly streak: string
  readonly sessions: string
  readonly dayUnit: string
  readonly less: string
  readonly more: string
  readonly pending: string
  readonly recovered: string
  readonly empty: string
  /** Gutter labels for Monday, Wednesday and Friday. */
  readonly weekdays: readonly [string, string, string]
  /** Sunday-first labels under the seven-day bars. */
  readonly weekdayNames: readonly [string, string, string, string, string, string, string]
}

/** The card's strings for the page language. */
export function copyOf(language: ThemeLanguage): UsageCopy {
  if (language === 'zh') {
    return {
      distributionTitle: 'Token 分布',
      distributionSubtitle: total => `累计 ${total} · 按维度拆分`,
      cumulativeUnit: 'tokens · 累计',
      tokenUnit: 'tokens',
      workspaceTitle: '按工作区',
      workspaceCenter: '工作区',
      ioTitle: '输入 / 输出',
      ioNote: '不含缓存',
      input: '输入',
      output: '输出',
      cache: '缓存读取',
      other: '其他',
      weekTitle: '近 7 天 Token',
      weekTotalUnit: '近 7 天合计',
      weekSubtitle: range => `${range} · 按日统计`,
      compactTotalLabel: '累计',
      compactWeekLabel: '近 7 天',
      compactWeekSubtitle: (total, activeDays, streak) => `累计 ${total} · 活跃 ${activeDays} 天 · 连续 ${streak} 天`,
      narrowTitle: 'Token 用量',
      narrowSubtitle: (activeDays, streak, sessions) => `活跃 ${activeDays} 天 · 连续 ${streak} 天 · ${sessions} 会话`,
      pulseCaption: '近 28 天',
      pulseEmpty: '近 28 天暂无用量',
      pulseSummary: (weekTotal, peak) => `近 7 天 ${weekTotal} · 峰值 ${peak}`,
      pulseReadout: (dateLabel, weekday, reading) => `${dateLabel} 周${weekday} · ${reading}`,
      average: '日均',
      peak: '峰值',
      usefulDays: '有用量',
      today: '今天',
      heatTitle: 'Token 热力图',
      heatSubtitle: `最近 ${USAGE_WEEKS} 周`,
      activeDays: '活跃',
      streak: '连续',
      sessions: '会话',
      dayUnit: '天',
      less: '少',
      more: '多',
      pending: '统计中',
      recovered: '已重新统计',
      empty: '还没有用量记录',
      weekdays: ['一', '三', '五'],
      weekdayNames: ['日', '一', '二', '三', '四', '五', '六'],
    }
  }
  return {
    distributionTitle: 'Token distribution',
    distributionSubtitle: total => `Cumulative ${total} · by dimension`,
    cumulativeUnit: 'tokens · cumulative',
    tokenUnit: 'tokens',
    workspaceTitle: 'By workspace',
    workspaceCenter: 'workspace',
    ioTitle: 'Input / output',
    ioNote: 'excludes cache',
    input: 'Input',
    output: 'Output',
    cache: 'Cache reads',
    other: 'Other',
    weekTitle: 'Last 7 days',
    weekTotalUnit: '7-day total',
    weekSubtitle: range => `${range} · daily`,
    compactTotalLabel: 'Total',
    compactWeekLabel: 'Last 7d',
    compactWeekSubtitle: (total, activeDays, streak) => `Total ${total} · ${activeDays}d active · ${streak}d streak`,
    narrowTitle: 'Token usage',
    narrowSubtitle: (activeDays, streak, sessions) => `${activeDays}d active · ${streak}d streak · ${sessions} sessions`,
    pulseCaption: 'Last 28d',
    pulseEmpty: 'No usage in 28d',
    pulseSummary: (weekTotal, peak) => `7d ${weekTotal} · peak ${peak}`,
    pulseReadout: (dateLabel, weekday, reading) => `${dateLabel} ${weekday} · ${reading}`,
    average: 'Daily avg',
    peak: 'Peak',
    usefulDays: 'Active',
    today: 'Today',
    heatTitle: 'Token heatmap',
    heatSubtitle: `Last ${USAGE_WEEKS} weeks`,
    activeDays: 'Active',
    streak: 'Streak',
    sessions: 'Sessions',
    dayUnit: 'days',
    less: 'Less',
    more: 'More',
    pending: 'Counting',
    recovered: 'Recounted',
    empty: 'No usage yet',
    weekdays: ['M', 'W', 'F'],
    weekdayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  }
}
