"use client";

import { useState } from "react";

export default function ConnectPage() {
  const [name, setName] = useState("");

  const handleConnect = () => {
    if (!name.trim()) {
      alert("Enter your name first");
      return;
    }
    window.location.href = `/api/auth/google/start?name=${encodeURIComponent(name)}`;
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 20px",
        fontFamily: "sans-serif",
        color: "#14110f",
        background: "#f2ede4",
        textAlign: "center",
      }}
    >
      <h1
        style={{
          fontSize: 36,
          fontWeight: 800,
          letterSpacing: "-0.02em",
          marginBottom: 8,
        }}
      >
        Connect to Snoreboard
      </h1>
      <p
        style={{
          fontSize: 16,
          color: "#5c5650",
          maxWidth: 340,
          marginBottom: 32,
        }}
      >
        Enter your name, then connect your Google Health account to join the
        leaderboard.
      </p>

      <div style={{ width: "100%", maxWidth: 340 }}>
        <input
          type="text"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{
            width: "100%",
            padding: "14px 16px",
            fontSize: 16,
            color: "#14110f",
            background: "#ffffff",
            border: "2px solid #d8d2c8",
            borderRadius: 8,
            marginBottom: 16,
            outline: "none",
            boxSizing: "border-box",
          }}
        />

        <button
          onClick={handleConnect}
          style={{
            width: "100%",
            padding: "14px 16px",
            fontSize: 16,
            fontWeight: 700,
            color: "#f2ede4",
            background: "#14110f",
            border: "none",
            borderRadius: 8,
            cursor: "pointer",
          }}
        >
          Connect Google Health
        </button>
      </div>
    </div>
  );
}
