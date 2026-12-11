import { NextResponse } from "next/server";
import { REAUTH_COOKIE_NAME } from "@/lib/session";

export async function GET(req: Request) {
  const reauthorize = new URL(req.url).searchParams.get("reauthorize") === "1";
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
    response_type: "code",
    access_type: "offline",
    scope: [
      "https://www.googleapis.com/auth/googlehealth.sleep.readonly",
      "openid",
      "profile",
      "email",
    ].join(" "),
  });

  if (reauthorize) params.set("prompt", "consent");

  const response = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`
  );
  if (reauthorize) {
    response.cookies.set(REAUTH_COOKIE_NAME, "1", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 10 * 60,
    });
  }
  return response;
}