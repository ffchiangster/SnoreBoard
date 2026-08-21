import Link from "next/link";

export default function Home() {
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
          fontSize: 48,
          fontWeight: 800,
          letterSpacing: "-0.02em",
          marginBottom: 12,
        }}
      >
        🏆 Snoreboard
      </h1>
      <p
        style={{
          fontSize: 18,
          color: "#5c5650",
          maxWidth: 380,
          marginBottom: 32,
        }}
      >
        See who's actually getting their sleep — ranked, tracked, and a little
        bit competitive.
      </p>

      <div
        style={{
          display: "flex",
          gap: 16,
          flexWrap: "wrap",
          justifyContent: "center",
        }}
      >
        <Link
          href="/leaderboard"
          style={{
            padding: "14px 28px",
            background: "#14110f",
            color: "#f2ede4",
            borderRadius: 8,
            fontWeight: 700,
            textDecoration: "none",
            fontSize: 16,
          }}
        >
          View Leaderboard
        </Link>
        <Link
          href="/api/auth/google/start"
          style={{
            padding: "14px 28px",
            background: "none",
            color: "#14110f",
            border: "2px solid #14110f",
            borderRadius: 8,
            fontWeight: 700,
            textDecoration: "none",
            fontSize: 16,
          }}
        >
          Connect Your Account
        </Link>
      </div>
    </div>
  );
}
