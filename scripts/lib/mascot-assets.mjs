import { copyFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const MANIFEST = 'src/client/features/mascot/manifest.json'
const STATES = ['idle', 'working', 'thinking', 'sleeping', 'error']

export async function readMascotManifest(root) {
  const manifest = JSON.parse(await readFile(join(root, MANIFEST), 'utf8'))
  if (manifest?.version !== 1 || typeof manifest.states !== 'object' || manifest.states === null) {
    throw new Error(`${MANIFEST}: expected version 1 and a states object`)
  }
  for (const state of STATES) {
    const entry = manifest.states[state]
    if (!entry || typeof entry.webp !== 'string' || typeof entry.still !== 'string') {
      throw new Error(`${MANIFEST}: missing asset names for state "${state}"`)
    }
  }
  return manifest
}

export async function copyMascotAssets(root) {
  const manifest = await readMascotManifest(root)
  const source = join(root, 'assets', 'mascot')
  const target = join(root, 'lib', 'assets', 'mascot')
  await mkdir(target, { recursive: true })
  const copied = []
  for (const state of STATES) {
    const entry = manifest.states[state]
    for (const name of [entry.webp, entry.still]) {
      try {
        await copyFile(join(source, name), join(target, name))
      } catch (error) {
        throw new Error(`mascot asset ${name} is missing from assets/mascot; run "npm run mascot:assets": ${error.message}`)
      }
      copied.push(name)
    }
  }
  return copied
}
