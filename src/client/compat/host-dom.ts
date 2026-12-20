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
  /** ChatView's running content strip. The theme writes the line's phrase and
   *  clock onto it as attributes and leaves every node alone; the strip is
   *  found by its class suffix so the same selector holds across host builds. */
  readonly chatViewRunningContent: string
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
  /** 0.2.2's preview-owned Files navigator and the divider the host owns. */
  readonly filesNavigator: string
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
  chatViewRunningContent: '[class*="_runningContent"]',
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
  filesNavigator: '[data-files-navigator]',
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
   * ui-chat's thinking row. The host publishes the model phase on `data-state`
   * (`running` while it reasons, `ok` once it stops) and the disclosure state on
   * `data-expanded` (present while open). The reference adapter reads the same
   * two hooks, so no class name is involved.
   */
  thinkRow: '[data-variant="think"]',
  thinkRowControl: '[data-disclosure-row], [role="button"], button',
  conversationScroll: '[data-conversation-scroll]',
  composerSeat: '[data-composer-seat]',
  /** Official 0.3+ blank-session background whale canvas inside the hero frame. */
  homeWhale: '[data-home-whale]',
  /**
   * A tool row in the host's flow. The host marks every flow item with the kind
   * of thing it is; the tool rows are the ones this adapter opens while they
   * run, and no class name is involved.
   */
  toolFlow: '[data-chat-flow-kind="tool-call"]',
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
