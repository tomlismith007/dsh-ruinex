/**
 * Types for `right-panel-port.mjs`, so tests can model the port without
 * importing the reference clone.
 */
export type PortFile = readonly [from: string, to: string]

export interface Deviation {
  readonly why: string
  readonly from: string | readonly string[]
  readonly to: string | readonly string[]
}

export interface PortInspection {
  readonly to: string
  readonly missing: boolean
  readonly expected?: string
  readonly actual?: string
  readonly unmatched?: readonly string[]
  readonly deviations?: number
  readonly drifted?: boolean
}

export declare const FILES: readonly PortFile[]
export declare const RENAMES: readonly (readonly [string, string])[]
export declare const DEVIATIONS: Readonly<Record<string, readonly Deviation[]>>

export declare function transform(text: string): string
export declare function normalize(text: string): string
export declare function joinDeepened(text: string): string
export declare function applyDeviation(text: string, deviation: Deviation, deepen: boolean): string | null
export declare function buildExpected(
  referenceText: string,
  entry: PortFile,
): { text: string; unmatched: string[]; deviations: number }
export declare function inspectPort(sourceDir: string, targetDir: string): Promise<PortInspection[]>
