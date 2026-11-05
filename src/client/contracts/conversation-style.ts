/**
 * The personalization values the transcript adapters read.
 *
 * The reference plugin stores these in its own settings store and lets the user
 * pick a mark for the running clock and one for a finished reply. This repo
 * ships one transcript presentation: the host's own indicators, with no extra
 * mark of its own, so only the running-clock value is named here.
 */

/** How the running clock is drawn. `whale` leaves the host's indicator alone. */
export type RunningStyle = 'whale' | 'claude'

/** The style this repo ships: the host-native running clock. */
export const DEFAULT_RUNNING_STYLE: RunningStyle = 'whale'
