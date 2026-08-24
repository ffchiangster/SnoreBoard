"use client";

import { useEffect, useState } from "react";

type FriendStats = {
  friendName: string;
  profilePictureUrl: string | null;
  dailyMinutesAsleep: number | null;
  weeklyAverageMinutesAsleep: number;
  weeklyTotalMinutesAsleep: number;
  nightsTrackedThisWeek: number;
};

function formatMinutes(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

export default function LeaderboardPage() {
  const [tab, setTab] = useState<"daily" | "weekly" | "weeklyTotal">("daily");
  const [daily, setDaily] = useState<FriendStats[]>([]);
  const [weekly, setWeekly] = useState<FriendStats[]>([]);
  const [weeklyTotal, setWeeklyTotal] = useState<FriendStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [crownStyle, setCrownStyle] = useState<"onHead" | "beside">("onHead");

  useEffect(() => {
    fetch("/api/leaderboard")
      .then((res) => res.json())
      .then((data) => {
        setDaily(data.daily);
        setWeekly(data.weekly);
        setWeeklyTotal(data.weeklyTotal);
        setLoading(false);
      });
  }, []);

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

      {!loading && activeList.length === 0 && (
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
              justifyContent: "space-between",
              padding: "12px 16px",
              marginBottom: 8,
              background: i === 0 ? "#f0d9a8" : "#e6e0d5",
              color: "#14110f",
              borderRadius: 8,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <strong>#{i + 1}</strong>
              <div style={{ position: "relative", width: 32, height: 32 }}>
                {/* {i === 0 && crownStyle === "onHead" && (
                  <span
                    style={{
                      position: "absolute",
                      top: -12,
                      left: "50%",
                      transform: "translateX(-50%)",
                      fontSize: 18,
                      lineHeight: 1,
                    }}
                  >
                    👑
                  </span>
                )} */}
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
            <span style={{ textAlign: "right" }}>
              {tab === "daily" ? (
                formatMinutes(friend.dailyMinutesAsleep ?? 0)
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
          </li>
        ))}
      </ol>
    </div>
  );
}
