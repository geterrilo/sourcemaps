import { textOf } from './text.ts'

/** Debug ID comment of the TC39 proposal (ecma426, proposals/debug-id.md). */
const DEBUG_ID_COMMENT =
  /^\/\/# debugId=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\s*$/gim

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isDebugId = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value)

/** Debug ID of a JavaScript file, in lower case: its last `//# debugId=` comment. */
export function readDebugId(file: string | Uint8Array): string | null {
  let found: string | null = null
  for (const match of textOf(file).matchAll(DEBUG_ID_COMMENT)) found = match[1] as string
  return found?.toLowerCase() ?? null
}

/** Debug ID of the parsed JSON of a source map, in lower case: `debugId`, else `debug_id`. */
export function readSourceMapDebugId(json: unknown): string | null {
  if (typeof json !== 'object' || json === null) return null
  const { debugId, debug_id } = json as { debugId?: unknown; debug_id?: unknown }
  return [debugId, debug_id].find(isDebugId)?.toLowerCase() ?? null
}
