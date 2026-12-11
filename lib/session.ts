import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "snoreboard_session";
export const REAUTH_COOKIE_NAME = "snoreboard_reauth";

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 180,
};

export type SessionIdentity = {
  healthUserId: string;
  email: string | null;
};

function sign(value: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required");
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function createSessionToken(
  healthUserId: string,
  email: string | null
): string {
  const identity: SessionIdentity = {
    healthUserId,
    email: email?.trim().toLowerCase() || null,
  };
  const encodedIdentity = Buffer.from(JSON.stringify(identity)).toString(
    "base64url"
  );
  return `${encodedIdentity}.${sign(encodedIdentity)}`;
}

export function getSessionIdentity(token?: string): SessionIdentity | null {
  if (!token) return null;

  const [encodedIdentity, signature, extra] = token.split(".");
  if (!encodedIdentity || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(encodedIdentity));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return null;
  }

  const decodedIdentity = Buffer.from(encodedIdentity, "base64url").toString();
  try {
    const identity = JSON.parse(decodedIdentity) as Partial<SessionIdentity>;
    if (typeof identity.healthUserId !== "string" || !identity.healthUserId) {
      return null;
    }

    return {
      healthUserId: identity.healthUserId,
      email:
        typeof identity.email === "string"
          ? identity.email.trim().toLowerCase()
          : null,
    };
  } catch {
    return decodedIdentity ? { healthUserId: decodedIdentity, email: null } : null;
  }
}

export function getSessionHealthUserId(token?: string): string | null {
  return getSessionIdentity(token)?.healthUserId ?? null;
}