import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isDebugId, readDebugId, readSourceMapDebugId } from '../src/index.ts'

const ID = '3f2a9c1e-5b7d-4e8a-9c1d-2b6f8a0e4d71'
const OTHER = '00000000-5b7d-4e8a-9c1d-2b6f8a0e4d71'

test('readDebugId reads the last debug ID comment, in lower case', () => {
  assert.equal(readDebugId(`run()\n//# debugId=${ID.toUpperCase()}\n`), ID)
  assert.equal(readDebugId(`//# debugId=${OTHER}\nrun()\r\n//# debugId=${ID}\r\n`), ID)
  assert.equal(readDebugId(Buffer.from(`//# debugId=${ID}`)), ID)
  // Twice in a row: nothing is kept between two calls.
  assert.equal(readDebugId(`//# debugId=${ID}`), ID)
})

test('readDebugId ignores what is not a debug ID comment', () => {
  for (const code of [
    '',
    'run()',
    `const text = "//# debugId=${ID}"`,
    `//# debugId=${ID} more`,
    '//# debugId=not-a-uuid',
    '//# sourceMappingURL=app.js.map',
  ]) {
    assert.equal(readDebugId(code), null, code)
  }
})

test('readSourceMapDebugId reads debugId, else debug_id', () => {
  assert.equal(readSourceMapDebugId({ debugId: ID.toUpperCase() }), ID)
  assert.equal(readSourceMapDebugId({ debug_id: ID }), ID)
  assert.equal(readSourceMapDebugId({ debugId: ID, debug_id: OTHER }), ID)
  assert.equal(readSourceMapDebugId({ debugId: 'invalid', debug_id: ID }), ID)
  for (const json of [null, undefined, 1, 'text', [], {}, { debugId: 1 }, { debugId: 'x' }]) {
    assert.equal(readSourceMapDebugId(json), null)
  }
})

test('isDebugId wants a UUID', () => {
  assert.ok(isDebugId(ID))
  assert.ok(!isDebugId(`${ID}0`))
  assert.ok(!isDebugId(null))
})
