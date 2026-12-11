/** Why a minified frame is translated (`ok`) or not. */
export const FRAME_REASONS = [
  'no_debug_id',
  'bundle_missing',
  'file_missing',
  'mapping_failed',
  'ok',
] as const
export type FrameReason = (typeof FRAME_REASONS)[number]

/** What to do about it, more precise than the reason. The texts are up to the caller. */
export const DIAGNOSIS_HINT_KEYS = [
  'no_debug_id',
  'bundle_missing',
  'file_missing',
  'file_missing_bundle_object',
  'mapping_failed_invalid',
  'mapping_failed_position',
  'ok',
  'ok_not_symbolicated',
] as const
export type DiagnosisHintKey = (typeof DIAGNOSIS_HINT_KEYS)[number]

export type FrameReasonInput = {
  /** Debug ID of the file, from the event. */
  debugId: string | null
  /** A source map is known for this debug ID. */
  sourceMapEntry: boolean
  /** A minified file is known for this debug ID. */
  minifiedEntry: boolean
  /** The uploaded files that hold the source map still exist. */
  bundleStored: boolean
  /** Error met when the frame was translated, if any. */
  recordedError:
    | 'unknown_debug_id'
    | 'invalid_source_map'
    | 'position_not_found'
    | 'missing_debug_id'
    | null
  /** The frame was translated. */
  symbolicated: boolean
  /** The event as the SDK sent it could be read (its debug IDs are known). */
  payloadAvailable: boolean
}

/** Reason and hint of a frame. The whole decision is here. */
export function decideFrameReason(input: FrameReasonInput): {
  reason: FrameReason
  hint: DiagnosisHintKey
} {
  if (input.debugId === null) {
    // Without the payload, a translated frame did have a debug ID.
    if (input.symbolicated && !input.payloadAvailable) return { reason: 'ok', hint: 'ok' }
    return { reason: 'no_debug_id', hint: 'no_debug_id' }
  }
  if (!input.sourceMapEntry) {
    return input.minifiedEntry
      ? { reason: 'file_missing', hint: 'file_missing' }
      : { reason: 'bundle_missing', hint: 'bundle_missing' }
  }
  if (!input.bundleStored) return { reason: 'file_missing', hint: 'file_missing_bundle_object' }
  if (!input.symbolicated) {
    if (input.recordedError === 'invalid_source_map') {
      return { reason: 'mapping_failed', hint: 'mapping_failed_invalid' }
    }
    if (input.recordedError === 'position_not_found') {
      return { reason: 'mapping_failed', hint: 'mapping_failed_position' }
    }
  }
  return { reason: 'ok', hint: input.symbolicated ? 'ok' : 'ok_not_symbolicated' }
}
