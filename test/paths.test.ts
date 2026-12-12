import assert from 'node:assert/strict'
import { posix } from 'node:path'
import { test } from 'node:test'
import {
  applicationOrigins,
  isApplicationJavaScriptPath,
  isDependencySource,
  originalFilename,
  resolveSource,
  urlScheme,
} from '../src/index.ts'

const FILE_URL = 'https://example.com/assets/app.js'

test('resolveSource resolves a source against the minified path of the frame', () => {
  assert.equal(resolveSource('../src/a.ts', FILE_URL), 'https://example.com/src/a.ts')
  assert.equal(resolveSource('../src/a.ts', '/srv/assets/app.js'), '/srv/src/a.ts')
  assert.equal(resolveSource('../src/a.ts', 'app.js'), '../src/a.ts')
  assert.equal(resolveSource('../src/a.ts', null), '../src/a.ts')
  assert.equal(resolveSource('/src/a.ts', FILE_URL), '/src/a.ts')
  assert.equal(resolveSource('webpack://app/src/a.ts', FILE_URL), 'webpack://app/src/a.ts')
  assert.equal(resolveSource('a.ts', 'http://[invalid/app.js'), 'a.ts')
})

test('resolveSource only reads a scheme in lower case', () => {
  assert.equal(resolveSource('C:/src/a.ts', null), 'C:/src/a.ts')
  assert.equal(resolveSource('C:/src/a.ts', FILE_URL), 'c:/src/a.ts')
  assert.equal(resolveSource('a.ts', 'HTTPS://example.com/app.js'), 'a.ts')
})

test('resolveSource gives the paths of node:path, without it', () => {
  const parts = [
    '/',
    '//',
    '.',
    '..',
    './',
    '../',
    'a',
    'b.js',
    '...',
    '.a',
    'é',
    ' ',
    'node_modules',
  ]
  // Same sequence on each run (mulberry32).
  let seed = 42
  const random = (max: number) => {
    seed = (seed + 0x6d2b79f5) | 0
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) % max
  }
  const path = () => Array.from({ length: random(7) }, () => parts[random(parts.length)]).join('')
  for (let run = 0; run < 100_000; run++) {
    const base = `/${path()}`
    const source = path()
    if (source.startsWith('/')) continue
    assert.equal(
      resolveSource(source, base),
      posix.join(posix.dirname(base), source),
      JSON.stringify({ base, source }),
    )
  }
})

test('resolveSource stays fast on a path made of slashes or parent segments', () => {
  const start = performance.now()
  assert.equal(resolveSource('a.ts', '/'.repeat(1_000_000)), '/a.ts')
  assert.equal(resolveSource(`${'../'.repeat(300_000)}a.ts`, '/srv/app.js'), '/a.ts')
  assert.ok(performance.now() - start < 2000)
})

test('originalFilename gives the name to show', () => {
  assert.equal(originalFilename('webpack://app/./src/c.ts'), './src/c.ts')
  assert.equal(originalFilename('webpack-internal:///./src/c.ts'), './src/c.ts')
  assert.equal(originalFilename('https://example.com/src/a.ts?x=1'), '/src/a.ts')
  assert.equal(originalFilename('https://[invalid/a.ts'), 'https://[invalid/a.ts')
  assert.equal(originalFilename('src/d.ts'), 'src/d.ts')
})

test('isDependencySource wants a whole node_modules segment', () => {
  assert.ok(isDependencySource('https://example.com/node_modules/react-dom/cjs/x.js'))
  assert.ok(isDependencySource('webpack://app/./node_modules/.pnpm/a@1/node_modules/a/index.js'))
  assert.ok(isDependencySource('C:\\app\\node_modules\\a\\index.js'))
  assert.ok(isDependencySource('node_modules/a/index.js'))
  assert.ok(!isDependencySource('/src/my_node_modules_utils.ts'))
  assert.ok(!isDependencySource('/src/a.ts'))
})

test('urlScheme is in lower case, and null for a plain path', () => {
  assert.equal(urlScheme('HTTPS://example.com/a.js'), 'https')
  assert.equal(urlScheme('app:///main.js'), 'app')
  assert.equal(urlScheme('/app/server.js'), null)
  assert.equal(urlScheme('app.js'), null)
})

test('isApplicationJavaScriptPath keeps the JavaScript files of the application', () => {
  const origins = applicationOrigins(new Map(), 'https://example.com/page')
  for (const path of [
    'https://example.com/a.js?v=1',
    'https://example.com/b.MJS#x',
    'https://example.com/c.cjs',
    '/app/build/server.js',
    'app:///main.js',
    'file:///app/main.js',
  ]) {
    assert.ok(isApplicationJavaScriptPath(path, origins), path)
  }
  for (const path of [
    'https://example.com/d.ts',
    'https://example.com/e.tsx',
    '/app/job.py',
    '<anonymous>',
    'https://example.com/node_modules/lib/g.js',
    'https://cdn.third-party.example/tag.js',
    'chrome-extension://abc/x.js',
    'http://[invalid/x.js',
  ]) {
    assert.ok(!isApplicationJavaScriptPath(path, origins), path)
  }
})

test('applicationOrigins reads the page and the files that have a debug ID', () => {
  const images = new Map([
    ['https://static.example.net/app.js', 'id'],
    ['app:///main.js', 'id'],
  ])
  assert.deepEqual(
    [...applicationOrigins(images, 'https://example.com/page')],
    ['https://example.com', 'https://static.example.net'],
  )
  assert.deepEqual([...applicationOrigins(images, null)], ['https://static.example.net'])
  assert.deepEqual([...applicationOrigins(images, 'not a url')], ['https://static.example.net'])
})
