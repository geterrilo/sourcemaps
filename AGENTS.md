# AGENTS.md

Rules for any AI coding agent working on this repository, and for the people who drive them. Human contributors: read [CONTRIBUTING.md](CONTRIBUTING.md) too.

## Project

`@errilo/sourcemaps`: the pure source map logic that Errilo runs on the events it receives, also used in the browser. Public repository, MIT.

## Hard rules

- **No I/O and no Node.js API in `src/`**: no `node:` import, no `Buffer`, no `process`. Files come in as `string` or `Uint8Array`. `tsconfig.build.json` has no Node.js types, and `scripts/check-package.ts` checks the build.
- **One dependency**: `@jridgewell/trace-mapping`.
- **Results are stable.** Errilo groups errors by the paths and names computed here: a different result for the same input splits existing issues. Such a change is a `fix!` or `feat!`, and says what changes.
- **Never throws on a file**: a corrupt map or an invalid URL gives `{ ok: false }`, `null` or the input unchanged.
- **Input is hostile**: paths and maps come from the events and files of anyone. No regular expression with quadratic backtracking, no search of a whole list for each frame.
- **Nothing private**: no detail of how Errilo stores or limits source maps, no link to a private repository.
- **Everything is in English**: issues, pull requests, commits, docs and code comments.
- **Oxlint lints, Biome formats.** Biome's linter stays disabled.
- **Workflows only get `contents: read`**, except `release.yml`.
- **No AI attribution**: no `Co-Authored-By` trailer for an AI, no "Generated with..." line.

## Layout

- `src/source-map.ts`: parse and build a map, original position of a frame, embedded source.
- `src/paths.ts`: resolve and show a source, dependencies, files of the application.
- `src/debug-id.ts`: debug ID of a JavaScript file and of a source map.
- `src/diagnosis.ts`: reason and hint of a frame.
- `test/fixtures/`: real Vite and webpack builds of `main.source.js`, never edited.
- `scripts/oldest-node.mjs`: runs the built package on the oldest Node.js of `engines` (CI). Plain JavaScript: that version does not run TypeScript.

## Checks before a commit

`pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm check:package`
