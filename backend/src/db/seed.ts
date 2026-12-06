import { eq } from "drizzle-orm";
import {
  db,
  tracks,
  subjects,
  topics,
  questions,
  notes,
  lessons,
  careerRoadmaps,
  tests,
  badges,
  users,
  userSettings,
  streaks,
  xpEvents,
} from "./index";
import { BCOM_LESSONS, BCOM_QUESTIONS, BCOM_ROADMAP, BCOM_SUBJECTS } from "./seed-data-bcom";
import { BSC_LESSONS, BSC_QUESTIONS, BSC_ROADMAP, BSC_SUBJECTS } from "./seed-data-bsc";
import { CMA_LESSONS, CMA_QUESTIONS, CMA_ROADMAP, CMA_SUBJECTS } from "./seed-data-cma";
import { seedPhase3And4 } from "./seed-phase3-4";
import { seedAllCourseSubjects } from "./seed-all-subjects";
import { seedAllTrickLessons } from "./seed-tricks-lessons";
import { seedCma2022Papers } from "./cma-2022/seed-cma-papers";
import { seedLiveEngineDefaults } from "../lib/live-engine/pipeline";
import { generateShortCode, hashPassword } from "../lib/auth/crypto";

async function seedTrackContent(
  trackSlug: "bcom" | "bsc" | "cma",
  trackName: string,
  accentColor: string,
  description: string,
  seedSubjects: typeof BCOM_SUBJECTS,
  seedQuestions: typeof BCOM_QUESTIONS,
  seedLessons: typeof BCOM_LESSONS,
  seedRoadmap: typeof BCOM_ROADMAP
) {
  let [track] = await db.select().from(tracks).where(eq(tracks.slug, trackSlug)).limit(1);
  if (!track) {
    [track] = await db
      .insert(tracks)
      .values({ slug: trackSlug, name: trackName, accentColor, description })
      .returning();
  }

  const subjectMap = new Map<string, number>();
  const topicMap = new Map<string, number>();

  for (let sIdx = 0; sIdx < seedSubjects.length; sIdx++) {
    const s = seedSubjects[sIdx];
    const existingSub = await db
      .select()
      .from(subjects)
      .where(eq(subjects.slug, s.slug))
      .limit(1);

    let subId: number;
    if (existingSub.length > 0) {
      subId = existingSub[0].id;
    } else {
      const [insertedSub] = await db
        .insert(subjects)
        .values({
          trackId: track.id,
          semester: s.semester,
          name: s.name,
          slug: s.slug,
          description: s.description,
          orderIndex: sIdx,
        })
        .returning();
      subId = insertedSub.id;
    }
    subjectMap.set(s.slug, subId);

    for (let tIdx = 0; tIdx < s.topics.length; tIdx++) {
      const t = s.topics[tIdx];
      const existingTop = await db
        .select()
        .from(topics)
        .where(eq(topics.slug, t.slug))
        .limit(1);

      let topId: number;
      if (existingTop.length > 0) {
        topId = existingTop[0].id;
      } else {
        const [insertedTop] = await db
          .insert(topics)
          .values({
            subjectId: subId,
            name: t.name,
            slug: t.slug,
            isImportant: tIdx === 0 || tIdx === 2 || tIdx === 4,
            orderIndex: tIdx,
          })
          .returning();
        topId = insertedTop.id;
      }
      topicMap.set(t.slug, topId);
    }
  }

  // Insert questions only if track has none yet
  const existingQuestions = await db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.trackId, track.id))
    .limit(1);

  if (existingQuestions.length === 0) {
    for (const q of seedQuestions) {
      const subId = subjectMap.get(q.subjectSlug)!;
      const topId = topicMap.get(q.topicSlug)!;
      await db.insert(questions).values({
        trackId: track.id,
        subjectId: subId,
        topicId: topId,
        text: q.text,
        optionsJson: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        difficulty: q.difficulty,
        yearTag: q.yearTag,
        frequencyCount: q.frequencyCount,
        sourceType: q.sourceType,
      });
    }
  }

  // Insert lessons if none exist for track
  const existingLessons = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.trackId, track.id))
    .limit(1);

  if (existingLessons.length === 0) {
    for (let lIdx = 0; lIdx < seedLessons.length; lIdx++) {
      const l = seedLessons[lIdx];
      await db.insert(lessons).values({
        trackId: track.id,
        subjectId: subjectMap.get(l.subjectSlug)!,
        topicId: topicMap.get(l.topicSlug)!,
        title: l.title,
        summary: l.summary,
        cardsJson: l.cards,
        durationMins: l.durationMins,
        orderIndex: lIdx,
      });
    }
  }

  // Insert career roadmap if none exists for track
  const existingRoadmap = await db
    .select({ id: careerRoadmaps.id })
    .from(careerRoadmaps)
    .where(eq(careerRoadmaps.trackId, track.id))
    .limit(1);

  if (existingRoadmap.length === 0) {
    await db.insert(careerRoadmaps).values({
      trackId: track.id,
      title: seedRoadmap.title,
      summary: seedRoadmap.summary,
      stepsJson: seedRoadmap.steps,
    });
  }

  // Insert sample notes & PYP practice sheets if none exist
  const existingNotes = await db
    .select({ id: notes.id })
    .from(notes)
    .where(eq(notes.trackId, track.id))
    .limit(1);

  if (existingNotes.length === 0) {
    const firstSub = seedSubjects[0];
    const secondSub = seedSubjects[1];
    await db.insert(notes).values([
      {
        trackId: track.id,
        subjectId: subjectMap.get(firstSub.slug)!,
        semester: firstSub.semester,
        title: `${firstSub.name} — High-Yield Formula & Revision Sheet`,
        description: "Concise unit-by-unit summary crafted for quick pre-exam revision on mobile.",
        contentMarkdown: `# ${firstSub.name}: Quick Revision\n\n## Key Focus Areas\n- ${firstSub.topics.map((t) => t.name).join("\n- ")}\n\n## Exam Tips\n1. Read every question carefully for adjustments or unit conversions.\n2. Practice 10 MCQs daily and clear your spaced-repetition retry queue.`,
        isPaper: false,
      },
      {
        trackId: track.id,
        subjectId: subjectMap.get(secondSub.slug)!,
        semester: secondSub.semester,
        title: `${secondSub.name} — Model Question Paper Pattern (2024)`,
        description: "Original university-style model paper outline with topic weightage and common pitfalls.",
        contentMarkdown: `# ${secondSub.name}: Model Paper Guide (2024)\n\n## Pattern Overview\n- Section A: 10 Short MCQs (2 marks each)\n- Section B: 5 Conceptual Questions (6 marks each)\n- Section C: 2 Case / Numerical Problems (15 marks each)\n\n## Most Repeated Topics\n- ${secondSub.topics.slice(0, 3).map((t) => t.name).join("\n- ")}`,
        isPaper: true,
        yearTag: "2024",
      },
    ]);
  }

  // Insert Guest Sample Test if none exists
  const existingTests = await db
    .select({ id: tests.id })
    .from(tests)
    .where(eq(tests.trackId, track.id))
    .limit(1);

  if (existingTests.length === 0) {
    await db.insert(tests).values({
      trackId: track.id,
      title: `${trackName} Quick Diagnostic Mock Test`,
      description: "5 high-frequency questions in 5 minutes — try without signing up!",
      configJson: {
        questionCount: 5,
        durationMinutes: 5,
      },
      isGuestSample: true,
    });
  }

  return track;
}

