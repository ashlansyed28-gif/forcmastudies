import type { Metadata } from "next";
import Link from "next/link";
import { fetchPublicStreak } from "@/lib/backend-proxy";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ shareId: string }>;
}): Promise<Metadata> {
  const { shareId } = await params;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const share = await fetchPublicStreak(shareId);

  if (!share) {
    return { title: "Streak Not Available — SkillPrep" };
  }

  const title = `@${share.nickname}'s ${share.streakCount}-Day Study Streak on SkillPrep`;
  const description = "Turn phone time into focused learning for BCom, BSc & CMA.";
  const cardImg = `${appUrl}/api/streak/card/${shareId}?size=wa`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: cardImg, width: 1080, height: 1080 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [cardImg],
    },
  };
}

export default async function PublicStreakPage({
  params,
  searchParams,
}: {
  params: Promise<{ shareId: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { shareId } = await params;
  const { ref } = await searchParams;
  const share = await fetchPublicStreak(shareId);

  if (!share) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <h1 className="text-xl font-bold mb-2">This streak page is not available</h1>
          <p className="text-sm text-slate-500 mb-5">
            The student may have turned off public streak sharing or regenerated their link.
          </p>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-bold text-white"
          >
            Start your own streak
          </Link>
        </div>
      </div>
    );
  }

  const refCode = ref || share.referralCode;
  const trackSlug = share.trackSlug === "bsc" ? "bsc" : share.trackSlug === "cma" ? "cma" : "bcom";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8 bg-slate-50 dark:bg-slate-950">
      <div className="max-w-md w-full space-y-5 text-center">
        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg bg-slate-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/streak/card/${shareId}?size=wa`}
            alt={`@${share.nickname} study streak card`}
            className="w-full h-auto"
          />
        </div>

        <Link
          href={`/signup?track=${trackSlug}&ref=${encodeURIComponent(refCode)}`}
          className="w-full h-12 inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm"
        >
          Start your own streak (Bonus XP with referral)
        </Link>
      </div>
    </div>
  );
}
