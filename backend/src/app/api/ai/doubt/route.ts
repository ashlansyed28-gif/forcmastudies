import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  aiConversations,
  lessons,
  notes,
  questions,
  subjects,
  topics,
} from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import {
  AI_DISCLAIMER,
  buildTrackSystemPrompt,
  callClaude,
  checkAiRateLimit,
  getActiveFreeAiProvider,
  getFreeApiGuide,
} from "@/lib/ai/claude";
import { getStudentStudyContext } from "@/lib/ai/context";
import { searchTrustedWeb } from "@/lib/research/web-search";
import { awardXp, logStudentActivity } from "@/lib/activity-logger";

const doubtSchema = z.object({
  message: z.string().trim().min(2).max(2000),
  action: z.enum(["normal", "simpler", "practice"]).default("normal"),
  conversationId: z.coerce.number().int().positive().optional(),
  imageBase64: z.string().max(4_000_000).optional(),
});

function extractKeywords(text: string): string[] {
  const stop = new Set([
    "what",
    "how",
    "why",
    "when",
    "where",
    "which",
    "explain",
    "solve",
    "give",
    "please",
    "help",
    "with",
    "this",
    "that",
    "from",
    "about",
    "into",
    "your",
    "between",
    "define",
    "calculate",
    "meaning",
    "difference",
    "simpler",
    "practice",
    "question",
    "topic",
    "last",
  ]);
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stop.has(w))
    .slice(0, 5);
}

