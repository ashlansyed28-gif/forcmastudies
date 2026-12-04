import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, aiConversations } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import {
  AI_DISCLAIMER,
  buildTrackSystemPrompt,
  callClaude,
  checkAiRateLimit,
} from "@/lib/ai/claude";
import { getStudentStudyContext } from "@/lib/ai/context";
import { awardXp, logStudentActivity } from "@/lib/activity-logger";

const doubtSchema = z.object({
  message: z.string().trim().min(2).max(2000),
  action: z.enum(["normal", "simpler", "practice"]).default("normal"),
  conversationId: z.coerce.number().int().positive().optional(),
  imageBase64: z.string().max(3_000_000).optional(),
});

function buildFallbackReply(
  trackSlug: "bcom" | "bsc" | "cma",
  message: string,
  action: "normal" | "simpler" | "practice",
  weakSummary: string
): string {
  if (action === "practice") {
    if (trackSlug === "cma") {
      return [
        "Here is an ICMAI CMA practice question:",
        "",
        "**Question:** Selling Price = Rs. 80/unit, Variable Cost = Rs. 50/unit, Fixed Cost = Rs. 1,50,000. What is Break-Even Point (in units)?",
        "- A) 3,000 units",
        "- B) 5,000 units",
        "- C) 1,875 units",
        "- D) 4,000 units",
        "",
        "**Topper Tip:** Always compute Contribution/unit = SP - VC = 30 first; BEP = 1,50,000 / 30 = **B) 5,000 units**.",
      ].join("\n");
    }
    if (trackSlug === "bsc") {
      return [
        "Here is a quick on-syllabus BSc practice question based on your doubt:",
        "",
        "**Question:** A body of mass 2 kg moves in a circle of radius 0.5 m at 4 m/s. Calculate the centripetal force (in N).",
        "- A) 16 N",
        "- B) 32 N",
        "- C) 64 N",
        "- D) 8 N",
        "",
        "**Hint:** Use `F = m * v^2 / r` with SI units (`kg`, `m/s`, `m`).",
        "**Answer:** **C) 64 N** (`2 * 16 / 0.5 = 64 N`).",
      ].join("\n");
    }
    return [
      "Here is a quick on-syllabus BCom practice question:",
      "",
      "**Question:** A trader in Pune sells goods worth Rs. 10,000 (excluding 18% GST) to a buyer in Mumbai. Which GST entries apply on the invoice?",
      "- A) IGST Rs. 1,800",
      "- B) CGST Rs. 900 + SGST Rs. 900",
      "- C) CGST Rs. 1,800 only",
      "- D) Exempt",
      "",
      "**Answer:** **B) CGST Rs. 900 + SGST Rs. 900** (both Pune and Mumbai are in Maharashtra -> intra-state supply).",
    ].join("\n");
  }

  if (action === "simpler") {
    return [
      `**Simpler Explanation (${trackSlug.toUpperCase()}):**`,
      `1. **Core idea:** Break "${message.slice(0, 80)}" into one input -> one rule -> one check.`,
      trackSlug === "bsc"
        ? "2. **Units check:** Convert cm -> m, °C -> K, and g -> kg before substituting into any formula."
        : "2. **Golden Rule check:** Ask 'What comes in / who receives?' (Debit) and 'What goes out / who gives?' (Credit).",
      "3. **Try this:** Open the matching topic in Question Bank and solve 3 Easy MCQs right after reading.",
    ].join("\n\n");
  }

  return [
    `**Step-by-Step Study Coach (${trackSlug.toUpperCase()}):**`,
    `1. **Identify the syllabus rule** for: _${message.slice(0, 120)}_`,
    trackSlug === "bsc"
      ? "2. **Formula & Diagram:** Write the governing formula with SI units (e.g., `F = ma`, `pH = -log10[H+]`) and sketch the direction/system boundary in text:\n   `[System] --(Input/Heat)--> [State Change]`"
      : "2. **Worked Example:**\n   `Debit: Expense / Asset A/c   Rs. 1,000`\n   `Credit: Bank / Cash A/c       Rs. 1,000`\n   (In Excel: `=SUMIFS(Amount, State, \"MH\")`)",
    weakSummary ? `3. **Personal Tip:** ${weakSummary}` : "3. **Next Step:** Click 'Explain simpler' or 'Give me a practice question' below.",
    "",
    "_(Note: Configure `ANTHROPIC_API_KEY` in Secrets for live Claude AI responses.)_",
  ].join("\n\n");
}

