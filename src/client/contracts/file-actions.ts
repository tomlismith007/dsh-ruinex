/** What a file action asked of the host, and whether the host took it. */
export type FileActionOutcome = 'ok' | 'unavailable'

/**
 * The host's two path affordances: open with the default application, and
 * reveal in the platform's file manager.
 *
 * `dsh-client-ui-open-in-app` drives both through `remote.session`, but the
 * theme cannot name that service in its own fiber (see
 * `docs/adr/0016-files-tree-row-affordances.md`), so the adapter hands the two
 * calls over as this port. A host whose remote session is missing resolves to
 * `available() === false`, and the Files menu keeps its copy items only.
 */
export interface FileActionsPort {
  /** Whether this host can open or reveal a path at all. */
  available(): boolean
  /** Open `path` with the host's default application. */
  open(path: string): Promise<FileActionOutcome>
  /** Show `path` in the platform's file manager. */
  reveal(path: string): Promise<FileActionOutcome>
}
