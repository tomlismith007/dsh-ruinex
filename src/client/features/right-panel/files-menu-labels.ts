import type { PaneLanguage } from './pane-labels.ts'

/** The Files menu's copy, in the two languages the theme writes for. */
export interface FilesMenuLabels {
  readonly menu: string
  readonly copy: string
  readonly absolute: string
  readonly relative: string
  readonly name: string
  readonly reveal: string
  readonly open: string
  readonly copiedAbsolute: string
  readonly copiedRelative: string
  readonly copiedName: string
  readonly copyFailed: string
  readonly revealFailed: string
  readonly openFailed: string
}

const ZH: FilesMenuLabels = {
  menu: '文件操作',
  copy: '复制',
  absolute: '绝对路径',
  relative: '相对路径',
  name: '文件名',
  reveal: '在文件资源管理器中显示',
  open: '打开',
  copiedAbsolute: '已复制绝对路径',
  copiedRelative: '已复制相对路径',
  copiedName: '已复制文件名',
  copyFailed: '复制失败，请重试',
  revealFailed: '无法显示文件位置，请重试',
  openFailed: '打开失败，请重试',
}

const EN: FilesMenuLabels = {
  menu: 'File actions',
  copy: 'Copy',
  absolute: 'Absolute path',
  relative: 'Relative path',
  name: 'File name',
  reveal: 'Show in File Explorer',
  open: 'Open',
  copiedAbsolute: 'Copied absolute path',
  copiedRelative: 'Copied relative path',
  copiedName: 'Copied file name',
  copyFailed: 'Copy failed, please retry',
  revealFailed: 'Could not show the file location, please retry',
  openFailed: 'Could not open the file, please retry',
}

export function filesMenuLabels(language: PaneLanguage): FilesMenuLabels {
  return language === 'zh' ? ZH : EN
}
