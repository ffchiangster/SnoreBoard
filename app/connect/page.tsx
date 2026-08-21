"use client";

import { useState } from "react";

export default function ConnectPage() {
  const [name, setName] = useState("");

  const handleConnect = () => {
    if (!name.trim()) {
      alert("Enter your name first");
      return;
    }
    // Pass the name along as a query param so the OAuth start route can use it
    window.location.href = `/api/auth/google/start?name=${encodeURIComponent(name)}`;
  };

  return (
    <div style={{ maxWidth: 400, margin: "80px auto", textAlign: "center" }}>
      <h1>Connect to Snoreboard</h1>
      <p>Enter your name, then connect your Google Health account.</p>
      <input
        type="text"
        placeholder="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        style={{ padding: 8, marginBottom: 16, width: "100%" }}
      />
      <br />
      <button onClick={handleConnect} style={{ padding: "10px 20px" }}>
        Connect Google Health
      </button>
    </div>
  );
}
