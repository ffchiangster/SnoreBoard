import { SupabaseClient } from "@supabase/supabase-js";

export class GoogleReauthorizationRequiredError extends Error {
  constructor() {
    super("The Google refresh token has expired or been revoked.");
    this.name = "GoogleReauthorizationRequiredError";
  }
}

export async function getFreshAccessToken(refreshToken: string): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      grant_type: "refresh_token",
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Token refresh failed: ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

export interface SleepSession {
  startTime: string;
  endTime: string;
  minutesAsleep: number;
  minutesInSleepPeriod: number;
}

export async function fetchSleepSessions(
  accessToken: string,
  startISO: string,
  endISO: string
): Promise<SleepSession[]> {
  const sessions: SleepSession[] = [];
  let pageToken: string | undefined = undefined;

  do {
    const params = new URLSearchParams({
      filter: `sleep.interval.end_time >= "${startISO}" AND sleep.interval.end_time < "${endISO}"`,
      pageSize: "25", // this is also the max Google allows for sleep, so no point asking for more
    });
    if (pageToken) params.set("pageToken", pageToken);

    const res = await fetch(
      `https://health.googleapis.com/v4/users/me/dataTypes/sleep/dataPoints?${params}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    const data = await res.json();
    if (!res.ok) {
      throw new Error(`Sleep fetch failed: ${JSON.stringify(data)}`);
    }

        for (const point of data.dataPoints ?? []) {
      const summary = point.sleep?.summary;
      if (summary) {
        sessions.push({
          startTime: point.sleep.interval.startTime,
          endTime: point.sleep.interval.endTime,
          minutesAsleep: Number(summary.minutesAsleep) || 0,
          minutesInSleepPeriod: Number(summary.minutesInSleepPeriod) || 0,
        });
      }
    }

    pageToken = data.nextPageToken;
  } while (pageToken);

  return sessions;
}

export async function getValidAccessToken(
  supabase: SupabaseClient,
  account: {
    id: string;
    refresh_token: string;
    access_token: string | null;
    access_token_expires_at: string | null;
  }
): Promise<string> {
  const bufferMs = 60_000; // treat tokens as expired 60s early, to be safe
  const stillValid =
    account.access_token &&
    account.access_token_expires_at &&
    new Date(account.access_token_expires_at).getTime() - bufferMs > Date.now();

  if (stillValid) {
    return account.access_token!;
  }

  // Expired or missing — refresh it
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: account.refresh_token,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      grant_type: "refresh_token",
    }),
  });

  const tokens = await res.json();
  if (!res.ok) {
    if (tokens.error === "invalid_grant") {
      throw new GoogleReauthorizationRequiredError();
    }
    throw new Error(`Token refresh failed: ${JSON.stringify(tokens)}`);
  }

  const newExpiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();

  // Persist the fresh token so next request can reuse it
  const { error: updateError } = await supabase
    .from("connected_accounts")
    .update({
      access_token: tokens.access_token,
      access_token_expires_at: newExpiresAt,
    })
    .eq("id", account.id);

  if (updateError) {
    console.error("Failed to persist refreshed token:", updateError);
    // Not fatal — we still have a valid token for this request, just won't be cached
  }

  return tokens.access_token;
}

export function getCurrentWeekRange(now: Date = new Date()): { start: Date; end: Date } {
  const dayOfWeek = now.getDay(); // 0 = Sunday, 6 = Saturday

  const start = new Date(now);
  start.setDate(now.getDate() - dayOfWeek); // rewind to this week's Sunday
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 6); // Sunday + 6 days = Saturday
  end.setHours(23, 59, 59, 999);

  return { start, end };
}