/**
 * Composition entry for hosts that are not DSH Desktop.
 *
 * The plugin entry (`src/client/index.ts`) reads host settings and installs the
 * features whose toggles are on. This entry exposes the same activation
 * primitives plus the feature registry, so an embedder can install a single
 * feature — or its own subset — against a document it owns:
 *
 * ```ts
 * import { activateTheme, FEATURES } from 'dsh-deepclaude/client-api'
 *
 * const detach = activateTheme({ effect() {} }, {
 *   document,
 *   features: FEATURES.filter(feature => feature.id === 'sidebar-settings-gear'),
 * })
 * ```
 *
 * Features expect a DSH-shaped host. `host` is optional; a feature whose port
 * is missing leaves the host surface alone instead of failing the activation.
 */
export { activateTheme, createThemeController } from './activation.ts'
export type {
  ActivationOptions,
  ThemeController,
  ThemeFeature,
  ThemeFeatureEnvironment,
  ThemeHostContext,
  ThemeLogger,
} from './activation.ts'
export { ALWAYS_ON_VISUAL_FEATURE_IDS, BASE_FEATURES, FEATURES, VISUAL_FEATURES } from './features/index.ts'
export { mountModelPicker } from './features/composer-model/external.ts'
export type { ModelPickerMountOptions } from './features/composer-model/external.ts'
export type {
  DeepClaudeControlsApi,
  DeepClaudeControlId,
  DeepClaudeControlMountMap,
} from './core/external-controls.ts'
export type { HostServices } from './contracts/host.ts'
export type { SettingsSnapshot } from './contracts/settings.ts'
