/**
 * The host DOM facts the theme reads.
 *
 * The reference implementation pinned DSH CSS-module hashes here. This repo
 * keeps the same authored host classes the reference pins — its stylesheets and
 * selectors are byte-identical to the reference — and rewrites the build
 * dependent prefixes through `compat/host-prefixes.ts` for the build actually
 * on screen. Where the host publishes a data hook, the hook is used instead.
 *
 * Nothing outside this module (and the prefix table it delegates to) may
 * hard-code a host class name.
 *
 * The hero's three entries are substring selectors over the local name that
 * follows the CSS-module prefix, which the prefix table documents as identical
 * in every build: the hero shell's prefix is only known once the frame exists,
 * and the features that read them activate before that.
 */
import { aliasHostClasses, hostPrefixBuild, type HostPrefixBuild } from './host-prefixes.ts'

export interface HostSelectors {
  readonly frame: string
  readonly sidebarColumn: string
  readonly centerColumn: string
  readonly conversationRoot: string
  readonly conversationBody: string
  readonly conversationScroll: string
  readonly composerHero: string
  readonly heroBody: string
  readonly heroWorkspaceRow: string
  readonly assistantMarkdown: string
  readonly markdownBody: string
  readonly markdownFileMention: string
  readonly markdownLinkIcon: string
  /** ChatView.module.css: the transcript's own scroll column, and the floating
   *  jump-to-bottom control the host renders below it while the reader is off
   *  the tail. `compat/tool-call-groups.ts` presses that control when a fold
   *  leaves the reader on the floor. */
  readonly chatViewScroll: string
  readonly chatViewToBottomSlot: string
  readonly chatViewToBottom: string
  /** ChatView's own running row and its whale: the theme reads the row's clock
   *  and clones the icon, and never edits or moves either node. */
  readonly chatViewRunning: string
  readonly chatViewRunningIcon: string
  readonly rightbarPanel: string
  readonly rightbarSession: string
  readonly dockSurface: string
  readonly dockPane: string
  readonly dockEmpty: string
  readonly dockContent: string
  readonly dockFloat: string
  readonly dockFloatGrip: string
  readonly filesRoot: string
  readonly filesBody: string
}

/** The authored (macOS `0.2.0-rc.2`) spellings; prefixes are rewritten per build. */
const SELECTORS: HostSelectors = {
  frame: '[data-slot="root"] > div',
  sidebarColumn: '[class*="_sidebarCol"]',
  centerColumn: '[class*="_centerCol"]',
  conversationRoot: '[data-conversation-content]',
  conversationBody: '.ST7X_W_body',
  conversationScroll: '.ST7X_W_scrollBody',
  composerHero: '[class*="_composerHero"]',
  heroBody: '[class*="_body"]',
  heroWorkspaceRow: '[class*="_heroWorkspaceRow"]',
  assistantMarkdown: '.gKv1-q_root',
  markdownBody: '[class*="_markdown_"]:not([data-markdown-variant="compact"])',
  markdownFileMention: '[class*="_fileMention"]',
  markdownLinkIcon: '[class*="_linkIcon"]',
  chatViewScroll: '.icaHSq_scroll',
  chatViewToBottomSlot: '.icaHSq_toBottomSlot',
  chatViewToBottom: '.icaHSq_toBottom',
  chatViewRunning: '.icaHSq_running',
  chatViewRunningIcon: '.icaHSq_runningIcon',
  rightbarPanel: '[data-sidebar-right-panel]',
  rightbarSession: '[data-sidebar-right-session]',
  dockSurface: '[data-dockkit-surface]',
  dockPane: '[data-dockkit-pane]',
  dockEmpty: '[data-dockkit-empty]',
  dockContent: '[data-dockkit-content]',
  dockFloat: '[data-dockkit-float]',
  dockFloatGrip: '[data-dockkit-float-grip]',
  filesRoot: '[data-files-root]',
  filesBody: '[data-files-body]',
}

const cache = new Map<HostPrefixBuild, HostSelectors>()

/** One build's selectors: every value rewritten to that build's class prefixes. */
function tableFor(build: HostPrefixBuild): HostSelectors {
  const cached = cache.get(build)
  if (cached !== undefined) return cached
  const entries = Object.entries(SELECTORS).map(([key, value]) => [key, aliasHostClasses(value, build)])
  const table = Object.freeze(Object.fromEntries(entries)) as unknown as HostSelectors
  cache.set(build, table)
  return table
}

/** The selectors for the document on screen, resolved for its host build. */
export function hostSelectors(document?: Document): HostSelectors {
  if (document === undefined) return SELECTORS
  return tableFor(hostPrefixBuild(document))
}

/**
 * Anchors that address the host through its own data hooks.
 *
 * These need no prefix rewrite: the host publishes them, so they survive a
 * build that rehashed every class name.
 */
export const ANCHOR = {
  chatFlowItem: '[data-chat-flow-kind]',
  /**
   * ChatNodeSeat / ToolCallTree: an atomic tool call's own seat, and the flow
   * row that holds it. `data-chat-call-id` is the host's identity for the call,
   * so a nested subcall is a different seat from the row around it.
   */
  toolFlow: '[data-chat-flow-kind="tool-call"]',
  reasoningFlow: '[data-chat-group-part="reasoning"]',
  toolCall: '[data-chat-call-id]',
  /**
   * ui-chat's thinking row. The host publishes the model phase on `data-state`
   * (`running` while it reasons, `ok` once it stops) and the disclosure state on
   * `data-expanded` (present while open). The reference adapter reads the same
   * two hooks, so no class name is involved.
   */
  thinkRow: '[data-variant="think"]',
  thinkRowControl: '[data-disclosure-row], [role="button"], button',
  conversationScroll: '[data-conversation-scroll]',
  composerSeat: '[data-composer-seat]',
  /**
   * ui-chat's TurnProcessNodeView and ChatGroupSeat disclosures: the turn's
   * "worked for 24m51s" header and one step group's activity row. Both are the
   * host's own buttons, so `compat/conversation-process.ts` opens them by
   * clicking rather than by restyling what the host collapsed.
   */
  turnProcess: 'button[data-turn-process]',
  stepProcessToggle: '[data-step-process] > div > button[data-process-activity]',
  /**
   * The same group read from a row that may not sit directly under the body:
   * the group element, its header button wherever the host wraps it, the list
   * that holds the rows, and the shimmer the header carries while the turn runs.
   */
  stepProcessGroup: '[data-step-process]',
  stepProcessHeader: 'button[data-process-activity]',
  stepProcessContent: '[data-step-process-content]',
  shimmer: '[data-shimmer]',
} as const
