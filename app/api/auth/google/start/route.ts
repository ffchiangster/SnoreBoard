import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name") ?? "unnamed";

  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: "https://www.googleapis.com/auth/googlehealth.sleep.readonly",
    state: name, // <-- carries the name through Google's redirect and back
  });

  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`
  );
}