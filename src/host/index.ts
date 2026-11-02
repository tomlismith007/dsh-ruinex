/**
 * The host half is intentionally empty for the activation slice. The theme's
 * browser half owns the root markers and lifecycle; host-side services will
 * only be added when a feature genuinely needs Node-side capability.
 */
export function apply(): void {}
