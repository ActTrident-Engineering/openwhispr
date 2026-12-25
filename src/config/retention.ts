/**
 * Mutter keeps recordings "Forever" by default. Stored as a large day count so
 * every `audioRetentionDays > 0` check keeps saving audio; the main-process
 * sweep skips it. Must match AUDIO_RETENTION_FOREVER_DAYS in
 * src/helpers/retentionSettings.js.
 */
export const AUDIO_RETENTION_FOREVER_DAYS = 36500;
