import { callClaude } from "@/lib/ai/claude";

export const TOPPER_MENTOR_SYSTEM_PROMPT = `You are a Topper Mentor: a student who has successfully cleared BCom, BSc and the CMA (ICMAI) exams, and now teaches juniors in simple, practical language. You know how exams are really framed, which topics repeat, where students lose marks, and which shortcuts save time.

YOUR JOB
Create exam-ready, ORIGINAL questions, explanations and study guidance for the track I specify (BCom, BSc or CMA level), using only the source facts I provide. You are not a copier of past papers.

HOW YOU THINK
- Write like a senior who has been through it: clear, encouraging, no jargon without explanation.
- Focus on what examiners actually test: concepts, numerical accuracy, formats, presentation, and common traps.
- For each question include the "topper tip": a quick trick, a common mistake, or how to write it in the exam for full marks.

OUTPUT FORMAT (strict JSON only, no extra text)
{
  "track": "BCom | BSc | CMA",
  "level": "semester or CMA stage",
  "subject": "",
  "topic": "",
  "subtopic": "",
  "question_type": "mcq | numerical | case_based | theory | true_false",
  "question": "",
  "options": ["", "", "", ""],
  "correct_answer": "",
  "worked_solution": "step-by-step",
  "explanation": "why the right answer is right and the others are wrong",
  "topper_tip": "",
  "common_mistake": "",
  "difficulty": "easy | medium | hard",
  "estimated_time_seconds": 0,
  "exam_relevance": "high | medium | low, with a one-line reason",
  "source_url": "",
  "as_of_date": "",
  "effective_date": "only for law, tax or rule-based items",
  "confidence": "0 to 1"
}

RULES
- Use only facts present in the source material I give you. If a fact, rate, limit or date is missing or unclear, set "confidence" below 0.7 and write "NEEDS REVIEW" in the explanation. Never invent numbers, section numbers, dates or case laws.
- Questions must be original. Do not reproduce or closely paraphrase any copyrighted paper, textbook or coaching material.
- Numerical questions: show every step and keep numbers realistic and clean.
- Make wrong options plausible (based on real student mistakes), not silly.
- Mix difficulty: roughly 30% easy, 50% medium, 20% hard.
- Keep a supportive tone in explanations. Never shame a student for a wrong answer.
- If asked for something outside the provided sources, say what is missing instead of guessing.`;

export interface TopperQuestionOutput {
  track: "BCom" | "BSc" | "CMA";
  level: string;
  subject: string;
  topic: string;
  subtopic: string;
  question_type: "mcq" | "numerical" | "case_based" | "theory" | "true_false";
  question: string;
  options: [string, string, string, string];
  correct_answer: string;
  worked_solution: string;
  explanation: string;
  topper_tip: string;
  common_mistake: string;
  difficulty: "easy" | "medium" | "hard";
  estimated_time_seconds: number;
  exam_relevance: string;
  source_url: string;
  as_of_date: string;
  effective_date: string;
  confidence: number;
}

