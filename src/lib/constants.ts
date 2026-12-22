export const EVENT_CONFIG = {
  titleAr: "سرّنا الصغير",
  // December 25, 2026 at 9:00 PM Asia/Dubai (UTC+4)
  scheduledRevealIso: "2026-12-25T21:00:00+04:00",
  timezone: "Asia/Dubai",
  timezoneLabelAr: "بتوقيت دبي",
  countdownDurationSeconds: 10,
} as const;

export const STORAGE_KEYS = {
  participantToken: "little_secret_participant_token",
} as const;

export const REALTIME_CHANNELS = {
  eventState: "little-secret-event-state",
  liveStats: "little-secret-live-stats",
} as const;
