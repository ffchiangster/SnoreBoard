"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type FriendStats = {
  friendName: string;
  profilePictureUrl: string | null;
  dailyMinutesAsleep: number | null;
  mainSleepSession: SleepSession | null;
  dailySessions: SleepSession[];
  weeklyAverageMinutesAsleep: number;
  weeklyTotalMinutesAsleep: number;
  nightsTrackedThisWeek: number;
};

type SleepSession = {
  startTime: string;
  endTime: string;
  minutesAsleep: number;
  minutesInSleepPeriod: number;
};

type ConnectionIssue = {
  friendName: string;
  connectionStatus: "reauthorization_required" | "unavailable";
};

function formatMinutes(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function formatTime(time: string): string {
  return new Date(time).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function LeaderboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"daily" | "weekly" | "weeklyTotal">("daily");
  const [daily, setDaily] = useState<FriendStats[]>([]);
  const [weekly, setWeekly] = useState<FriendStats[]>([]);
  const [weeklyTotal, setWeeklyTotal] = useState<FriendStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [crownStyle, setCrownStyle] = useState<"onHead" | "beside">("onHead");
  const [isAdmin, setIsAdmin] = useState(false);
  const [viewMode, setViewMode] = useState<"regular" | "admin">("regular");
  const [connectionIssues, setConnectionIssues] = useState<ConnectionIssue[]>([]);
  const [expandedFriends, setExpandedFriends] = useState<Set<string>>(
    () => new Set()
  );

  useEffect(() => {
    fetch("/api/leaderboard")
      .then(async (res) => {
        if (res.status === 401) {
          router.push("/api/auth/google/start?reauthorize=1");
          return null;
        }
        if (!res.ok) {
          throw new Error("Could not load the leaderboard. Please try again.");
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        setDaily(data.daily);
        setWeekly(data.weekly);
        setWeeklyTotal(data.weeklyTotal);
        setIsAdmin(data.isAdmin);
        setConnectionIssues(data.connectionIssues);
        setLoadError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        setLoadError(
          err instanceof Error
            ? err.message
            : "Could not load the leaderboard. Please try again."
        );
        setLoading(false);
      });
  }, [router]);

  const activeList =
    tab === "daily" ? daily : tab === "weekly" ? weekly : weeklyTotal;

  const tabStyle = (isActive: boolean) => ({
    flex: 1,
    padding: 12,
    fontWeight: isActive ? (700 as const) : (600 as const),
    color: isActive ? "#14110f" : "#5c5650",
    borderBottom: isActive ? "3px solid #14110f" : "1px solid #d8d2c8",
    background: "none",
    cursor: "pointer",
    fontSize: 15,
  });

  return (
    <div
      style={{
        maxWidth: 500,
        margin: "0 auto",
        minHeight: "100vh",
        padding: "40px 20px",
        fontFamily: "sans-serif",
        color: "#14110f",
        background: "#f2ede4",
      }}
    >
      <h1
        style={{
          textAlign: "center",
          color: "#14110f",
          fontWeight: 800,
          letterSpacing: "-0.02em",
        }}
      >
        🏆 Snoreboard
      </h1>

      <div style={{ display: "flex", marginBottom: 20 }}>
        <button
          onClick={() => setTab("daily")}
          style={tabStyle(tab === "daily")}
        >
          Last Night
        </button>
        <button
          onClick={() => setTab("weekly")}
          style={tabStyle(tab === "weekly")}
        >
          Weekly Average
        </button>
        <button
          onClick={() => setTab("weeklyTotal")}
          style={tabStyle(tab === "weeklyTotal")}
        >
          Weekly Total
        </button>
      </div>
      {isAdmin && (
        <button
          type="button"
          aria-label="Toggle admin view"
          aria-pressed={viewMode === "admin"}
          onClick={() =>
            setViewMode((mode) =>
              mode === "admin" ? "regular" : "admin"
            )
          }
          style={{
            position: "fixed",
            right: 20,
            bottom: 20,
            zIndex: 10,
            padding: "10px 16px",
            border: "1px solid #d8d2c8",
            borderRadius: 999,
            background: viewMode === "admin" ? "#14110f" : "#e6e0d5",
            color: viewMode === "admin" ? "#f2ede4" : "#14110f",
            boxShadow: "0 2px 8px rgba(20, 17, 15, 0.18)",
            cursor: "pointer",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Admin view {viewMode === "admin" ? "On" : "Off"}
        </button>
      )}
      {/* <div style={{ textAlign: "center", marginBottom: 16 }}>
        <button
          onClick={() =>
            setCrownStyle(crownStyle === "onHead" ? "beside" : "onHead")
          }
          style={{
            fontSize: 13,
            color: "#5c5650",
            background: "none",
            border: "1px solid #d8d2c8",
            borderRadius: 6,
            padding: "6px 12px",
            cursor: "pointer",
          }}
        >
          Crown style: {crownStyle === "onHead" ? "On head" : "Beside name"}{" "}
          (tap to switch)
        </button>
      </div> */}

      {loading && (
        <p style={{ textAlign: "center", color: "#14110f" }}>Loading...</p>
      )}

      {loadError && (
        <p role="alert" style={{ textAlign: "center", color: "#5c5650" }}>
          {loadError}
        </p>
      )}

      {!loading && !loadError && activeList.length === 0 && (
        <p style={{ textAlign: "center", color: "#14110f" }}>
          No data yet — check back after a night&apos;s sleep!
        </p>
      )}

      <ol style={{ listStyle: "none", padding: 0 }}>
        {activeList.map((friend, i) => (
          <li
            key={friend.friendName}
            style={{
              display: "flex",
              flexDirection: "column",
              padding: "12px 16px",
              marginBottom: 8,
              background: i === 0 ? "#f0d9a8" : "#e6e0d5",
              color: "#14110f",
              borderRadius: 8,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <strong>#{i + 1}</strong>
                <div style={{ position: "relative", width: 32, height: 32 }}>
                  {friend.profilePictureUrl ? (
                    <img
                      src={friend.profilePictureUrl}
                      alt={friend.friendName}
                      referrerPolicy="no-referrer"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        background: "#d8d2c8",
                      }}
                    />
                  )}
                </div>
                {friend.friendName}
                {i === 0 && crownStyle === "beside" && (
                  <span style={{ fontSize: 16 }}>👑</span>
                )}
              </span>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  textAlign: "right",
                }}
              >
                <span>
                  {tab === "daily" ? (
                    <>
                      {formatMinutes(friend.dailyMinutesAsleep ?? 0)}
                      <br />
                      <span style={{ fontSize: 12, color: "#5c5650" }}>
                        Main sleep
                      </span>
                    </>
                  ) : tab === "weekly" ? (
                    <>
                      {formatMinutes(friend.weeklyAverageMinutesAsleep)} avg
                      <br />
                      <span style={{ fontSize: 12, color: "#5c5650" }}>
                        {friend.nightsTrackedThisWeek}{" "}
                        {friend.nightsTrackedThisWeek === 1
                          ? "session"
                          : "sessions"}
                      </span>
                    </>
                  ) : (
                    <>
                      {formatMinutes(friend.weeklyTotalMinutesAsleep)} total
                      <br />
                      <span style={{ fontSize: 12, color: "#5c5650" }}>
                        {friend.nightsTrackedThisWeek}{" "}
                        {friend.nightsTrackedThisWeek === 1
                          ? "session"
                          : "sessions"}
                      </span>
                    </>
                  )}
                </span>
                {tab === "daily" && friend.dailySessions.length > 1 && (
                  <button
                    type="button"
                    aria-label={`${expandedFriends.has(friend.friendName) ? "Hide" : "Show"} ${friend.dailySessions.length - 1} other sleep sessions for ${friend.friendName}`}
                    aria-expanded={expandedFriends.has(friend.friendName)}
                    onClick={() =>
                      setExpandedFriends((expanded) => {
                        const next = new Set(expanded);
                        if (next.has(friend.friendName)) {
                          next.delete(friend.friendName);
                        } else {
                          next.add(friend.friendName);
                        }
                        return next;
                      })
                    }
                    style={{
                      width: 32,
                      height: 32,
                      border: "none",
                      borderRadius: "50%",
                      background: "transparent",
                      color: "#14110f",
                      cursor: "pointer",
                      fontSize: 20,
                      lineHeight: 1,
                    }}
                  >
                    {expandedFriends.has(friend.friendName) ? "⌃" : "⌄"}
                  </button>
                )}
              </span>
            </div>
            {tab === "daily" &&
              expandedFriends.has(friend.friendName) &&
              friend.mainSleepSession &&
              friend.dailySessions.length > 1 && (
                <ul
                  style={{
                    listStyle: "none",
                    margin: "12px 0 0 42px",
                    padding: "8px 0 0",
                    borderTop: "1px solid #d8d2c8",
                  }}
                >
                  {friend.dailySessions
                    .filter(
                      (session) =>
                        session.startTime !==
                          friend.mainSleepSession?.startTime ||
                        session.endTime !== friend.mainSleepSession?.endTime
                    )
                    .map((session) => (
                      <li
                        key={`${session.startTime}-${session.endTime}`}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          padding: "6px 0",
                          fontSize: 13,
                        }}
                      >
                        <span>
                          Other session · {formatTime(session.startTime)}–
                          {formatTime(session.endTime)}
                        </span>
                        <span>{formatMinutes(session.minutesAsleep)}</span>
                      </li>
                    ))}
                </ul>
              )}
          </li>
        ))}
      </ol>
      {isAdmin && viewMode === "admin" && (
        <div
          role="status"
          style={{
            marginTop: 16,
            marginBottom: 72,
            padding: "12px 16px",
            borderRadius: 8,
            background: "#e6e0d5",
            color: "#5c5650",
            fontSize: 13,
          }}
        >
          <strong style={{ color: "#14110f" }}>
            {connectionIssues.length > 0
              ? "Some sleep data is unavailable:"
              : "No connection failures."}
          </strong>
          {connectionIssues.length > 0 && (
            <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
              {connectionIssues.map((issue) => (
                <li key={issue.friendName}>
                  {issue.connectionStatus === "reauthorization_required"
                    ? `${issue.friendName}'s Google connection expired or was revoked. They need to reconnect.`
                    : `Could not load ${issue.friendName}'s sleep data.`}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
