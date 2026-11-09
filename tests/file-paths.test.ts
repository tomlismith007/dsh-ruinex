import test from 'node:test'
import assert from 'node:assert/strict'
import { fileName, isWindowsPath, nativePath, parentDirectory } from '../src/client/features/right-panel/file-paths.ts'

test('the file name is the last segment, whichever separator the host wrote', () => {
  assert.equal(fileName('D:/repo/src/app.ts'), 'app.ts')
  assert.equal(fileName('D:\\repo\\src\\app.ts'), 'app.ts')
  assert.equal(fileName('D:/repo/docs/guide'), 'guide')
  assert.equal(fileName('README.md'), 'README.md')
  assert.equal(fileName(''), '')
})

test('the parent directory drops the last segment and keeps the rest intact', () => {
  assert.equal(parentDirectory('D:/repo/src/app.ts'), 'D:/repo/src')
  assert.equal(parentDirectory('D:\\repo\\src\\app.ts'), 'D:\\repo\\src')
  assert.equal(parentDirectory('D:/repo/README.md'), 'D:/repo')
  assert.equal(parentDirectory('README.md'), '')
  /* A drive root has no segment to cut: it stays the drive itself. */
  assert.equal(parentDirectory('D:/repo'), 'D:\\')
})

test('only an absolute drive or UNC path counts as a Windows path', () => {
  assert.equal(isWindowsPath('D:/repo/src/app.ts'), true)
  assert.equal(isWindowsPath('D:\\repo\\src\\app.ts'), true)
  assert.equal(isWindowsPath('\\\\server\\share\\file.md'), true)
  assert.equal(isWindowsPath('/home/tom/repo/app.ts'), false)
  assert.equal(isWindowsPath('src/app.ts'), false)
  assert.equal(isWindowsPath(''), false)
})

test('a copied path uses the separator its own platform would paste', () => {
  assert.equal(nativePath('D:/repo/src/app.ts'), 'D:\\repo\\src\\app.ts')
  assert.equal(nativePath('\\\\server\\share\\file.md'), '\\\\server\\share\\file.md')
  assert.equal(nativePath('/home/tom/repo/app.ts'), '/home/tom/repo/app.ts')
})