export async function GET() {
  try {
    const user = await requireUser();
    const convs = await db
      .select()
      .from(aiConversations)
      .where(eq(aiConversations.userId, user.id))
      .orderBy(desc(aiConversations.updatedAt))
      .limit(5);

    return NextResponse.json({
      conversations: convs,
      disclaimer: AI_DISCLAIMER,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load AI chat" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const rate = checkAiRateLimit(user.id);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `AI rate limit reached. Try again in ${Math.ceil(rate.retryAfterSec / 60)} min.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = doubtSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please enter a valid doubt" },
        { status: 400 }
      );
    }

    const trackSlug = user.trackSlug || "bcom";
    const ctx = await getStudentStudyContext(user.id);
    const system = buildTrackSystemPrompt(trackSlug, ctx.summaryText);

    let history: Array<{ role: string; content: string }> = [];
    if (parsed.data.conversationId) {
      const [conv] = await db
        .select()
        .from(aiConversations)
        .where(eq(aiConversations.id, parsed.data.conversationId))
        .limit(1);
      if (conv && conv.userId === user.id) {
        history = conv.messagesJson.slice(-8);
      }
    }

    const promptSuffix =
      parsed.data.action === "simpler"
        ? "\n\nPlease re-explain the above in even simpler terms for a first-year undergraduate student."
        : parsed.data.action === "practice"
        ? "\n\nBased on this topic, give me 1 original multiple-choice practice question (with 4 options A-D, hidden or bottom answer, and short explanation)."
        : "";

    const hasImage = Boolean(parsed.data.imageBase64?.startsWith("data:image/"));
    const userContent =
      parsed.data.message +
      (hasImage ? "\n[Student attached an image/photo of the problem for step-by-step analysis.]" : "") +
      promptSuffix;
    const claudeMessages = [
      ...history.map((m) => ({
        role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
        content: m.content,
      })),
      { role: "user" as const, content: userContent },
    ];

    const aiRes = await callClaude({
      system,
      messages: claudeMessages,
      useCache: parsed.data.action === "normal" && history.length === 0,
      imageBase64: parsed.data.imageBase64,
    });

    const reply = aiRes.usedFallback
      ? buildFallbackReply(
          trackSlug,
          parsed.data.message,
          parsed.data.action,
          ctx.weakTopics[0]
            ? `Your recent accuracy in ${ctx.weakTopics[0].topicName} is ${ctx.weakTopics[0].accuracy}%—spend 10 extra minutes there.`
            : ""
        )
      : aiRes.text;

    const updatedMessages = [
      ...history,
      { role: "user", content: parsed.data.message },
      { role: "assistant", content: reply },
    ];

    let conversationId = parsed.data.conversationId;
    if (conversationId) {
      await db
        .update(aiConversations)
        .set({ messagesJson: updatedMessages, updatedAt: new Date() })
        .where(eq(aiConversations.id, conversationId));
    } else {
      const [created] = await db
        .insert(aiConversations)
        .values({
          userId: user.id,
          mode: "doubt",
          messagesJson: updatedMessages,
        })
        .returning();
      conversationId = created.id;
    }

    await logStudentActivity(user.id, "ai_doubt_asked", String(conversationId), {
      action: parsed.data.action,
      fromCache: aiRes.fromCache,
    });
    await awardXp(user.id, "ai_doubt", 5, String(conversationId));

    return NextResponse.json({
      conversationId,
      reply,
      fromCache: aiRes.fromCache,
      usedFallback: aiRes.usedFallback,
      disclaimer: AI_DISCLAIMER,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("AI doubt error:", err);
    return NextResponse.json(
      { error: "AI coach is temporarily unavailable. Please try again shortly." },
      { status: 500 }
    );
  }
}
