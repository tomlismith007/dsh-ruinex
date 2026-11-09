#!/usr/bin/env node
import { stat } from 'node:fs/promises'

const MAX_BYTES = 1.5 * 1024 * 1024
const bundles = ['lib/client.js', 'lib/client-api.js']

try {
  const sizes = []
  for (const bundle of bundles) {
    const info = await stat(bundle)
    if (info.size > MAX_BYTES) {
      console.error(`${bundle} is ${info.size} bytes; budget is ${MAX_BYTES} bytes.`)
      process.exit(1)
    }
    sizes.push(`${bundle} ${info.size} bytes`)
  }
  console.log(`${sizes.join('; ')} (budget ${MAX_BYTES} each).`)
} catch {
  console.error('A built bundle is missing; run npm run build first.')
  process.exit(1)
}
