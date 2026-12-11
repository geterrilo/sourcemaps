import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  DIAGNOSIS_HINT_KEYS,
  type DiagnosisHintKey,
  decideFrameReason,
  FRAME_REASONS,
  type FrameReason,
  type FrameReasonInput,
} from '../src/index.ts'

/** A frame translated with a complete bundle: each case changes it. */
const base: FrameReasonInput = {
  debugId: '3f2a9c1e-5b7d-4e8a-9c1d-2b6f8a0e4d71',
  sourceMapEntry: true,
  minifiedEntry: true,
  bundleStored: true,
  recordedError: null,
  symbolicated: true,
  payloadAvailable: true,
}

const cases: [string, Partial<FrameReasonInput>, FrameReason, DiagnosisHintKey][] = [
  ['translated frame', {}, 'ok', 'ok'],
  ['no debug ID', { debugId: null, symbolicated: false }, 'no_debug_id', 'no_debug_id'],
  [
    'no debug ID, payload gone, translated frame',
    { debugId: null, payloadAvailable: false },
    'ok',
    'ok',
  ],
  [
    'no debug ID, payload gone, minified frame',
    { debugId: null, symbolicated: false, payloadAvailable: false },
    'no_debug_id',
    'no_debug_id',
  ],
  [
    'unknown debug ID',
    { sourceMapEntry: false, minifiedEntry: false, symbolicated: false },
    'bundle_missing',
    'bundle_missing',
  ],
  [
    'minified file without its source map',
    { sourceMapEntry: false, symbolicated: false },
    'file_missing',
    'file_missing',
  ],
  [
    'uploaded files gone',
    { bundleStored: false, symbolicated: false },
    'file_missing',
    'file_missing_bundle_object',
  ],
  [
    'unreadable source map',
    { symbolicated: false, recordedError: 'invalid_source_map' },
    'mapping_failed',
    'mapping_failed_invalid',
  ],
  [
    'position without a mapping',
    { symbolicated: false, recordedError: 'position_not_found' },
    'mapping_failed',
    'mapping_failed_position',
  ],
  ['recorded error, but translated frame', { recordedError: 'position_not_found' }, 'ok', 'ok'],
  [
    'debug ID unknown at the time, source map sent since',
    { symbolicated: false, recordedError: 'unknown_debug_id' },
    'ok',
    'ok_not_symbolicated',
  ],
  ['event older than the source map', { symbolicated: false }, 'ok', 'ok_not_symbolicated'],
]

for (const [name, override, reason, hint] of cases) {
  test(`decideFrameReason: ${name}`, () => {
    assert.deepEqual(decideFrameReason({ ...base, ...override }), { reason, hint })
  })
}

test('every reason and every hint has a case', () => {
  assert.deepEqual(new Set(cases.map(([, , reason]) => reason)), new Set(FRAME_REASONS))
  assert.deepEqual(new Set(cases.map(([, , , hint]) => hint)), new Set(DIAGNOSIS_HINT_KEYS))
})
