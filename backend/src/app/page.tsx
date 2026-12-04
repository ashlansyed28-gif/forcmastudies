import React from "react";

export default function BackendStatusPage() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 32 }}>
      <h1>SkillPrep API Backend (Render + Supabase)</h1>
      <p>Health check: /api/health</p>
    </main>
  );
}
