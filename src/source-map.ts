import { FlattenMap, originalPositionFor, type TraceMap } from '@jridgewell/trace-mapping'
import { textOf } from './text.ts'

export type ParsedSourceMap = { ok: true; map: TraceMap } | { ok: false }

/** The JSON of a source map file, `null` when it is not JSON. Never throws. */
export function parseSourceMapJson(file: string | Uint8Array): unknown {
  try {
    return JSON.parse(textOf(file))
  } catch {
    return null
  }
}

/**
 * Builds a source map from its parsed JSON, index maps (`sections`) included. Never throws.
 *
 * The map gets no base URL, only its own `sourceRoot` applies: the same map can serve files seen
 * under different paths. Resolve the source of a position with `resolveSource`.
 *
 * The size of the map is not limited: a small hostile file can declare millions of lines, and the
 * work is synchronous. Check a map you do not trust before you build it in a shared process.
 */
export function buildSourceMap(json: unknown): ParsedSourceMap {
  try {
    if (typeof json !== 'object' || json === null) return { ok: false }
    return { ok: true, map: new FlattenMap(json as never) }
  } catch {
    return { ok: false }
  }
}

/** `parseSourceMapJson`, then `buildSourceMap`. */
export const parseSourceMap = (file: string | Uint8Array): ParsedSourceMap =>
  buildSourceMap(parseSourceMapJson(file))

/** Position of a frame as error trackers and stack traces write it: line and column start at 1. */
export type FramePosition = { lineno: number | null; colno: number | null }

export type OriginalPosition = {
  /** As the map names it: see `resolveSource`. */
  source: string
  /** Starts at 1. */
  line: number
  /** Starts at 0. */
  column: number
  /**
   * The identifier at this position. For a call it is the function being called, so the name of
   * the next frame towards the error, not the function this frame is in.
   */
  name: string | null
}

/**
 * Original position of a minified frame. `ok: false` without a line, without a mapping, or when
 * the map is corrupt. A missing column is read as the first one.
 */
export function originalFrame(
  map: TraceMap,
  frame: FramePosition,
): { ok: true; position: OriginalPosition } | { ok: false } {
  if (frame.lineno === null || frame.lineno < 1) return { ok: false }
  const column = frame.colno !== null && frame.colno > 0 ? frame.colno - 1 : 0
  try {
    const found = originalPositionFor(map, { line: frame.lineno, column })
    if (found.source === null || found.line === null || found.column === null) return { ok: false }
    return {
      ok: true,
      position: { source: found.source, line: found.line, column: found.column, name: found.name },
    }
  } catch {
    return { ok: false }
  }
}

/** Index of each source in `sources`, then in `resolvedSources` (first occurrence), by map. */
const sourceIndexes = new WeakMap<TraceMap, Map<string, number>>()

/**
 * Finds the same source as `sourceContentFor` of trace-mapping, with a table built once by map:
 * `sourceContentFor` searches the whole list on each call, which takes seconds for the stack traces
 * of a map with 100,000 sources.
 */
function indexesOf(map: TraceMap): Map<string, number> {
  const known = sourceIndexes.get(map)
  if (known) return known
  const table = new Map<string, number>()
  for (const list of [map.sources, map.resolvedSources] as (readonly unknown[])[]) {
    for (let index = 0; index < list.length; index++) {
      const item = list[index]
      if (typeof item === 'string' && !table.has(item)) table.set(item, index)
    }
  }
  sourceIndexes.set(map, table)
  return table
}

/** Original code of a source (`OriginalPosition.source`) embedded in the map, `null` without it. */
export function embeddedSource(map: TraceMap, source: string): string | null {
  const { sourcesContent } = map
  if (sourcesContent == null) return null
  const index = indexesOf(map).get(source)
  const content = index === undefined ? null : sourcesContent[index]
  return typeof content === 'string' ? content : null
}
