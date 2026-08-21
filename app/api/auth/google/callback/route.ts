import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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
    console.error("Token exchange failed:", tokens);
    return NextResponse.json({ error: "Token exchange failed", details: tokens }, { status: 400 });
  }

  // Get their real name from Google's userinfo endpoint
  const userinfoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const userinfo = await userinfoRes.json();
  const displayName = userinfo.name ?? "Unknown";
  const profilePictureUrl = userinfo.picture ?? null;

  // Still need Health API's identity endpoint for the healthUserId
  const identityRes = await fetch("https://health.googleapis.com/v4/users/me/identity", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const identity = await identityRes.json();

  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();

  const { error } = await supabase
    .from("connected_accounts")
    .upsert(
      {
        friend_name: displayName,
        health_user_id: identity.healthUserId,
        legacy_user_id: identity.legacyUserId,
        refresh_token: tokens.refresh_token,
        access_token: tokens.access_token,
        access_token_expires_at: expiresAt,
        profile_picture_url: profilePictureUrl,
      },
      { onConflict: "health_user_id" }
    );

  if (error) {
    console.error("Supabase insert failed:", error);
    return NextResponse.json({ error: "DB insert failed", details: error }, { status: 500 });
  }

  return NextResponse.redirect(new URL("/leaderboard", req.url));
}