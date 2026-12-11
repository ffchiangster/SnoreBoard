import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import {
  getValidAccessToken,
  fetchSleepSessions,
  getCurrentWeekRange,
  GoogleReauthorizationRequiredError,
  type SleepSession,
} from "@/lib/googleHealth";
import {
  getSessionIdentity,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/session";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const MIN_MAIN_SLEEP_PERIOD_MINUTES = 180;

type AccountStats = {
  friendName: string;
  healthUserId?: string;
  profilePictureUrl: string | null;
  connectionStatus: "available" | "reauthorization_required" | "unavailable";
  dailyMinutesAsleep: number | null;
  mainSleepSession: SleepSession | null;
  dailySessions: SleepSession[];
  weeklyAverageMinutesAsleep: number;
  weeklyTotalMinutesAsleep: number;
  nightsTrackedThisWeek: number;
};

function average(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function getMainSleepSession(sessions: SleepSession[]): SleepSession | null {
  const mainSleepCandidates = sessions.filter(
    (session) =>
      session.minutesInSleepPeriod >= MIN_MAIN_SLEEP_PERIOD_MINUTES
  );
  const candidates =
    mainSleepCandidates.length > 0 ? mainSleepCandidates : sessions;

  return (
    [...candidates].sort(
      (a, b) =>
        b.minutesInSleepPeriod - a.minutesInSleepPeriod ||
        b.minutesAsleep - a.minutesAsleep
    )[0] ?? null
  );
}

export async function GET() {
  const sessionToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const identity = getSessionIdentity(sessionToken);
  const healthUserId = identity?.healthUserId;
  if (!healthUserId) return sessionExpiredResponse();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const isAdmin = Boolean(adminEmail && identity.email === adminEmail);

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
    if (err instanceof GoogleReauthorizationRequiredError) {
      return sessionExpiredResponse();
    }

    console.error("Signed-in account token refresh failed:", err);
    return NextResponse.json(
      { error: "Could not refresh your Google connection. Please try again." },
      { status: 503 }
    );
  }

    const { data: accounts, error } = await supabase
    .from("connected_accounts")
    .select("id, friend_name, health_user_id, refresh_token, access_token, access_token_expires_at, profile_picture_url");

  if (error || !accounts) {
    return NextResponse.json({ error: "Could not load friends" }, { status: 500 });
  }

  const now = new Date();
  const { start: weekStart } = getCurrentWeekRange(now);

  const results: AccountStats[] = await Promise.all(
    accounts.map(async (account) => {
      try {
        const accessToken = await getValidAccessToken(supabase, account);
        const fetchedSessions = await fetchSleepSessions(
          accessToken,
          weekStart.toISOString(),
          now.toISOString()
        );
        const sessions = fetchedSessions.filter(
          (session) => new Date(session.endTime).getTime() <= now.getTime()
        );

        const byDay = new Map<string, number>();
        for (const s of sessions) {
          const dayKey = new Date(s.endTime).toLocaleDateString("en-CA"); // YYYY-MM-DD
          byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + s.minutesAsleep);
        }

        const mainSleepDays = new Set(
          sessions
            .filter(
              (session) =>
                session.minutesInSleepPeriod >= MIN_MAIN_SLEEP_PERIOD_MINUTES
            )
            .map((session) =>
              new Date(session.endTime).toLocaleDateString("en-CA")
            )
        );
        const sortedDays = [...byDay.keys()].sort().reverse();
        const mostRecentDay =
          sortedDays.find((day) => mainSleepDays.has(day)) ?? sortedDays[0];
        const dailySessions = mostRecentDay
          ? sessions
              .filter(
                (session) =>
                  new Date(session.endTime).toLocaleDateString("en-CA") ===
                  mostRecentDay
              )
              .sort(
                (a, b) =>
                  new Date(a.startTime).getTime() -
                  new Date(b.startTime).getTime()
              )
          : [];
        const mainSleepSession = getMainSleepSession(dailySessions);
        const dayTotals = [...byDay.values()];

        return {
          friendName: account.friend_name,
          healthUserId: account.health_user_id,
          profilePictureUrl: account.profile_picture_url,
          connectionStatus: "available",
          dailyMinutesAsleep: mainSleepSession?.minutesAsleep ?? null,
          mainSleepSession,
          dailySessions,
          weeklyAverageMinutesAsleep: Math.round(average(dayTotals)),
          weeklyTotalMinutesAsleep: sessions.reduce((sum, s) => sum + s.minutesAsleep, 0),
          nightsTrackedThisWeek: sessions.length,
        };
      } catch (err) {
        const connectionStatus =
          err instanceof GoogleReauthorizationRequiredError
            ? "reauthorization_required"
            : "unavailable";
        if (connectionStatus === "unavailable") {
          console.error(`Failed to fetch sleep for ${account.friend_name}:`, err);
        }
        return {
          friendName: account.friend_name,
          profilePictureUrl: account.profile_picture_url,
          connectionStatus,
          dailyMinutesAsleep: null,
          mainSleepSession: null,
          dailySessions: [],
          weeklyAverageMinutesAsleep: 0,
          nightsTrackedThisWeek: 0,
          weeklyTotalMinutesAsleep: 0,
        };
      }
    })
  );

  const availableResults = results.filter(
    (result) => result.connectionStatus === "available"
  );
  const connectionIssues = results
    .filter((result) => result.connectionStatus !== "available")
    .map(({ friendName, connectionStatus }) => ({
      friendName,
      connectionStatus,
    }));

  const daily = [...availableResults]
    .filter((r) => r.dailyMinutesAsleep !== null)
    .sort((a, b) => b.dailyMinutesAsleep! - a.dailyMinutesAsleep!);

  const weekly = [...availableResults].sort(
    (a, b) => b.weeklyAverageMinutesAsleep - a.weeklyAverageMinutesAsleep
  );

  const weeklyTotal = [...availableResults].sort(
    (a, b) => b.weeklyTotalMinutesAsleep - a.weeklyTotalMinutesAsleep
  );

  return NextResponse.json({
    daily,
    weekly,
    weeklyTotal,
    isAdmin,
    connectionIssues: isAdmin ? connectionIssues : [],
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