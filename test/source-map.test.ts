import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  addMapping,
  type EncodedSourceMap,
  GenMapping,
  toEncodedMap,
} from '@jridgewell/gen-mapping'
import {
  buildSourceMap,
  embeddedSource,
  originalFrame,
  parseSourceMap,
  parseSourceMapJson,
  type TraceMap,
} from '../src/index.ts'

const fixture = (path: string) => readFileSync(join(import.meta.dirname, 'fixtures', path))

/** A real source map: two positions on line 1 of the minified file. */
function encodedMap(): EncodedSourceMap {
  const map = new GenMapping({ file: 'app.js' })
  addMapping(map, {
    generated: { line: 1, column: 0 },
    source: '../src/a.ts',
    original: { line: 10, column: 2 },
    name: 'handleClick',
  })
  addMapping(map, {
    generated: { line: 1, column: 20 },
    source: '../src/b.ts',
    original: { line: 5, column: 0 },
  })
  return toEncodedMap(map)
}

function built(json: unknown): TraceMap {
  const result = buildSourceMap(json)
  assert.ok(result.ok)
  return result.map
}

test('originalFrame maps a frame whose line and column start at 1', () => {
  const map = built(encodedMap())
  assert.deepEqual(originalFrame(map, { lineno: 1, colno: 1 }), {
    ok: true,
    position: { source: '../src/a.ts', line: 10, column: 2, name: 'handleClick' },
  })
  assert.deepEqual(originalFrame(map, { lineno: 1, colno: 21 }), {
    ok: true,
    position: { source: '../src/b.ts', line: 5, column: 0, name: null },
  })
  // No column: the first one.
  for (const colno of [null, 0, -1]) {
    assert.deepEqual(
      originalFrame(map, { lineno: 1, colno }),
      originalFrame(map, { lineno: 1, colno: 1 }),
    )
  }
})

test('originalFrame finds nothing outside of the map', () => {
  const map = built(encodedMap())
  assert.deepEqual(originalFrame(map, { lineno: 99, colno: 1 }), { ok: false })
  assert.deepEqual(originalFrame(map, { lineno: null, colno: 1 }), { ok: false })
  assert.deepEqual(originalFrame(map, { lineno: 0, colno: 1 }), { ok: false })
})

test('an index map (sections) is read like the others', () => {
  const inner = encodedMap()
  const map = built({
    version: 3,
    sections: [
      { offset: { line: 0, column: 0 }, map: inner },
      { offset: { line: 10, column: 0 }, map: inner },
    ],
  })
  const found = originalFrame(map, { lineno: 11, colno: 1 })
  assert.equal(found.ok && found.position.line, 10)
})

test('parseSourceMap reads text and bytes, and refuses the rest without throwing', () => {
  const json = JSON.stringify({ ...encodedMap(), sourcesContent: ['const é = 1', null] })
  for (const file of [json, Buffer.from(json), new TextEncoder().encode(json)]) {
    const result = parseSourceMap(file)
    assert.ok(result.ok)
    assert.equal(embeddedSource(result.map, '../src/a.ts'), 'const é = 1')
  }
  for (const file of ['not JSON', 'null', '1', '"text"', '', `\uFEFF${json}`]) {
    assert.deepEqual(parseSourceMap(file), { ok: false }, file)
    assert.deepEqual(parseSourceMap(Buffer.from(file)), { ok: false }, file)
  }
  assert.equal(parseSourceMapJson('not JSON'), null)
})

test('bytes are decoded like Buffer does, invalid UTF-8 included', () => {
  const bytes = Buffer.from([
    0x22, 0x61, 0xff, 0xe2, 0x82, 0xf0, 0x9f, 0x98, 0xed, 0xa0, 0x80, 0x22,
  ])
  assert.equal(parseSourceMapJson(bytes), JSON.parse(bytes.toString('utf8')))
})

test('embeddedSource gives the original code, null without it', () => {
  const json = { ...encodedMap(), sourceRoot: 'https://example.com/root/' }
  assert.equal(embeddedSource(built(json), '../src/a.ts'), null)
  const map = built({ ...json, sourcesContent: ['a', null] })
  assert.equal(embeddedSource(map, '../src/a.ts'), 'a')
  assert.equal(embeddedSource(map, 'https://example.com/src/a.ts'), 'a')
  assert.equal(embeddedSource(map, '../src/b.ts'), null)
  assert.equal(embeddedSource(map, 'unknown.ts'), null)
})

test('embeddedSource does not search the list of sources on each call', () => {
  const count = 100_000
  const sources = Array.from({ length: count }, (_, index) => `webpack://app/${index}.ts`)
  const sourcesContent = sources.map((_, index) => (index === count - 1 ? 'last' : null))
  const map = built({ version: 3, sources, sourcesContent, names: [], mappings: '' })
  let searches = 0
  const counting = (list: unknown[]) =>
    new Proxy(list, {
      get(target, key) {
        if (key === 'indexOf') searches++
        return Reflect.get(target, key, target)
      },
    })
  const mutable = map as unknown as { sources: unknown[]; resolvedSources: unknown[] }
  mutable.sources = counting(mutable.sources)
  mutable.resolvedSources = counting(mutable.resolvedSources)
  for (let call = 0; call < 2500; call++) {
    assert.equal(embeddedSource(map, `webpack://app/${count - 1}.ts`), 'last')
  }
  assert.equal(searches, 0)
})

test('the error of a real Vite and webpack build maps to the line that throws', () => {
  const source = readFileSync(join(import.meta.dirname, 'fixtures', 'main.source.js'), 'utf8')
  const thrown = source.split('\n').findIndex((line) => line.includes('throw new TypeError')) + 1
  for (const file of ['vite/assets/index-BKk9B9tW.js', 'webpack/main.js']) {
    const code = fixture(file).toString('utf8')
    const before = code.slice(0, code.search(/(?:throw |Type)Error/)).split('\n')
    const result = parseSourceMap(fixture(`${file}.map`))
    assert.ok(result.ok)
    const found = originalFrame(result.map, {
      lineno: before.length,
      colno: (before.at(-1) as string).length + 1,
    })
    assert.ok(found.ok)
    assert.equal(found.position.line, thrown, file)
    assert.match(
      embeddedSource(result.map, found.position.source)?.split('\n')[thrown - 1] ?? '',
      /throw new TypeError/,
    )
  }
})
