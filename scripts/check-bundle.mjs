#!/usr/bin/env node
import { stat } from 'node:fs/promises'

const MAX_BYTES = 1.5 * 1024 * 1024

try {
  const info = await stat('lib/client.js')
  if (info.size > MAX_BYTES) {
    console.error(`Client bundle is ${info.size} bytes; budget is ${MAX_BYTES} bytes.`)
    process.exit(1)
  }
  console.log(`Client bundle is ${info.size} bytes (budget ${MAX_BYTES}).`)
} catch {
  console.error('lib/client.js is missing; run npm run build first.')
  process.exit(1)
}
