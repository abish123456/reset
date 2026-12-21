export default function Home() {
  return (
    <main style={{ maxWidth: 560, margin: "15vh auto", padding: 24 }}>
      <h1 style={{ marginBottom: 8 }}>RE:SET API</h1>
      <p style={{ color: "#6B6B6B" }}>
        This service is the thin server layer for RE:SET: things the app cannot do safely on its own device
        (account deletion, data export, scheduled summaries). It has no user interface.
      </p>
      <p>
        <a href="/api/health">/api/health</a>
      </p>
    </main>
  );
}
