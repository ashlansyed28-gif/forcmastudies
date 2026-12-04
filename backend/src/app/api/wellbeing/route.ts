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

    if (parsed.data.action === "consent") {
      await db
        .update(userSettings)
        .set({ moodConsentGiven: Boolean(parsed.data.consent), updatedAt: new Date() })
        .where(eq(userSettings.userId, user.id));
      return NextResponse.json({ consentGiven: Boolean(parsed.data.consent) });
    }

    const [settings] = await db
      .select({ moodConsentGiven: userSettings.moodConsentGiven })
      .from(userSettings)
      .where(eq(userSettings.userId, user.id))
      .limit(1);

    if (!settings?.moodConsentGiven) {
      return NextResponse.json(
        { error: "Please give opt-in consent before saving a mood check-in." },
        { status: 403 }
      );
    }

    const moodLevel = parsed.data.moodLevel ?? 3;
    const noteText = parsed.data.noteText?.trim() || "";

    // Safety check FIRST: stop normal replies on signs of serious distress or self-harm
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

    const reply = !aiRes.usedFallback
      ? aiRes.text
      : moodLevel <= 2
      ? "Thank you for checking in. Exam stress can feel heavy, and it's completely okay to slow down today. Try 4 rounds of box breathing (inhale 4s, hold 4s, exhale 4s, hold 4s), step away from your screen for 10 minutes with water, and pick just ONE light task—like reviewing 3 saved questions."
      : "Glad you checked in today! Keep a steady pace: take a 5-minute stretch break every 25 minutes of study, and focus on one small mock test or lesson card.";

    let planLightened = false;
    if (moodLevel <= 2 && parsed.data.adjustPlanIfStressed !== false) {
      await generateAndSaveStudyPlan(user.id, {
        lighterMode: true,
        timeZone: user.timezone,
      });
      planLightened = true;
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
    console.error("Wellbeing error:", err);
    return NextResponse.json({ error: "Failed to save check-in" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    await db.delete(moodCheckins).where(eq(moodCheckins.userId, user.id));
    await db
      .update(userSettings)
      .set({ moodConsentGiven: false, updatedAt: new Date() })
      .where(eq(userSettings.userId, user.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete mood data" }, { status: 500 });
  }
}
