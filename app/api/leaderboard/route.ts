import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getValidAccessToken, fetchSleepSessions, getCurrentWeekRange } from "@/lib/googleHealth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function average(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export async function GET() {
    const { data: accounts, error } = await supabase
    .from("connected_accounts")
    .select("id, friend_name, health_user_id, refresh_token, access_token, access_token_expires_at, profile_picture_url");

  if (error || !accounts) {
    return NextResponse.json({ error: "Could not load friends" }, { status: 500 });
  }

    const { start: weekStart, end: weekEnd } = getCurrentWeekRange();

  const results = await Promise.all(
    accounts.map(async (account) => {
      try {
        const accessToken = await getValidAccessToken(supabase, account);
        const sessions = await fetchSleepSessions(
          accessToken,
          weekStart.toISOString(),
          weekEnd.toISOString()
        );

        const byDay = new Map<string, number>();
        for (const s of sessions) {
          const dayKey = new Date(s.endTime).toLocaleDateString("en-CA"); // YYYY-MM-DD
          byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + s.minutesAsleep);
        }

        const mostRecentDay = [...byDay.keys()].sort().at(-1);
        const dailyTotal = mostRecentDay ? byDay.get(mostRecentDay)! : null;
        const dayTotals = [...byDay.values()];

        return {
          friendName: account.friend_name,
          healthUserId: account.health_user_id,
          profilePictureUrl: account.profile_picture_url,
          dailyMinutesAsleep: dailyTotal,
          weeklyAverageMinutesAsleep: Math.round(average(dayTotals)),
          weeklyTotalMinutesAsleep: sessions.reduce((sum, s) => sum + s.minutesAsleep, 0),
          nightsTrackedThisWeek: sessions.length,
        };
      } catch (err) {
        console.error(`Failed to fetch sleep for ${account.friend_name}:`, err);
        return {
          friendName: account.friend_name,
          profilePictureUrl: account.profile_picture_url,
          dailyMinutesAsleep: null,
          weeklyAverageMinutesAsleep: 0,
          nightsTrackedThisWeek: 0,
          weeklyTotalMinutesAsleep: 0,
        };
      }
    })
  );

  const daily = [...results]
    .filter((r) => r.dailyMinutesAsleep !== null)
    .sort((a, b) => b.dailyMinutesAsleep! - a.dailyMinutesAsleep!);

  const weekly = [...results].sort(
    (a, b) => b.weeklyAverageMinutesAsleep - a.weeklyAverageMinutesAsleep
  );

  const weeklyTotal = [...results].sort(
    (a, b) => b.weeklyTotalMinutesAsleep - a.weeklyTotalMinutesAsleep
  );

  return NextResponse.json({ daily, weekly, weeklyTotal });
}