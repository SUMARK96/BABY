import { createSupabaseServerClient } from "./server";
import type { EventStateRow, LiveStatsRow } from "./types";

export interface PublicEventSnapshot {
  connected: boolean;
  eventState: EventStateRow | null;
  liveStats: LiveStatsRow | null;
}

/**
 * Fetches ONLY non-secret public event state and aggregated vote counts.
 * Never touches `event_secrets` or individual `votes` rows.
 */
export async function fetchPublicEventSnapshot(): Promise<PublicEventSnapshot> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return { connected: false, eventState: null, liveStats: null };
    }

    const [eventResult, statsResult] = await Promise.all([
      supabase
        .from("event_state")
        .select(
          "id, title_ar, scheduled_reveal_at, timezone, status, is_voting_open, revealed_at, revealed_gender, revealed_name_ar, whatsapp_last_sent_at, updated_at"
        )
        .eq("id", true)
        .maybeSingle(),
      supabase
        .from("live_stats")
        .select("id, total_votes, boy_votes, girl_votes, updated_at")
        .eq("id", true)
        .maybeSingle(),
    ]);

    if (eventResult.error || statsResult.error || !eventResult.data) {
      return { connected: false, eventState: null, liveStats: null };
    }

    return {
      connected: true,
      eventState: eventResult.data as EventStateRow,
      liveStats: (statsResult.data as LiveStatsRow | null) ?? null,
    };
  } catch {
    return { connected: false, eventState: null, liveStats: null };
  }
}