async function buildSmartStudyCoachReply({
  trackSlug,
  trackId,
  message,
  action,
  weakSummary,
  hasImage,
}: {
  trackSlug: "bcom" | "bsc" | "cma";
  trackId: number;
  message: string;
  action: "normal" | "simpler" | "practice";
  weakSummary: string;
  hasImage: boolean;
}): Promise<string> {
  const keywords = extractKeywords(message);
  const searchTerm = keywords[0] || message.trim().slice(0, 30);

  // 1. Search strictly within user's course DB (questions, topics, notes, lessons)
  const matchedQuestions = await db
    .select({
      text: questions.text,
      options: questions.optionsJson,
      correctIndex: questions.correctIndex,
      explanation: questions.explanation,
      topperTip: questions.topperTip,
      subjectName: subjects.name,
      topicName: topics.name,
    })
    .from(questions)
    .innerJoin(subjects, eq(questions.subjectId, subjects.id))
    .innerJoin(topics, eq(questions.topicId, topics.id))
    .where(
      and(
        eq(questions.trackId, trackId),
        eq(questions.isActive, true),
        or(
          ilike(questions.text, `%${searchTerm}%`),
          ilike(questions.explanation, `%${searchTerm}%`),
          ilike(topics.name, `%${searchTerm}%`),
          ilike(subjects.name, `%${searchTerm}%`)
        )!
      )
    )
    .orderBy(desc(questions.frequencyCount))
    .limit(3);

  const matchedNotes = await db
    .select({
      title: notes.title,
      description: notes.description,
      subjectName: subjects.name,
    })
    .from(notes)
    .innerJoin(subjects, eq(notes.subjectId, subjects.id))
    .where(
      and(
        eq(notes.trackId, trackId),
        or(ilike(notes.title, `%${searchTerm}%`), ilike(notes.description, `%${searchTerm}%`))!
      )
    )
    .limit(2);

  const matchedLessons = await db
    .select({
      title: lessons.title,
      summary: lessons.summary,
      cardsJson: lessons.cardsJson,
    })
    .from(lessons)
    .where(
      and(
        eq(lessons.trackId, trackId),
        or(ilike(lessons.title, `%${searchTerm}%`), ilike(lessons.summary, `%${searchTerm}%`))!
      )
    )
    .limit(2);

  // Practice mode -> serve real matched course MCQ first!
  if (action === "practice") {
    const q = matchedQuestions[0];
    if (q && Array.isArray(q.options) && q.options.length >= 2) {
      const opts = q.options
        .slice(0, 4)
        .map((opt, idx) => `- **${String.fromCharCode(65 + idx)})** ${opt}`)
        .join("\n");
      const ansLetter = String.fromCharCode(65 + q.correctIndex);
      return [
        `**${trackSlug.toUpperCase()} Practice Question (${q.subjectName} — ${q.topicName}):**`,
        "",
        `**Q:** ${q.text}`,
        opts,
        "",
        `**Answer:** **${ansLetter}) ${q.options[q.correctIndex]}**`,
        `**Solution:** ${q.explanation}`,
        q.topperTip ? `**Exam Trick:** ${q.topperTip}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    }

    if (trackSlug === "cma") {
      return [
        "Here is an ICMAI CMA practice question:",
        "",
        "**Q:** Selling Price = Rs. 80/unit, Variable Cost = Rs. 50/unit, Fixed Cost = Rs. 1,50,000. What is Break-Even Point (in units)?",
        "- **A)** 3,000 units",
        "- **B)** 5,000 units",
        "- **C)** 1,875 units",
        "- **D)** 4,000 units",
        "",
        "**Answer:** **B) 5,000 units**",
        "**Solution:** Contribution/unit = SP − VC = 80 − 50 = Rs. 30. BEP = Fixed Cost / Contribution per unit = 1,50,000 / 30 = 5,000 units.",
      ].join("\n");
    }
    if (trackSlug === "bsc") {
      return [
        "Here is a quick B.Sc. practice question:",
        "",
        "**Q:** A body of mass 2 kg moves in a circle of radius 0.5 m at 4 m/s. Calculate the centripetal force (in N).",
        "- **A)** 16 N",
        "- **B)** 32 N",
        "- **C)** 64 N",
        "- **D)** 8 N",
        "",
        "**Answer:** **C) 64 N**",
        "**Solution:** F = m × v² / r = 2 × 16 / 0.5 = 64 N.",
      ].join("\n");
    }
    return [
      "Here is a quick B.Com practice question:",
      "",
      "**Q:** A trader in Pune sells goods worth Rs. 10,000 (excluding 18% GST) to a buyer in Mumbai. Which GST applies?",
      "- **A)** IGST Rs. 1,800",
      "- **B)** CGST Rs. 900 + SGST Rs. 900",
      "- **C)** CGST Rs. 1,800 only",
      "- **D)** Exempt",
      "",
      "**Answer:** **B) CGST Rs. 900 + SGST Rs. 900** (Both Pune & Mumbai are in Maharashtra → intra-state supply).",
    ].join("\n");
  }

  // 2. Query zero-key live Web Knowledge (Wikipedia + Official Fetch) for real definitions/formulas
  let liveSnippet = "";
  let liveUrl = "";
  if (searchTerm.length >= 3) {
    try {
      const webRes = await searchTrustedWeb(`${searchTerm} ${trackSlug === "bsc" ? "science" : "accounting finance"}`);
      const bestHit = webRes.hits[0];
      if (bestHit?.snippet) {
        liveSnippet = bestHit.snippet.slice(0, 320);
        liveUrl = bestHit.url;
      }
    } catch {
      // ignore network error cleanly
    }
  }

  const lessonHook = matchedLessons[0]?.cardsJson?.[0];
  const matchedQ = matchedQuestions[0];

  if (action === "simpler") {
    return [
      `**Super-Simple Breakdown (${trackSlug.toUpperCase()}):**`,
      matchedQ
        ? `1. **In 1 Line (${matchedQ.topicName}):** ${matchedQ.explanation}`
        : liveSnippet
          ? `1. **Core Meaning:** ${liveSnippet}`
          : `1. **Core Idea:** Break "${message.slice(0, 80)}" into 1 rule → 1 example → 1 quick check.`,
      matchedQ?.topperTip
        ? `2. **Shortcut Trick:** ${matchedQ.topperTip}`
        : trackSlug === "bsc"
          ? "2. **Units Trick:** Convert cm → m, °C → K, and g → kg before putting numbers into any formula."
          : "2. **Golden Rule Trick:** Ask 'What comes in / who receives?' (Debit) vs 'What goes out / who gives?' (Credit).",
      weakSummary ? `3. **Study Focus:** ${weakSummary}` : "3. **Quick Check:** Tap 'Give me a practice question' below to test this right now!",
    ].join("\n\n");
  }

  const parts: string[] = [
    `**${trackSlug.toUpperCase()} AI Doubt Coach — Step-by-Step Solution:**`,
  ];

  if (hasImage) {
    parts.push(
      "📷 *Image received.* For full OCR reading of handwritten sums/screenshots, add a free `GEMINI_API_KEY` from Google AI Studio (zero cost). Meanwhile, here is the matching concept guide for your prompt:"
    );
  }

  if (matchedQ) {
    parts.push(
      `1. **Relevant Syllabus Concept (${matchedQ.subjectName} › ${matchedQ.topicName}):**\n${matchedQ.explanation}`
    );
    if (matchedQ.topperTip) {
      parts.push(`2. **Exam Shortcut / Trick:** ${matchedQ.topperTip}`);
    }
  } else if (lessonHook) {
    parts.push(`1. **From 10-Min Lesson (${matchedLessons[0].title}):**\n${lessonHook.body}`);
  } else if (matchedNotes[0]) {
    parts.push(
      `1. **From ${matchedNotes[0].subjectName} Revision Sheet:**\n${matchedNotes[0].description}`
    );
  }

  if (liveSnippet) {
    parts.push(
      `${matchedQ || lessonHook ? "3" : "1"}. **Live Reference Summary:**\n${liveSnippet}${liveUrl ? `\nSource: ${liveUrl}` : ""}`
    );
  } else if (!matchedQ && !lessonHook && !matchedNotes[0]) {
    parts.push(
      trackSlug === "bsc"
        ? `1. **Core Principle for "${message.slice(0, 100)}":**\nState the law/equation first, list knowns with SI units, substitute carefully, and verify dimensions on both sides.`
        : trackSlug === "cma"
          ? `1. **ICMAI Approach for "${message.slice(0, 100)}":**\nIdentify the governing section / Cost Accounting Standard (CAS), build a clean working note table, and box the final figure with units (Rs. or %).`
          : `1. **B.Com Exam Format for "${message.slice(0, 100)}":**\nIdentify the accounts/provisions involved, apply Debit-Credit or GST/Income Tax rules cleanly, and support with a 2-line working note.`
    );
  }

  if (weakSummary) {
    parts.push(`**Personal Coach Tip:** ${weakSummary}`);
  }

  parts.push(
    "_Tip: Tap **Explain simpler** or **Give me a practice question** below, or add a free Gemini/Groq key for instant photo OCR & custom numerical walkthroughs._"
  );

  return parts.join("\n\n");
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
      activeProvider: getActiveFreeAiProvider(),
      freeApiGuide: getFreeApiGuide(),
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
    const activeTrackId = user.trackId || 1;
    const ctx = await getStudentStudyContext(user.id);
    const system = buildTrackSystemPrompt(trackSlug, ctx.summaryText);

    let history: Array<{ role: string; content: string }> = [];
    let validConvId: number | undefined;
    if (parsed.data.conversationId) {
      const [conv] = await db
        .select()
        .from(aiConversations)
        .where(eq(aiConversations.id, parsed.data.conversationId))
        .limit(1);
      if (conv && conv.userId === user.id) {
        validConvId = conv.id;
        history = conv.messagesJson.slice(-8);
      }
    }

    const promptSuffix =
      parsed.data.action === "simpler"
        ? "\n\nPlease re-explain the above in even simpler terms for a first-year undergraduate student."
        : parsed.data.action === "practice"
          ? "\n\nBased on this topic, give me 1 original multiple-choice practice question (with 4 options A-D, answer, and short explanation)."
          : "";

    const hasImage = Boolean(parsed.data.imageBase64?.startsWith("data:image/"));
    const userContent =
      parsed.data.message +
      (hasImage
        ? "\n[Student attached an image/photo of the problem for step-by-step analysis.]"
        : "") +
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

    const weakNote = ctx.weakTopics[0]
      ? `Your accuracy in ${ctx.weakTopics[0].topicName} is ${ctx.weakTopics[0].accuracy}%—spend 10 extra minutes practicing it.`
      : "";

    const reply = aiRes.usedFallback
      ? await buildSmartStudyCoachReply({
          trackSlug,
          trackId: activeTrackId,
          message: parsed.data.message,
          action: parsed.data.action,
          weakSummary: weakNote,
          hasImage,
        })
      : aiRes.text;

    const updatedMessages = [
      ...history,
      { role: "user", content: parsed.data.message },
      { role: "assistant", content: reply },
    ];

    let conversationId = validConvId;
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

    try {
      await logStudentActivity(user.id, "ai_doubt_asked", String(conversationId), {
        action: parsed.data.action,
        fromCache: aiRes.fromCache,
      });
      await awardXp(user.id, "ai_doubt", 5, String(conversationId));
    } catch {
      // non-blocking XP telemetry
    }

    return NextResponse.json({
      conversationId,
      reply,
      fromCache: aiRes.fromCache,
      usedFallback: aiRes.usedFallback,
      activeProvider: getActiveFreeAiProvider(),
      disclaimer: AI_DISCLAIMER,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("AI doubt error:", err);
    return NextResponse.json(
      { error: "AI coach hit a temporary error. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    await db.delete(aiConversations).where(eq(aiConversations.userId, user.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to reset chat" }, { status: 500 });
  }
}
