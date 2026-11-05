import type { MascotAssetReferences, MascotAssetUrls, MascotManifest, MascotState } from '../../contracts/mascot.ts'
import rawManifest from './manifest.json'
import { MASCOT_REFERENCES } from './references.ts'

export type { MascotAssetUrls } from '../../contracts/mascot.ts'

export const mascotManifest = rawManifest as unknown as MascotManifest

/**
 * The references live in a generated file because `require.asset` is only
 * rewritten when its argument is a string literal. `scripts/mascot-assets.py`
 * rewrites both the content-addressed asset names and that file together.
 */
export const mascotReferences: MascotAssetReferences = MASCOT_REFERENCES

export function resolveMascotAssets(
  resolve: (reference: string) => string = (reference) => require.asset(reference),
): MascotAssetUrls {
  const urls = {} as Record<MascotState, { webp: string; still: string }>
  for (const state of Object.keys(mascotReferences) as MascotState[]) {
    const entry = mascotReferences[state]
    urls[state] = { webp: resolve(entry.webp), still: resolve(entry.still) }
  }
  return urls
}
