import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { getValidAccessToken, getFreshAccessToken, fetchSleepSessions } from "@/lib/googleHealth";
import {
  getSessionHealthUserId,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/session";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function average(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export async function GET(req: Request) {
  const sessionToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const healthUserId = getSessionHealthUserId(sessionToken);
  if (!healthUserId) return sessionExpiredResponse();

  const { data: sessionAccount, error: sessionAccountError } = await supabase
    .from("connected_accounts")
    .select("id, refresh_token, access_token, access_token_expires_at")
    .eq("health_user_id", healthUserId)
    .maybeSingle();

  if (sessionAccountError) {
    console.error("Signed-in account lookup failed:", sessionAccountError);
    return NextResponse.json({ error: "Could not verify connected account" }, { status: 500 });
  }
  if (!sessionAccount) return sessionExpiredResponse();

  try {
    await getValidAccessToken(supabase, sessionAccount);
  } catch (err) {
    console.error("Signed-in account token refresh failed:", err);
    return sessionExpiredResponse();
  }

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

  let accessToken: string;
  try {
    accessToken = await getFreshAccessToken(account.refresh_token);
  } catch (err) {
    console.error(`Token refresh failed for ${friendName}:`, err);
    return NextResponse.json(
      { error: "Could not refresh the connected friend's account." },
      { status: 502 }
    );
  }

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

function sessionExpiredResponse() {
  const response = NextResponse.json(
    { error: "Your Google connection expired. Please reconnect your account." },
    { status: 401 }
  );
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    ...SESSION_COOKIE_OPTIONS,
    maxAge: 0,
  });
  return response;
}