async function seedBadges() {
  const milestoneDefs = [
    { slug: "streak-3", name: "3-Day Spark", description: "Studied 3 days in a row", icon: "flame", milestoneDays: 3 },
    { slug: "streak-7", name: "Week Warrior", description: "7-day study streak + earned a Freeze!", icon: "zap", milestoneDays: 7 },
    { slug: "streak-14", name: "Fortnight Focus", description: "14 consecutive study days", icon: "award", milestoneDays: 14 },
    { slug: "streak-30", name: "Monthly Master", description: "30-day unbroken study habit", icon: "trophy", milestoneDays: 30 },
    { slug: "streak-60", name: "Semester Pro", description: "60 days of steady preparation", icon: "crown", milestoneDays: 60 },
    { slug: "streak-100", name: "Century Legend", description: "100-day SkillPrep streak!", icon: "star", milestoneDays: 100 },
  ];

  for (const b of milestoneDefs) {
    await db
      .insert(badges)
      .values({
        slug: b.slug,
        name: b.name,
        description: b.description,
        icon: b.icon,
        milestoneDays: b.milestoneDays,
      })
      .onConflictDoNothing();
  }
}

async function seedAccounts(bcomId: number) {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@skillprep.in";
  const adminPass = process.env.SEED_ADMIN_PASSWORD || "AdminPassword123!";

  const existingAdmin = await db
    .select()
    .from(users)
    .where(eq(users.email, adminEmail))
    .limit(1);

  if (existingAdmin.length === 0) {
    const [admin] = await db
      .insert(users)
      .values({
        email: adminEmail,
        passwordHash: await hashPassword(adminPass),
        role: "admin",
        emailVerifiedAt: new Date(),
        ageConfirmedAt: new Date(),
        trackId: bcomId,
        semester: 1,
        nickname: "skillprep_admin",
        avatarId: "owl",
        referralCode: generateShortCode(8),
        onboardingCompleted: true,
      })
      .returning();

    await db.insert(userSettings).values({
      userId: admin.id,
      timezone: "Asia/Kolkata",
      dpdpConsentAt: new Date(),
    });
    await db.insert(streaks).values({ userId: admin.id });
  }

  // Demo student account for quick local testing
  const demoEmail = "student@skillprep.in";
  const existingStudent = await db
    .select()
    .from(users)
    .where(eq(users.email, demoEmail))
    .limit(1);

  if (existingStudent.length === 0) {
    const [student] = await db
      .insert(users)
      .values({
        email: demoEmail,
        passwordHash: await hashPassword("Student123!"),
        role: "student",
        emailVerifiedAt: new Date(),
        ageConfirmedAt: new Date(),
        trackId: bcomId,
        semester: 1,
        nickname: "arjun_bcom",
        avatarId: "fox",
        referralCode: generateShortCode(8),
        onboardingCompleted: true,
      })
      .returning();

    await db.insert(userSettings).values({
      userId: student.id,
      timezone: "Asia/Kolkata",
      dpdpConsentAt: new Date(),
    });
    await db.insert(streaks).values({ userId: student.id, currentStreak: 2, longestStreak: 2 });
    await db.insert(xpEvents).values({ userId: student.id, source: "welcome_bonus", points: 50 });
  }
}

