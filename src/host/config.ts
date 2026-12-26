/**
 * The settings schema the host projects into its configuration form.
 *
 * A `link:`-installed plugin resolves its realpath outside the profile tree, so
 * a plain import of the host's schemastery copy can fail or pick up a different
 * install. Resolve the instance the harness itself uses first, then fall back to
 * normal resolution; a host that cannot resolve either still loads the theme,
 * it just loses the writable settings form.
 */
interface SchemaField {
  default(value: unknown): SchemaField
  volatile?(): SchemaField
}

interface SchemaFactory {
  object(fields: Record<string, unknown>): unknown
  boolean(): SchemaField
  string(): SchemaField
  number(): SchemaField
  any(): SchemaField
}

async function resolveSchemaFactory(): Promise<SchemaFactory | null> {
  try {
    const { createRequire } = await import('node:module')
    const anchor = typeof process.argv[1] === 'string' && process.argv[1] !== '' ? process.argv[1] : process.execPath
    const factory = createRequire(anchor)('@deepseek-ai/schemastery') as SchemaFactory
    if (typeof factory?.object === 'function') return factory
  } catch { /* the anchor carries no schemastery: try normal resolution */ }
  try {
    const specifier = '@deepseek-ai/schemastery'
    const resolved = await import(specifier) as { default?: SchemaFactory; Schema?: SchemaFactory }
    const factory = resolved?.default ?? resolved?.Schema ?? null
    if (factory !== null && typeof factory.object === 'function') return factory
  } catch {
    return null
  }
  return null
}

/** Mark one field editable by the settings page, where the factory supports it. */
function editable(field: SchemaField): SchemaField {
  return typeof field.volatile === 'function' ? field.volatile() : field
}

const Schema = await resolveSchemaFactory()

/**
 * Fields stay permissive on purpose: a stored value from an older build must
 * never keep the host from starting this package. The browser half clamps what
 * it reads and fills missing feature flags from its own table.
 */
export const Config = Schema === null
  ? undefined
  : Schema.object({
      enabled: editable(Schema.boolean().default(true)),
      features: editable(Schema.any().default({})),
      modelHoverOpen: editable(Schema.boolean().default(true)),
      quickProviders: editable(Schema.any().default([])),
      modelOrder: editable(Schema.string().default('id')),
      modelOrderRows: editable(Schema.any().default([])),
      modelDescriptions: editable(Schema.boolean().default(false)),
      modelRateBadges: editable(Schema.boolean().default(true)),
      accent: editable(Schema.string().default('')),
      radius: editable(Schema.number().default(0)),
      font: editable(Schema.string().default('')),
    })
