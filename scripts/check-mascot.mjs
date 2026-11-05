#!/usr/bin/env node
// Verify the committed mascot assets and their generated manifest without
// requiring Python or Pillow. The asset filenames carry a content hash, so a
// stale manifest is a hard failure rather than a stale image at runtime.
import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const STATES = ['idle', 'working', 'thinking', 'sleeping', 'error']
const MAX_TOTAL = 1_200_000
const MAX_WEBP = 220 * 1024
const MAX_STILL = 64 * 1024
const WIDTH = 192
const HEIGHT = 208

const failures = []
function fail(message) {
  failures.push(message)
}

function parsePng(bytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[i] !== signature[i]) throw new Error('not a PNG')
  }
  if (bytes.toString('ascii', 12, 16) !== 'IHDR') throw new Error('PNG has no IHDR')
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

function parseWebp(bytes) {
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('not a RIFF/WEBP file')
  }
  const chunk = bytes.toString('ascii', 12, 16)
  if (chunk === 'VP8X') {
    const flags = bytes.readUInt8(20)
    return {
      width: 1 + bytes.readUIntLE(24, 3),
      height: 1 + bytes.readUIntLE(27, 3),
      animated: (flags & 0x02) !== 0,
      alpha: (flags & 0x10) !== 0,
    }
  }
  if (chunk === 'VP8 ') {
    return {
      width: bytes.readUInt16LE(26) & 0x3fff,
      height: bytes.readUInt16LE(28) & 0x3fff,
      animated: false,
      alpha: false,
    }
  }
  if (chunk === 'VP8L') {
    const bits = bytes.readUInt32LE(21)
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
      animated: false,
      alpha: true,
    }
  }
  throw new Error(`unsupported WebP chunk ${chunk}`)
}

function hash(bytes) {
  return createHash('sha1').update(bytes).digest('hex').slice(0, 12)
}

const manifest = JSON.parse(await readFile(join(root, 'src/client/features/mascot/manifest.json'), 'utf8'))
const source = JSON.parse(await readFile(join(root, 'docs/gifs/mascot.json'), 'utf8'))

if (manifest.version !== 1) fail('manifest version must be 1')
if (manifest.cell?.width !== WIDTH || manifest.cell?.height !== HEIGHT) {
  fail(`manifest cell must be ${WIDTH}x${HEIGHT}`)
}

const states = Object.keys(manifest.states ?? {})
for (const state of STATES) {
  if (!states.includes(state)) fail(`manifest is missing state ${state}`)
}
for (const state of states) {
  if (!STATES.includes(state)) fail(`manifest has unknown state ${state}`)
}

let total = 0
for (const state of STATES) {
  const entry = manifest.states?.[state]
  if (!entry) continue
  if (!Number.isInteger(entry.frames) || entry.frames < 1) fail(`${state}: frames must be a positive integer`)
  if (!Number.isInteger(entry.durationMs) || entry.durationMs < 1) fail(`${state}: durationMs must be a positive integer`)
  if (entry.loop !== true) fail(`${state}: loop must be true`)

  for (const [kind, expectedExt, limit] of [
    ['webp', 'webp', MAX_WEBP],
    ['still', 'png', MAX_STILL],
  ]) {
    const name = entry[kind]
    if (typeof name !== 'string') {
      fail(`${state}: ${kind} must be a string`)
      continue
    }
    if (!name.startsWith(`${state}-`) || !name.endsWith(`.${expectedExt}`)) {
      fail(`${state}: ${kind} ${name} must start with "${state}-" and end with ".${expectedExt}"`)
      continue
    }
    const hashPart = name.slice(state.length + 1, -(expectedExt.length + 1))
    if (!/^[0-9a-f]{12}$/.test(hashPart)) {
      fail(`${state}: ${kind} ${name} must carry a 12-character hex content hash`)
      continue
    }
    const path = join(root, 'assets', 'mascot', name)
    let bytes
    try {
      bytes = await readFile(path)
    } catch {
      fail(`${state}: missing ${path}`)
      continue
    }
    const size = (await stat(path)).size
    total += size
    if (size > limit) fail(`${state}: ${kind} ${name} is ${size} B, over the ${limit} B budget`)
    if (hash(bytes) !== hashPart) fail(`${state}: ${kind} ${name} does not match its content hash`)
    try {
      const info = kind === 'webp' ? parseWebp(bytes) : parsePng(bytes)
      if (info.width !== WIDTH || info.height !== HEIGHT) {
        fail(`${state}: ${kind} ${name} is ${info.width}x${info.height}, expected ${WIDTH}x${HEIGHT}`)
      }
      if (kind === 'webp' && !info.animated) fail(`${state}: ${kind} ${name} is not animated`)
      if (kind === 'webp' && !info.alpha) fail(`${state}: ${kind} ${name} has no alpha`)
    } catch (error) {
      fail(`${state}: ${kind} ${name} is invalid: ${error.message}`)
    }
  }

  const sourceEntry = source.states?.[state]
  if (!sourceEntry || typeof sourceEntry.file !== 'string') {
    fail(`docs/gifs/mascot.json is missing state ${state}`)
  } else {
    try {
      await stat(join(root, 'docs', 'gifs', sourceEntry.file))
    } catch {
      fail(`docs/gifs/mascot.json: missing source ${sourceEntry.file}`)
    }
  }
}

if (total > MAX_TOTAL) fail(`mascot assets total ${total} B, over the ${MAX_TOTAL} B budget`)

if (failures.length > 0) {
  for (const failure of failures) console.error(`check-mascot: ${failure}`)
  process.exitCode = 1
} else {
  console.log(`check-mascot: ${STATES.length} states, ${total} B of assets`)
}