export async function runSeed() {
  const bcom = await seedTrackContent(
    "bcom",
    "BCom",
    "#2563eb",
    "Commerce, Accounting, GST, Corporate Law & Career Skills",
    BCOM_SUBJECTS,
    BCOM_QUESTIONS,
    BCOM_LESSONS,
    BCOM_ROADMAP
  );

  await seedTrackContent(
    "bsc",
    "BSc",
    "#16a34a",
    "Physics, Chemistry, Mathematics, Lab & Data Skills",
    BSC_SUBJECTS,
    BSC_QUESTIONS,
    BSC_LESSONS,
    BSC_ROADMAP
  );

  await seedTrackContent(
    "cma",
    "CMA (ICMAI)",
    "#7c3aed",
    "ICMAI Foundation, Intermediate & Final — Costing, Tax & Cost Audit",
    CMA_SUBJECTS,
    CMA_QUESTIONS,
    CMA_LESSONS,
    CMA_ROADMAP
  );

  await seedBadges();
  await seedAccounts(bcom.id);
  await seedPhase3And4();
  await seedCma2022Papers();
  await seedAllCourseSubjects();
  await seedAllTrickLessons();
  await seedLiveEngineDefaults();

  console.log("SkillPrep seed completed successfully.");
}

if (process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js")) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
