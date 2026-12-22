import { cookies } from "next/headers";
import {
  VotingExperience,
  type VoteReceipt,
} from "@/components/VotingExperience";
import { fetchPublicEventSnapshot } from "@/lib/supabase/public-event";

export const dynamic = "force-dynamic";

const VOTE_COOKIE_NAME = "little_secret_vote_receipt";

function parseVoteReceipt(raw: string | undefined): VoteReceipt | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<VoteReceipt>;
    if (
      typeof parsed.voterName === "string" &&
      (parsed.prediction === "boy" || parsed.prediction === "girl")
    ) {
      return {
        voterName: parsed.voterName,
        prediction: parsed.prediction,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const [snapshot, cookieStore] = await Promise.all([
    fetchPublicEventSnapshot(),
    cookies(),
  ]);

  const initialReceipt = parseVoteReceipt(
    cookieStore.get(VOTE_COOKIE_NAME)?.value
  );

  return (
    <VotingExperience
      initialEventState={snapshot.eventState}
      initialStats={snapshot.liveStats}
      initialReceipt={initialReceipt}
    />
  );
}
