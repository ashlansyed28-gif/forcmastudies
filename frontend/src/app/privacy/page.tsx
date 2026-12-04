import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/" className="text-sm font-semibold text-blue-600 hover:underline">
        ← Back to SkillPrep
      </Link>
      <h1 className="text-3xl font-extrabold mt-4 mb-2">SkillPrep Privacy Policy</h1>
      <p className="text-sm text-slate-500 mb-6">Aligned with India&apos;s Digital Personal Data Protection (DPDP) Act principles</p>

      <div className="space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">1. Data We Collect</h2>
          <p>
            We collect only what is necessary to run your study workspace: your email address,
            hashed password (never stored in plain text), chosen degree track, semester, nickname,
            avatar, and your study actions (mock test answers, bookmarks, retry queue, and activity
            timeline).
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">2. Student Ownership & No Selling</h2>
          <p>
            Your study activity belongs exclusively to you. SkillPrep never sells or shares personal
            student data with advertisers or third parties. Only anonymous, aggregate statistics may
            be viewed by platform admins to improve question quality.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">3. Public Streak Sharing (Off by Default)</h2>
          <p>
            Public streak links are disabled by default. When you choose to enable sharing, the
            public card displays only your nickname, avatar, track, and streak count—never your
            real name, email, or test scores. You can turn sharing off or regenerate the link at any
            time.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1">4. Export & Deletion Rights</h2>
          <p>
            You can export all your personal and activity data (JSON or CSV), clear your activity
            history, or permanently delete your account and all associated records at any time from
            your Profile page.
          </p>
        </section>
      </div>
    </div>
  );
}
