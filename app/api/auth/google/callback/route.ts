import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import {
  createSessionToken,
  REAUTH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/session";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (!code) {
    return NextResponse.json({ error: "No code returned" }, { status: 400 });
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
      grant_type: "authorization_code",
    }),
  });

  const tokens = await tokenRes.json();
  if (!tokenRes.ok) {
    console.error("Token exchange failed with status:", tokenRes.status);
    return NextResponse.json({ error: "Google sign-in failed. Please try again." }, { status: 400 });
  }

  // Get their real name from Google's userinfo endpoint
  const userinfoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const userinfo = await userinfoRes.json();
  if (!userinfoRes.ok) {
    console.error("Google user profile lookup failed with status:", userinfoRes.status);
    return NextResponse.json(
      { error: "Google could not verify your profile. Please try connecting again." },
      { status: 502 }
    );
  }
  const displayName = userinfo.name ?? "Unknown";
  const profilePictureUrl = userinfo.picture ?? null;
  const email =
    typeof userinfo.email === "string" && userinfo.email_verified === true
      ? userinfo.email.trim().toLowerCase()
      : null;

  // Still need Health API's identity endpoint for the healthUserId
  const identityRes = await fetch("https://health.googleapis.com/v4/users/me/identity", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const identity = await identityRes.json();
  if (
    !identityRes.ok ||
    typeof identity.healthUserId !== "string" ||
    identity.healthUserId.length === 0
  ) {
    console.error("Google Health identity lookup failed with status:", identityRes.status);
    return NextResponse.json(
      {
        error:
          "Google sign-in succeeded, but Google Health did not return an account ID. Confirm that Health access is available for this account, then try again.",
      },
      { status: 502 }
    );
  }

  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();
  const { data: existingAccount, error: lookupError } = await supabase
    .from("connected_accounts")
    .select("refresh_token")
    .eq("health_user_id", identity.healthUserId)
    .maybeSingle();

  if (lookupError) {
    console.error("Existing account lookup failed:", lookupError);
    return NextResponse.json({ error: "Could not load existing account" }, { status: 500 });
  }

  const isReauthorizing = (await cookies()).get(REAUTH_COOKIE_NAME)?.value === "1";
  const refreshToken = isReauthorizing
    ? tokens.refresh_token
    : tokens.refresh_token ?? existingAccount?.refresh_token;
  if (!refreshToken) {
    return NextResponse.json(
      { error: "Google did not provide a refresh token. Revoke the app's access in your Google account and connect again." },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("connected_accounts")
    .upsert(
      {
        friend_name: displayName,
        health_user_id: identity.healthUserId,
        legacy_user_id: identity.legacyUserId,
        refresh_token: refreshToken,
        access_token: tokens.access_token,
        access_token_expires_at: expiresAt,
        profile_picture_url: profilePictureUrl,
      },
      { onConflict: "health_user_id" }
    );

  if (error) {
    console.error("Supabase account save failed:", error.message);
    return NextResponse.json(
      { error: "Your Google account connected, but Snoreboard could not save it. Please try again." },
      { status: 500 }
    );
  }

  const response = NextResponse.redirect(new URL("/leaderboard", req.url));
  response.cookies.set(
    SESSION_COOKIE_NAME,
    createSessionToken(identity.healthUserId, email),
    SESSION_COOKIE_OPTIONS
  );
  response.cookies.set(REAUTH_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}