/**
 * The byte order mark is kept: `JSON.parse` then rejects a source map that starts with one, as
 * Errilo always did. Invalid UTF-8 is replaced, never thrown.
 */
const decoder = new TextDecoder('utf-8', { ignoreBOM: true })

/** Text of a file given as text or as UTF-8 bytes (a Node.js `Buffer` is a `Uint8Array`). */
export const textOf = (file: string | Uint8Array): string =>
  typeof file === 'string' ? file : decoder.decode(file)
