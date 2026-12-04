import { redirect } from "next/navigation";
import { fetchServerSessionUser } from "@/lib/backend-proxy";
import { LandingClient } from "@/components/landing/LandingClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await fetchServerSessionUser();
  if (user) {
    redirect(user.onboardingCompleted ? "/dashboard" : "/onboarding");
  }

  return <LandingClient />;
}