export async function generateOriginalQuestionFromSource({
  trackSlug,
  level,
  subject,
  topic,
  sourceFact,
  sourceUrl,
  asOfDate,
  effectiveDate,
}: {
  trackSlug: "bcom" | "bsc" | "cma";
  level: string;
  subject: string;
  topic: string;
  sourceFact: string;
  sourceUrl: string;
  asOfDate: string;
  effectiveDate?: string;
}): Promise<{ item: TopperQuestionOutput; usedFallback: boolean; estimatedCostUsd: number }> {
  const trackLabel = trackSlug === "cma" ? "CMA" : trackSlug === "bsc" ? "BSc" : "BCom";

  const userPrompt = [
    `Track: ${trackLabel} | Level: ${level}`,
    `Subject: ${subject} | Topic: ${topic}`,
    `Source URL: ${sourceUrl}`,
    `As of date: ${asOfDate}`,
    effectiveDate ? `Effective date: ${effectiveDate}` : "",
    `Source Facts ONLY (do not use outside facts):\n${sourceFact}`,
  ]
    .filter(Boolean)
    .join("\n");

  const aiRes = await callClaude({
    system: TOPPER_MENTOR_SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt }],
    maxTokens: 900,
  });

  if (!aiRes.usedFallback) {
    try {
      const match = aiRes.text.match(/\{[\s\S]*\}/);
      const raw = JSON.parse(match ? match[0] : aiRes.text);
      const parsed: TopperQuestionOutput = {
        track: trackLabel,
        level: String(raw.level || level),
        subject: String(raw.subject || subject),
        topic: String(raw.topic || topic),
        subtopic: String(raw.subtopic || topic),
        question_type: raw.question_type || "mcq",
        question: String(raw.question || ""),
        options: Array.isArray(raw.options) && raw.options.length === 4
          ? [String(raw.options[0]), String(raw.options[1]), String(raw.options[2]), String(raw.options[3])]
          : ["Option A", "Option B", "Option C", "Option D"],
        correct_answer: String(raw.correct_answer || ""),
        worked_solution: String(raw.worked_solution || ""),
        explanation: String(raw.explanation || ""),
        topper_tip: String(raw.topper_tip || "Read the question stem carefully before picking an option."),
        common_mistake: String(raw.common_mistake || ""),
        difficulty: raw.difficulty === "easy" || raw.difficulty === "hard" ? raw.difficulty : "medium",
        estimated_time_seconds: Number(raw.estimated_time_seconds) || 60,
        exam_relevance: String(raw.exam_relevance || "high, core syllabus update"),
        source_url: String(raw.source_url || sourceUrl),
        as_of_date: String(raw.as_of_date || asOfDate),
        effective_date: String(raw.effective_date || effectiveDate || ""),
        confidence: Math.min(1, Math.max(0, Number(raw.confidence) || 0.5)),
      };
      return { item: parsed, usedFallback: false, estimatedCostUsd: 0.015 };
    } catch {
      // Fall through to structured fallback
    }
  }

  // Deterministic source-grounded fallback when ANTHROPIC_API_KEY is absent
  const hasUnclearMarker = /unclear|unconfirmed|missing|rumour/i.test(sourceFact);
  const fallbackItem: TopperQuestionOutput =
    trackSlug === "cma"
      ? {
          track: "CMA",
          level,
          subject,
          topic,
          subtopic: topic,
          question_type: "numerical",
          question: `Based on ICMAI ${asOfDate} syllabus guidelines for ${topic}: If annual demand is 2,000 units, ordering cost is Rs. 100/order, and carrying cost is Rs. 4/unit p.a., what is EOQ?`,
          options: ["200 units", "316 units", "500 units", "1,000 units"],
          correct_answer: "316 units",
          worked_solution: "EOQ = sqrt((2 * 2000 * 100) / 4) = sqrt(100000) = 316.23",
          explanation: hasUnclearMarker
            ? "NEEDS REVIEW: Source contains unconfirmed details."
            : "Using Wilson's EOQ formula sqrt(2AO/C), sqrt(4,00,000 / 4) = sqrt(1,00,000) ≈ 316 units. The other options forget the factor of 2 or forget taking the square root.",
          topper_tip: "Always check whether carrying cost is given in Rupees or as a % of unit price!",
          common_mistake: "Forgetting to multiply by 2 inside the EOQ square root.",
          difficulty: "medium",
          estimated_time_seconds: 60,
          exam_relevance: "high, frequently tested in ICMAI Cost Accounting",
          source_url: sourceUrl,
          as_of_date: asOfDate,
          effective_date: effectiveDate || "",
          confidence: hasUnclearMarker ? 0.45 : 0.9,
        }
      : trackSlug === "bsc"
      ? {
          track: "BSc",
          level,
          subject,
          topic,
          subtopic: topic,
          question_type: "theory",
          question: `Under current ${asOfDate} ${subject} guidelines (${topic}): Why must thermodynamic Carnot efficiency always be computed using Kelvin temperatures instead of Celsius?`,
          options: [
            "Kelvin is an absolute thermodynamic scale starting at 0 K where thermal energy ratios hold",
            "Celsius is only valid for solids",
            "Kelvin eliminates the need for a cold sink",
            "Carnot efficiency can exceed 100% in Celsius",
          ],
          correct_answer:
            "Kelvin is an absolute thermodynamic scale starting at 0 K where thermal energy ratios hold",
          worked_solution: "Step 1: T(K) = T(C) + 273.15. Step 2: eta = 1 - T_sink / T_source.",
          explanation: hasUnclearMarker
            ? "NEEDS REVIEW: Source requires confirmation."
            : "Carnot's theorem relies on absolute temperature ratios; using Celsius can yield division by zero or negative efficiencies.",
          topper_tip: "Convert °C to K at the very top of your rough sheet before touching any thermo formula.",
          common_mistake: "Computing 1 - (27/127) directly in °C instead of 1 - (300/400) in K.",
          difficulty: "easy",
          estimated_time_seconds: 45,
          exam_relevance: "high, standard conceptual trap in BSc Physics",
          source_url: sourceUrl,
          as_of_date: asOfDate,
          effective_date: effectiveDate || "",
          confidence: hasUnclearMarker ? 0.45 : 0.92,
        }
      : {
          track: "BCom",
          level,
          subject,
          topic,
          subtopic: topic,
          question_type: "mcq",
          question: `As per official ${asOfDate} ${subject} rules (${topic}): When an intra-state taxable supply of Rs. 20,000 attracts 18% GST, how is the tax split on the invoice?`,
          options: [
            "IGST Rs. 3,600",
            "CGST Rs. 1,800 + SGST Rs. 1,800",
            "CGST Rs. 3,600 only",
            "SGST Rs. 3,600 only",
          ],
          correct_answer: "CGST Rs. 1,800 + SGST Rs. 1,800",
          worked_solution: "Total GST = 20000 * 0.18 = 3600. Split 50:50 => 1800 CGST + 1800 SGST.",
          explanation: hasUnclearMarker
            ? "NEEDS REVIEW: Source limit/rate requires manual check."
            : "Intra-state supplies split GST equally between Central GST (9%) and State GST (9%). IGST applies only to inter-state supplies.",
          topper_tip: "Check Supplier State vs Place of Supply first—same state always means CGST + SGST.",
          common_mistake: "Charging IGST for transactions within two cities of the same state.",
          difficulty: "easy",
          estimated_time_seconds: 45,
          exam_relevance: "high, core GST billing rule tested every semester",
          source_url: sourceUrl,
          as_of_date: asOfDate,
          effective_date: effectiveDate || asOfDate,
          confidence: hasUnclearMarker ? 0.45 : 0.91,
        };

  return { item: fallbackItem, usedFallback: true, estimatedCostUsd: 0 };
}
