/** The five states the composer mascot can show. */
export type MascotState = 'idle' | 'working' | 'thinking' | 'sleeping' | 'error'

/** The three states the host signals can ask for; sleeping and error are local. */
export type MascotLevel = 'idle' | 'working' | 'thinking'

/** A one-off error moment; the stage holds it for `holdMs`. */
export interface MascotMoment {
  readonly state: 'error'
  readonly holdMs: number
  readonly seq: number
}

/** Everything the mascot needs from the host for one pass. */
export interface MascotReading {
  /** The followed conversation, or null for the home page. */
  readonly sessionId: string | null
  readonly level: MascotLevel
  /** The newest error moment, if one arrived since the last read. */
  readonly moment: MascotMoment | null
}

/** Host signals the mascot feature consumes; the adapter owns subscriptions. */
export interface MascotSignalsPort {
  read(): MascotReading
  subscribe(listener: () => void): () => void
}

/** One generated animation and its still fallback. */
export interface MascotAssetEntry {
  readonly webp: string
  readonly still: string
  readonly frames: number
  readonly durationMs: number
  readonly loop: boolean
}

export interface MascotAssetReference {
  readonly webp: string
  readonly still: string
}

export type MascotAssetReferences = Readonly<Record<MascotState, MascotAssetReference>>

export type MascotAssetUrls = Readonly<Record<MascotState, MascotAssetReference>>

/** The runtime asset manifest; `manifest.json` is generated from docs/gifs. */
export interface MascotManifest {
  readonly version: number
  readonly cell: {
    readonly width: number
    readonly height: number
  }
  readonly states: Readonly<Record<MascotState, MascotAssetEntry>>
}
