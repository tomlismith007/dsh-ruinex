/**
 * The three path shapes the Files menu copies, derived from the one path the
 * tree carries.
 *
 * The host joins tree paths with `/` on every platform, so a Windows row reads
 * `D:\repo/docs/a.ts` — a single string with both separators in it. Each copy
 * item re-derives its own form instead of editing that value, and the calls the
 * menu makes to the host keep the value untouched.
 */

/** The last segment of `path`, for either separator. */
export function fileName(path: string): string {
  const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return at < 0 ? path : path.slice(at + 1)
}

/** `path` without its last segment; a drive root keeps its separator. */
export function parentDirectory(path: string): string {
  const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  if (at <= 0) return ''
  const parent = path.slice(0, at)
  return /^[A-Za-z]:$/u.test(parent) ? `${parent}\\` : parent
}

/** Whether `path` names a Windows location: a drive letter or a UNC share. */
export function isWindowsPath(path: string): boolean {
  return /^[A-Za-z]:[\\/]/u.test(path) || path.startsWith('\\\\')
}

/** The path in the form the platform's own shells and file managers expect. */
export function nativePath(path: string): string {
  return isWindowsPath(path) ? path.replaceAll('/', '\\') : path
}
