/**
 * Runs the built package on the Node.js that runs this file: the CI uses the oldest one `engines`
 * promises. Plain JavaScript, that version does not run TypeScript.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { originalFrame, parseSourceMap, readDebugId, resolveSource } from '@errilo/sourcemaps'

const { engines } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const oldest = engines.node.replace('>=', '')
assert.equal(process.versions.node.split('.')[0], oldest, 'not the oldest supported Node.js')

const file = new URL('../test/fixtures/webpack/main.js.map', import.meta.url)
const parsed = parseSourceMap(readFileSync(file))
assert.ok(parsed.ok)
const found = originalFrame(parsed.map, { lineno: 1, colno: 110 })
assert.ok(found.ok)
assert.equal(found.position.line, 3)
assert.equal(resolveSource('../a.ts', '/x/y/z.js'), '/x/a.ts')
const debugId = '3f2a9c1e-5b7d-4e8a-9c1d-2b6f8a0e4d71'
assert.equal(readDebugId(`run()\n//# debugId=${debugId}`), debugId)
console.log(`OK on Node.js ${process.versions.node}`)
