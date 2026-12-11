/**
 * Lower case only, on purpose: `resolveSource` gives the paths Errilo groups errors by, and they
 * must not change from one version to the next.
 */
const SCHEME = /^([a-z][a-z0-9+.-]*):/

/** Scheme of a path or URL, in lower case; `null` without one (`/app/server.js`). */
export const urlScheme = (path: string): string | null =>
  SCHEME.exec(path.toLowerCase())?.[1] ?? null

/** Same result as `posix.join(posix.dirname(file), path)` of Node.js, for an absolute `file`. */
function joinToDirectoryOf(file: string, path: string): string {
  let end = file.length
  while (end > 0 && file[end - 1] === '/') end--
  const directory = file.slice(0, Math.max(0, file.lastIndexOf('/', end - 1)))
  const joined = path === '' ? directory : `${directory}/${path}`
  const segments: string[] = []
  for (const segment of joined.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') segments.pop()
    else segments.push(segment)
  }
  if (segments.length === 0) return '/'
  return `/${segments.join('/')}${joined.endsWith('/') ? '/' : ''}`
}

/**
 * Resolves the source of a position against the minified path of the frame (`base`). An absolute
 * source is kept, a relative one is resolved when the base is a URL or an absolute path, and kept
 * otherwise. Never throws.
 */
export function resolveSource(source: string, base: string | null): string {
  if (SCHEME.test(source) || source.startsWith('/') || base === null) return source
  if (SCHEME.test(base)) {
    try {
      return new URL(source, base).href
    } catch {
      return source
    }
  }
  return base.startsWith('/') ? joinToDirectoryOf(base, source) : source
}

/** File name to show for a resolved source: `webpack://app/./src/a.ts` gives `./src/a.ts`. */
export function originalFilename(source: string): string {
  const webpack = /^webpack(?:-internal)?:\/\/[^/]*\/(.*)$/.exec(source)
  if (webpack) return webpack[1] as string
  if (/^(?:https?|file):\/\//i.test(source)) {
    try {
      return new URL(source).pathname
    } catch {
      return source
    }
  }
  return source
}

/** A whole `node_modules` segment (not `my_node_modules_utils`), in a path or URL. */
const DEPENDENCY_PATH = /(?:^|[/\\])node_modules[/\\]/

/** The file is an installed dependency. */
export const isDependencySource = (source: string): boolean => DEPENDENCY_PATH.test(source)

/** JavaScript file, by the extension of its path without `?query` nor `#hash`. */
const JAVASCRIPT_FILE = /\.(?:js|mjs|cjs)$/i

function httpOrigin(value: string): string | null {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : null
  } catch {
    return null
  }
}

/**
 * Origins that serve the files of the application: the one of the page, and those of the files
 * that have a debug ID (`images`: minified path → debug ID).
 */
export function applicationOrigins(
  images: ReadonlyMap<string, string>,
  pageUrl: string | null,
): Set<string> {
  const origins = new Set<string>()
  const pageOrigin = pageUrl === null ? null : httpOrigin(pageUrl)
  if (pageOrigin) origins.add(pageOrigin)
  for (const codeFile of images.keys()) {
    const origin = httpOrigin(codeFile)
    if (origin) origins.add(origin)
  }
  return origins
}

/**
 * Whether a minified path is a JavaScript file of the application, so a file that should have a
 * debug ID: not a dependency, and either served by one of `origins` (third party scripts and
 * browser extensions are not), or an `app:`, `file:` or plain path.
 */
export function isApplicationJavaScriptPath(path: string, origins: ReadonlySet<string>): boolean {
  if (!JAVASCRIPT_FILE.test(path.replace(/[?#].*$/s, ''))) return false
  if (isDependencySource(path)) return false
  const scheme = urlScheme(path)
  if (scheme === 'http' || scheme === 'https') {
    const origin = httpOrigin(path)
    return origin !== null && origins.has(origin)
  }
  return scheme === null || scheme === 'app' || scheme === 'file'
}
