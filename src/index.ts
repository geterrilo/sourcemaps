export type { TraceMap } from '@jridgewell/trace-mapping'
export { isDebugId, readDebugId, readSourceMapDebugId } from './debug-id.ts'
export {
  DIAGNOSIS_HINT_KEYS,
  type DiagnosisHintKey,
  decideFrameReason,
  FRAME_REASONS,
  type FrameReason,
  type FrameReasonInput,
} from './diagnosis.ts'
export {
  applicationOrigins,
  isApplicationJavaScriptPath,
  isDependencySource,
  originalFilename,
  resolveSource,
  urlScheme,
} from './paths.ts'
export {
  buildSourceMap,
  embeddedSource,
  type FramePosition,
  type OriginalPosition,
  originalFrame,
  type ParsedSourceMap,
  parseSourceMap,
  parseSourceMapJson,
} from './source-map.ts'
