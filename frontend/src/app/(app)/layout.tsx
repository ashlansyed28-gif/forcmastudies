import { redirect } from "next/navigation";
import { fetchServerSessionUser } from "@/lib/backend-proxy";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await fetchServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.onboardingCompleted) {
    redirect("/onboarding");
  }

  return (
    <AppShell
      user={{
        nickname: user.nickname,
        role: user.role,
        trackSlug: user.trackSlug,
        avatarId: user.avatarId,
        semester: user.semester ?? 1,
        fontSizeScale: user.fontSizeScale || "normal",
      }}
    >
      {children}
    </AppShell>
  );
}
