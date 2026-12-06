import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, moodCheckins, userSettings } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { callClaude } from "@/lib/ai/claude";
import {
  detectCrisisDistress,
  getCrisisSupportMessage,
  TELE_MANAS_HELPLINE,
} from "@/lib/wellbeing-safety";
import { generateAndSaveStudyPlan } from "@/lib/study-plan-engine";

function buildMoodSupportMessage(moodLevel: number, noteText: string): string {
  const hasNote = Boolean(noteText.trim());
  if (moodLevel === 1) {
    return `${hasNote ? "Thank you for sharing what's weighing on you. " : ""}Exam pressure can feel heavy, and it's completely okay to pause today. Try 4 rounds of box breathing (inhale 4s, hold 4s, exhale 4s, hold 4s), drink a glass of water, and pick just 1 light win—like reviewing 3 saved flashcards.`;
  }
  if (moodLevel === 2) {
    return "It's normal to feel stressed before exams. Take 60 seconds for slow box breathing, step back from dense chapters for 5 minutes, and focus on one 10-min lesson card instead of a heavy mock test.";
  }
  if (moodLevel === 3) {
    return "Steady days build strong exam scores! Keep it calm and structured: study for 25 minutes with the Focus Timer, take a 5-minute stretch break, and clear 5 quick MCQs.";
  }
  if (moodLevel === 4) {
    return "Nice energy today! Channel it into 1 targeted weak-topic mock test or 10-minute revision sheet, then reward yourself with a proper break.";
  }
  return "Love the momentum! Tackle your highest-importance (★) topic right now while focus is peak, and remember to hydrate between rounds.";
}

export async function GET() {
  try {
    const user = await requireUser();
    const [settings] = await db
      .select({ moodConsentGiven: userSettings.moodConsentGiven })
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);

    const checkins = await db
      .select()
      .from(moodCheckins)
      .where(eq(moodCheckins.userId, user.id))
      .orderBy(desc(moodCheckins.createdAt))
      .limit(15);

    return NextResponse.json({
      consentGiven: Boolean(settings?.moodConsentGiven),
      checkins,
      helpline: TELE_MANAS_HELPLINE,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Wellbeing GET error:", err);
    return NextResponse.json({ error: "Failed to load wellbeing check-ins" }, { status: 500 });
  }
}

const checkinSchema = z.object({
  action: z.enum(["consent", "checkin"]).default("checkin"),
  consent: z.boolean().optional(),
  moodLevel: z.coerce.number().int().min(1).max(5).optional(),
  noteText: z.string().max(1500).optional(),
  adjustPlanIfStressed: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = checkinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid check-in input" }, { status: 400 });
    }

    const now = new Date();

    if (parsed.data.action === "consent") {
      const consentVal = Boolean(parsed.data.consent);
      await db
        .insert(userSettings)
        .values({
          userId: user.id,
          timezone: user.timezone || "Asia/Kolkata",
          moodConsentGiven: consentVal,
          dpdpConsentAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: userSettings.userId,
          set: {
            moodConsentGiven: consentVal,
            updatedAt: now,
          },
        });
      return NextResponse.json({ consentGiven: consentVal });
    }

    const [settings] = await db
      .select({ moodConsentGiven: userSettings.moodConsentGiven })
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);

    if (!settings?.moodConsentGiven) {
      return NextResponse.json(
        { error: "Please enable opt-in consent first before saving a mood check-in." },
        { status: 403 }
      );
    }

    const moodLevel = parsed.data.moodLevel ?? 3;
    const noteText = parsed.data.noteText?.trim() || "";

    if (detectCrisisDistress(noteText)) {
      const crisisMsg = getCrisisSupportMessage();
      const [created] = await db
        .insert(moodCheckins)
        .values({
          userId: user.id,
          moodLevel,
          noteText,
          aiResponse: crisisMsg,
          flaggedCrisis: true,
        })
        .returning();

      return NextResponse.json({
        checkin: created,
        crisisFlagged: true,
        helpline: TELE_MANAS_HELPLINE,
      });
    }

    const system = [
      "You are SkillPrep's warm, supportive study companion—NOT a therapist or doctor.",
      "Acknowledge the student's feelings kindly, never diagnose or give medical advice.",
      "Suggest one short breathing exercise (e.g. 4-4-4-4 box breathing), a realistic study break, and one small achievable study step.",
      "Keep reply under 120 words and use simple, encouraging English.",
    ].join(" ");

    const aiRes = await callClaude({
      system,
      messages: [
        {
          role: "user",
          content: `Mood rating: ${moodLevel}/5 (1=very stressed/low, 5=great). Note: "${
            noteText || "No extra note"
          }"`,
        },
      ],
      maxTokens: 250,
    });

    const reply = !aiRes.usedFallback ? aiRes.text : buildMoodSupportMessage(moodLevel, noteText);

    let planLightened = false;
    if (moodLevel <= 2 && parsed.data.adjustPlanIfStressed !== false) {
      try {
        await generateAndSaveStudyPlan(user.id, {
          lighterMode: true,
          timeZone: user.timezone || "Asia/Kolkata",
        });
        planLightened = true;
      } catch (planErr) {
        console.error("Wellbeing plan lighten warning:", planErr);
      }
    }

    const [created] = await db
      .insert(moodCheckins)
      .values({
        userId: user.id,
        moodLevel,
        noteText: noteText || null,
        aiResponse: reply,
        flaggedCrisis: false,
      })
      .returning();

    return NextResponse.json({
      checkin: created,
      crisisFlagged: false,
      planLightened,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Wellbeing POST error:", err);
    return NextResponse.json({ error: "Failed to save check-in" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    const now = new Date();
    await db.delete(moodCheckins).where(eq(moodCheckins.userId, user.id));
    await db
      .insert(userSettings)
      .values({
        userId: user.id,
        moodConsentGiven: false,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: { moodConsentGiven: false, updatedAt: now },
      });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete mood data" }, { status: 500 });
  }
}
