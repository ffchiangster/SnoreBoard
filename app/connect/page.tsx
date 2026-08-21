import Link from "next/link";

export default function ConnectPage() {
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
        Connect your Google Health account to join the leaderboard.
      </p>

      <Link
        href="/api/auth/google/start"
        style={{
          display: "inline-block",
          width: "100%",
          maxWidth: 340,
          padding: "14px 16px",
          fontSize: 16,
          fontWeight: 700,
          color: "#f2ede4",
          background: "#14110f",
          borderRadius: 8,
          textDecoration: "none",
        }}
      >
        Connect Google Health
      </Link>
    </div>
  );
}
