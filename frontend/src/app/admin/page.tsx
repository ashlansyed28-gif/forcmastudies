import { redirect } from "next/navigation";
import { fetchServerSessionUser } from "@/lib/backend-proxy";
import { AppShell } from "@/components/layout/AppShell";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await fetchServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "admin") {
    redirect("/dashboard");
  }

  return (
    <AppShell
      user={{
        nickname: user.nickname,
        role: user.role,
        trackSlug: user.trackSlug,
        avatarId: user.avatarId,
        semester: user.semester ?? 1,
      }}
    >
      <AdminClient />
    </AppShell>
  );
}
