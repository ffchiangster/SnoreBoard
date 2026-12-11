import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionHealthUserId, SESSION_COOKIE_NAME } from "@/lib/session";

export default async function LeaderboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!getSessionHealthUserId(token)) redirect("/");

  return children;
}