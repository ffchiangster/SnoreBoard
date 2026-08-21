import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getFreshAccessToken, fetchSleepSessions } from "@/lib/googleHealth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function average(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export async function GET(req: Request) {
  const friendName = new URL(req.url).searchParams.get("name");
  if (!friendName) {
    return NextResponse.json({ error: "Missing ?name=" }, { status: 400 });
  }

  const { data: account, error } = await supabase
    .from("connected_accounts")
    .select("refresh_token")
    .eq("friend_name", friendName)
    .single();

  if (error || !account) {
    return NextResponse.json({ error: "Friend not found" }, { status: 404 });
  }

  const accessToken = await getFreshAccessToken(account.refresh_token);

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  // Fetch once for the full 30-day window, then slice it for both averages
  const allSessions = await fetchSleepSessions(
    accessToken,
    thirtyDaysAgo.toISOString(),
    now.toISOString()
  );

  const weekSessions = allSessions.filter(
    (s) => new Date(s.endTime) >= sevenDaysAgo
  );

  return NextResponse.json({
    friendName,
    weekly: {
      nightsTracked: weekSessions.length,
      averageMinutesAsleep: Math.round(average(weekSessions.map((s) => s.minutesAsleep))),
      sessions: weekSessions,
    },
    monthly: {
      nightsTracked: allSessions.length,
      averageMinutesAsleep: Math.round(average(allSessions.map((s) => s.minutesAsleep))),
      sessions: allSessions,
    },
  });
}