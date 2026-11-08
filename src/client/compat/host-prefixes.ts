/**
 * CSS-module prefix tables for the shipped DSH builds.
 *
 * DSH hashes CSS-module class names per build, so a selector read from one
 * installer is dead CSS on another. The reference plugin authors every host
 * class against DSH `0.2.0-rc.2` macOS and rewrites the prefixes at mount time
 * for the build actually on screen; this module is that mechanism, with the
 * tables read from this repo's supported builds.
 *
 * Only the prefix differs. The local name after it (`_frame`, `_body`) and the
 * static web frontend's markdown classes are identical in every build, but the
 * frontend hashes those classes per web build, so `compat/host-dom.ts` and the
 * transcript stylesheet match their semantic name (`[class*="_markdown_"]`)
 * rather than freezing one build's hash here.
 *
 * Sources (each read from that build's `app.asar`):
 * - `dsh-0.2.1-rc.3-win32` / `dsh-0.2.1-rc.5-win32` / `dsh-0.2.2-rc.1-win32`: the
 *   Windows prefix set, identical across those releases; verified against `an3WzG_` (frame,
 *   conversation shell), `LOmM4q_` (message), `V4vHZW_` (chat view),
 *   `xMeOpW_` (assistant markdown), `mOxcpG_` (open-in-app), `hKdVjq_`/`VJlF5q_`/
 *   `cr4P6W_` (tool row, reasoning row, bash sample) and `K0RNnq_` (log export).
 * - `dsh-0.2.1-rc.3-darwin`: the macOS prefix set of that release.
 */
import { detectHostBuild } from './host-build.ts'

/** Authored prefix → that build's prefix. */
export type HostPrefixTable = Readonly<Record<string, string>>

/** Identifies the build a stylesheet has already been rewritten for. */
export type HostPrefixBuild = 'authored' | 'windows' | 'macos'

const WINDOWS_PREFIXES: HostPrefixTable = Object.freeze({
  '_2tNPVa_': 'VBK9GG_',
  '_3li69W_': 'dscfja_',
  '_3WPZCG_': 'wtg9ga_',
  '_6Qf49G_': 'mP3x-q_',
  '_7514NG_': 'GAkraW_',
  '-gRAhq_': 'cr4P6W_',
  'bocITq_': 'WOwLGG_',
  'cl2Rlq_': '_9r0rkG_',
  'Da3aKq_': 'K0RNnq_',
  'dVdiKa_': 'yTDIAG_',
  'Dws9Sa_': 'AnXs9G_',
  'gKv1-q_': 'xMeOpW_',
  'HiSsxa_': 'VJlF5q_',
  'icaHSq_': 'V4vHZW_',
  'iq4beG_': 'mOxcpG_',
  'IzP3Va_': 'LOmM4q_',
  'jJkEga_': 'wnFoaW_',
  'OpZ85W_': 'hNGZaa_',
  'Q2dzhW_': 'hKdVjq_',
  'ST7X_W_': 'an3WzG_',
  'wXeviG_': '_86kJGG_',
  'y0jqnG_': 'A6Bq1a_',
  'yhfFVG_': 'GRgSLq_',
  'ZogL4G_': '_5Qcc8a_',
})

const MACOS_PREFIXES: HostPrefixTable = Object.freeze({
  '-gRAhq_': 'BFlR-G_',
  'Da3aKq_': 'sDDavq_',
  'Dws9Sa_': '_77Pn0W_',
  'HiSsxa_': 'ijfCxa_',
  'IzP3Va_': 'AkCqbG_',
  'OpZ85W_': 'TQ0rwa_',
  'Q2dzhW_': 'UHhYua_',
  'ST7X_W_': 'kiGsTW_',
  'ZogL4G_': 'hjANda_',
  '_2tNPVa_': 'XdyUwa_',
  '_3WPZCG_': 'kB3qhq_',
  '_3li69W_': 'nIjNjW_',
  '_6Qf49G_': 'PIRFFq_',
  '_7514NG_': 'Kjh-qa_',
  'bocITq_': '_8tPydW_',
  'cl2Rlq_': 'htuFrW_',
  'dVdiKa_': 'pNt0EW_',
  'gKv1-q_': 'XNZzAa_',
  'icaHSq_': 'tnXGgG_',
  'iq4beG_': 'ga5fXW_',
  'jJkEga_': 'JoiKIa_',
  'wXeviG_': 'SJRB_q_',
  'y0jqnG_': 'X0HXfW_',
  'yhfFVG_': 'JZLxKW_',
})

/** The prefix table for one build; the authored build needs no rewrite. */
export function hostPrefixes(build: HostPrefixBuild): HostPrefixTable {
  if (build === 'windows') return WINDOWS_PREFIXES
  if (build === 'macos') return MACOS_PREFIXES
  return Object.freeze({})
}

/**
 * Rewrite authored host prefixes in one stylesheet, selector or markup string.
 *
 * A prefix the table does not name is left alone, so a class this build spells
 * the same way degrades to "already correct" instead of a corrupt selector.
 *
 * @param text - stylesheet text or a selector using authored prefixes.
 * @param build - the build whose class names the text should carry.
 * @returns the text as that build spells it.
 */
export function aliasHostClasses(text: string, build: HostPrefixBuild): string {
  if (build === 'authored') return text
  let out = text
  for (const [authored, actual] of Object.entries(hostPrefixes(build))) {
    if (out.includes(authored)) out = out.split(authored).join(actual)
  }
  return out
}

/**
 * The prefix build behind one document.
 *
 * A shell that has not rendered yet still has a platform, so the table is
 * chosen from the preload attribute until `host-build.ts` can name the frame.
 * An unrecognised build keeps the authored prefixes: the styles then miss
 * rather than name classes from the wrong build.
 *
 * @param document - the renderer document.
 * @returns the build whose prefixes the document's classes carry.
 */
export function hostPrefixBuild(document: Document): HostPrefixBuild {
  const build = detectHostBuild(document)
  if (build.state === 'identified') {
    if (build.buildId === 'dsh-0.2.1-rc.3-darwin') return 'macos'
    if (build.buildId === 'dsh-0.2.2-rc.1-win32') return 'windows'
  }
  if (build.platform === 'win32') return 'windows'
  if (build.platform === 'darwin') return 'macos'
  return 'authored'
}
