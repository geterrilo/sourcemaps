# @errilo/sourcemaps

Map minified JavaScript frames back to their source, and say why one cannot be.

This is the logic [Errilo](https://www.errilo.com/en/), an error tracker compatible with Sentry SDKs, runs on the stack traces it receives. It has no I/O and no Node.js API: it runs in Node.js, in a browser and in a Web Worker. You read the files, it reads their contents.

```sh
npm install @errilo/sourcemaps
```

## Map a frame

```js
import { embeddedSource, originalFrame, parseSourceMap, resolveSource } from '@errilo/sourcemaps'

const parsed = parseSourceMap(mapFile) // string or Uint8Array
if (parsed.ok) {
  // Line and column as a stack trace writes them: both start at 1.
  const found = originalFrame(parsed.map, { lineno: 1, colno: 4821 })
  if (found.ok) {
    const { source, line, column, name } = found.position
    resolveSource(source, 'https://example.com/assets/app.js') // https://example.com/src/cart.ts
    embeddedSource(parsed.map, source) // original code, or null without `sourcesContent`
  }
}
```

Nothing throws on a corrupt map: you get `{ ok: false }`.

**The size of a map is not limited.** A small hostile file can declare millions of lines, and the work is synchronous. Check the maps you do not trust before you build them in a process that others share.

## Read debug IDs

A debug ID links a JavaScript file to its source map, whatever their paths.

```js
import { readDebugId, readSourceMapDebugId } from '@errilo/sourcemaps'

readDebugId(jsFile) // the last `//# debugId=` comment, or null
readSourceMapDebugId(JSON.parse(mapFile)) // `debugId`, else `debug_id`, or null
```

## Say why a frame stays minified

`decideFrameReason` takes what you know about a frame and returns a `reason` with a more precise `hint`. Both are keys: the texts are yours.

| `reason`         | `hint`                       | Meaning                                                        |
| ---------------- | ---------------------------- | -------------------------------------------------------------- |
| `no_debug_id`    | `no_debug_id`                | The file has no debug ID                                       |
| `bundle_missing` | `bundle_missing`             | No file is known for this debug ID                             |
| `file_missing`   | `file_missing`               | The minified file is known, not its source map                 |
| `file_missing`   | `file_missing_bundle_object` | The source map was uploaded, but its file no longer exists     |
| `mapping_failed` | `mapping_failed_invalid`     | The source map is unreadable                                   |
| `mapping_failed` | `mapping_failed_position`    | The source map has no mapping for this position                |
| `ok`             | `ok`                         | The frame was translated                                       |
| `ok`             | `ok_not_symbolicated`        | The source map is there now, it was not when the event came in |

## Read paths

- `originalFilename(source)`: the name to show. `webpack://app/./src/a.ts` gives `./src/a.ts`.
- `isDependencySource(source)`: the file is under `node_modules`.
- `isApplicationJavaScriptPath(path, origins)`: the file should have a debug ID. Third party scripts and browser extensions are left out, by their origin (`applicationOrigins`).
- `urlScheme(path)`: `https`, `app`, `file`..., or `null`.

## License

[MIT](LICENSE)
