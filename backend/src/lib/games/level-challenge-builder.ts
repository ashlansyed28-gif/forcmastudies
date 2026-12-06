import type { LevelGameMode, LevelConfigJson } from "@/db/schema/levels";
import { CURATED_QUIZ_DECKS } from "./quiz-bank";
import {
  deduplicateQuestionItems,
  seededFisherYatesShuffle,
  shuffleOptionsWithCorrectIndex,
} from "../no-repeat-engine";

export interface QuickQuizChallengeItem {
  itemIndex: number;
  kind: "quick_quiz";
  prompt: string;
  options: string[];
  correctAnswer: string; // index as string ("0".."3")
  hint: string;
  explanation: string;
  sourceUrl: string | null;
  topicId?: number | null;
  questionId?: number | null;
}

export interface MatchPairChallengeItem {
  itemIndex: number;
  kind: "match_pair";
  prompt: string;
  pairs: Array<{ id: string; left: string; right: string }>;
  shuffledRights: Array<{ id: string; text: string }>;
  correctAnswer: string; // JSON map { [leftId]: rightText } or comma-joined "id:id"
  hint: string;
  explanation: string;
  sourceUrl: string | null;
  topicId?: number | null;
}

export interface DragSortChallengeItem {
  itemIndex: number;
  kind: "drag_sort";
  prompt: string;
  shuffledSteps: string[];
  correctOrder: string[];
  correctAnswer: string; // JSON stringified ordered array
  hint: string;
  explanation: string;
  sourceUrl: string | null;
  topicId?: number | null;
}

export interface NumberCrunchChallengeItem {
  itemIndex: number;
  kind: "number_crunch";
  prompt: string;
  unitLabel: string;
  correctAnswer: string; // trimmed numeric or text match
  acceptableAnswers: string[];
  hint: string;
  explanation: string;
  sourceUrl: string | null;
  topicId?: number | null;
}

export type LevelChallengeItem =
  | QuickQuizChallengeItem
  | MatchPairChallengeItem
  | DragSortChallengeItem
  | NumberCrunchChallengeItem;

export interface RawDbQuestionForLevel {
  id: number;
  topicId: number;
  topicName: string;
  subjectName: string;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topperTip: string | null;
  sourceUrl: string | null;
}

function getDragSortScenarios(trackSlug: string) {
  if (trackSlug === "bsc") {
    return [
      {
        prompt: "Arrange the Scientific Volumetric Titration procedure in exact chronological order:",
        correctOrder: [
          "Rinse burette with titrant & clamp vertically",
          "Pipette analyte into clean conical flask",
          "Add 2 drops of suitable pH indicator",
          "Titrate dropwise until permanent endpoint colour",
        ],
        explanation: "Standard titration requires rinsing burette with titrant, pipetting analyte, adding indicator, and reading the permanent endpoint.",
      },
      {
        prompt: "Order the Central Dogma of Molecular Biology flow:",
        correctOrder: [
          "DNA Replication (DNA -> DNA)",
          "Transcription (DNA -> mRNA)",
          "Post-transcriptional mRNA splicing",
          "Translation on Ribosomes (mRNA -> Polypeptide)",
        ],
        explanation: "Genetic information flows DNA -> pre-mRNA -> mature mRNA -> Protein.",
      },
      {
        prompt: "Order the Machine Learning supervised pipeline from start to evaluation:",
        correctOrder: [
          "Data cleaning & missing-value imputation",
          "Train / Test split & feature scaling",
          "Model training & hyperparameter tuning",
          "Evaluate F1/RMSE on unseen test set",
        ],
        explanation: "Prevent data leakage by splitting before scaling and evaluating strictly on unseen test data.",
      },
    ];
  }
  if (trackSlug === "cma") {
    return [
      {
        prompt: "Arrange the ICMAI Cost Sheet hierarchy from Prime Cost to Cost of Sales:",
        correctOrder: [
          "Prime Cost (Direct Material + Labour + Expenses)",
          "Works / Factory Cost (+ Factory OH & WIP adj.)",
          "Cost of Production (+ Admin OH related to production)",
          "Cost of Goods Sold & Cost of Sales (+ Selling OH)",
        ],
        explanation: "As per CAS-4 / Cost Sheet format: Prime -> Works -> COP -> COGS -> Cost of Sales.",
      },
      {
        prompt: "Order the statutory Cost Audit appointment & MCA filing sequence:",
        correctOrder: [
          "Board appoints Cost Auditor within 180 days",
          "Company files Form CRA-2 with Central Govt",
          "Cost Auditor submits report to Board (Form CRA-3)",
          "Company files CRA-4 with MCA within 30 days",
        ],
        explanation: "Companies (Cost Records & Audit) Rules: Board appoints -> CRA-2 -> CRA-3 -> CRA-4.",
      },
      {
        prompt: "Arrange Standard Costing Variance investigation steps:",
        correctOrder: [
          "Set standard quantity & standard price",
          "Measure actual usage & actual cost",
          "Compute variance & split Price vs Usage",
          "Investigate controllable variances & act",
        ],
        explanation: "Control loops set standards, record actuals, isolate sub-variances, and apply corrective action.",
      },
    ];
  }
  return [
    {
      prompt: "Order the complete Accounting Cycle from transaction to Final Accounts:",
      correctOrder: [
        "Record transaction in Journal / Subsidiary Books",
        "Post entries into Ledger Accounts & balance",
        "Prepare Trial Balance to test arithmetical accuracy",
        "Draft Trading, P&L A/c & Balance Sheet",
      ],
      explanation: "Transactions move Journal -> Ledger -> Trial Balance -> Financial Statements.",
    },
    {
      prompt: "Order GST monthly return & ITC compliance flow for regular taxpayers:",
      correctOrder: [
        "Upload outward sales in GSTR-1 (by 11th)",
        "Auto-generation of static GSTR-2B (on 14th)",
        "Reconcile eligible ITC u/s 16(2)(aa)",
        "File GSTR-3B & discharge net tax liability",
      ],
      explanation: "Outward GSTR-1 feeds buyers' GSTR-2B before monthly GSTR-3B tax payment.",
    },
    {
      prompt: "Order the Statutory Company Audit sequence:",
      correctOrder: [
        "Obtain Engagement Letter & understand entity (SA 210/315)",
        "Assess Risk of Material Misstatement",
        "Execute substantive & compliance audit procedures",
        "Issue Independent Auditor's Report (SA 700)",
      ],
      explanation: "Audits progress from planning & risk assessment to evidence gathering and opinion.",
    },
  ];
}

function getNumberCrunchScenarios(trackSlug: string) {
  if (trackSlug === "bsc") {
    return [
      {
        prompt: "A body of mass 4 kg accelerates at 3 m/s². Compute net force (in N):",
        unitLabel: "N",
        correctAnswer: "12",
        acceptableAnswers: ["12", "12 n", "12.0"],
        hint: "Apply Newton's Second Law: F = m × a.",
        explanation: "F = 4 kg × 3 m/s² = 12 N.",
      },
      {
        prompt: "Calculate pH of a 0.001 M HCl strong acid solution at 25°C:",
        unitLabel: "pH",
        correctAnswer: "3",
        acceptableAnswers: ["3", "3.0"],
        hint: "[H+] = 10^-3 M; pH = -log10[H+].",
        explanation: "Strong acid HCl dissociates fully, so pH = -log10(10^-3) = 3.",
      },
      {
        prompt: "A sorted array has 64 elements. Worst-case comparisons needed by Binary Search (log₂ 64 + 1, enter log₂ 64):",
        unitLabel: "steps",
        correctAnswer: "6",
        acceptableAnswers: ["6", "7"],
        hint: "2^6 = 64.",
        explanation: "log₂(64) = 6 halving steps.",
      },
      {
        prompt: "Carnot engine operates between 600 K and 300 K. Calculate efficiency percentage (%):",
        unitLabel: "%",
        correctAnswer: "50",
        acceptableAnswers: ["50", "50%"],
        hint: "η = (1 - T_sink / T_source) × 100.",
        explanation: "(1 - 300 / 600) × 100 = 50%.",
      },
    ];
  }
  if (trackSlug === "cma") {
    return [
      {
        prompt: "Annual Demand = 1,000 units, Ordering Cost = Rs. 50, Carrying Cost = Rs. 4/unit/yr. Find EOQ (units):",
        unitLabel: "units",
        correctAnswer: "158",
        acceptableAnswers: ["158", "158.1", "158.11"],
        hint: "EOQ = sqrt((2 × 1000 × 50) / 4) = sqrt(25000).",
        explanation: "√25,000 ≈ 158.11 -> 158 units.",
      },
      {
        prompt: "Fixed Cost = Rs. 2,00,000, Contribution/unit = Rs. 40. Break-Even Point (units):",
        unitLabel: "units",
        correctAnswer: "5000",
        acceptableAnswers: ["5000", "5,000"],
        hint: "BEP = Fixed Cost / Contribution per unit.",
        explanation: "2,00,000 / 40 = 5,000 units.",
      },
      {
        prompt: "Standard Rate = Rs. 50/hr, Actual Hours = 100, Actual Cost = Rs. 5,400. Enter adverse Labour Rate Variance (Rs.):",
        unitLabel: "Rs.",
        correctAnswer: "400",
        acceptableAnswers: ["400", "400 adverse", "400 a"],
        hint: "LRV = (Standard Cost for Actual Hrs) - Actual Cost.",
        explanation: "(100 × 50) - 5,400 = Rs. 400 (Adverse).",
      },
      {
        prompt: "Standard Time = 20 hrs, Time Taken = 16 hrs, Rate = Rs. 50/hr. Under Halsey 50% Plan, compute Bonus (Rs.):",
        unitLabel: "Rs.",
        correctAnswer: "100",
        acceptableAnswers: ["100", "rs. 100"],
        hint: "Bonus = 50% × Time Saved × Rate.",
        explanation: "Time saved = 4 hrs. 50% × 4 × 50 = Rs. 100.",
      },
    ];
  }
  return [
    {
      prompt: "Goods sold for Rs. 20,000 plus 18% GST intra-state. Compute CGST amount (in Rs.):",
      unitLabel: "Rs.",
      correctAnswer: "1800",
      acceptableAnswers: ["1800", "1,800"],
      hint: "Intra-state splits 18% equally into 9% CGST + 9% SGST.",
      explanation: "9% of Rs. 20,000 = Rs. 1,800 CGST.",
    },
    {
      prompt: "Machinery bought for Rs. 50,000 depreciated @ 10% p.a. SLM. Book value after 2 years (Rs.):",
      unitLabel: "Rs.",
      correctAnswer: "40000",
      acceptableAnswers: ["40000", "40,000"],
      hint: "SLM charges 5,000 every year for 2 years.",
      explanation: "50,000 - (5,000 × 2) = Rs. 40,000.",
    },
    {
      prompt: "Current Assets = Rs. 4,50,000, Current Liabilities = Rs. 1,50,000. Compute Current Ratio (number : 1):",
      unitLabel: ": 1",
      correctAnswer: "3",
      acceptableAnswers: ["3", "3:1", "3.0"],
      hint: "Current Assets / Current Liabilities.",
      explanation: "4,50,000 / 1,50,000 = 3 (: 1).",
    },
    {
      prompt: "Net Profit before tax = Rs. 1,20,000, Tax Rate = 25%. Compute Profit After Tax (Rs.):",
      unitLabel: "Rs.",
      correctAnswer: "90000",
      acceptableAnswers: ["90000", "90,000"],
      hint: "Tax = 25% of 1,20,000 = 30,000.",
      explanation: "1,20,000 - 30,000 = Rs. 90,000.",
    },
  ];
}

export function buildServerLevelDeck(params: {
  trackSlug: string;
  subjectName: string;
  mode: LevelGameMode;
  config: LevelConfigJson;
  dbQuestions: RawDbQuestionForLevel[];
  topicId?: number | null;
  seed?: string | number;
}): LevelChallengeItem[] {
  const { trackSlug, subjectName, mode, config, dbQuestions, topicId } = params;
  const seed = params.seed ?? `${trackSlug}:${subjectName}:${Date.now()}`;
  const fallbackPool = CURATED_QUIZ_DECKS.filter((d) => d.track === trackSlug).flatMap(
    (d) => d.questions
  );

  // Merge DB questions (already prioritized by no-repeat engine when provided) + curated fallback
  const mergedMcq = deduplicateQuestionItems([
    ...dbQuestions.map((q) => ({
      id: q.id,
      topicId: q.topicId,
      topicName: q.topicName,
      prompt: q.text,
      options: q.options.slice(0, 4),
      correctIndex: q.correctIndex,
      hint: q.topperTip || `Review ${q.topicName} rules.`,
      explanation: q.explanation,
      sourceUrl: q.sourceUrl,
    })),
    ...seededFisherYatesShuffle(fallbackPool, `${seed}:fb`).map((q) => ({
      id: undefined,
      topicId: topicId ?? null,
      topicName: q.topicName,
      prompt: q.prompt,
      options: q.options.slice(0, 4),
      correctIndex: q.correctIndex,
      hint: q.hint,
      explanation: q.explanation,
      sourceUrl: null,
    })),
  ]);

  const items: LevelChallengeItem[] = [];

  if (mode === "match_pair") {
    const count = Math.min(4, config.questionCount);
    for (let i = 0; i < count; i++) {
      // Build 3-pair mini matching puzzle from merged MCQ pool
      const slice = [0, 1, 2].map((k) => mergedMcq[(i * 3 + k) % mergedMcq.length]);
      const pairs = slice.map((q, k) => ({
        id: `p${k}`,
        left: `${q.topicName}: ${q.prompt.slice(0, 56)}${q.prompt.length > 56 ? "..." : ""}`,
        right: q.options[q.correctIndex] || "Verified Concept",
      }));
      const shuffledRights = seededFisherYatesShuffle(
        pairs.map((p) => ({ id: p.id, text: p.right })),
        `${seed}:match:${i}`
      );

      items.push({
        itemIndex: i,
        kind: "match_pair",
        prompt: `Match each ${subjectName} prompt with its exact answer:`,
        pairs,
        shuffledRights,
        correctAnswer: JSON.stringify(
          Object.fromEntries(pairs.map((p) => [p.id, p.id]))
        ),
        hint: "Eliminate exact numerical/statutory terms first.",
        explanation: slice.map((s) => s.explanation).slice(0, 2).join(" • "),
        sourceUrl: slice[0]?.sourceUrl ?? null,
        topicId: slice[0]?.topicId ?? topicId ?? null,
      });
    }
    return items;
  }

  if (mode === "drag_sort") {
    const scenarios = seededFisherYatesShuffle(getDragSortScenarios(trackSlug), `${seed}:ds`);
    const count = Math.min(3, config.questionCount);
    for (let i = 0; i < count; i++) {
      const sc = scenarios[i % scenarios.length];
      const shuffled = seededFisherYatesShuffle(sc.correctOrder, `${seed}:ds-ord:${i}`);
      items.push({
        itemIndex: i,
        kind: "drag_sort",
        prompt: sc.prompt,
        shuffledSteps: shuffled,
        correctOrder: sc.correctOrder,
        correctAnswer: JSON.stringify(sc.correctOrder),
        hint: `Start with: "${sc.correctOrder[0].slice(0, 35)}..."`,
        explanation: sc.explanation,
        sourceUrl: dbQuestions[0]?.sourceUrl ?? null,
        topicId: dbQuestions[0]?.topicId ?? topicId ?? null,
      });
    }
    return items;
  }

  if (mode === "number_crunch") {
    const scenarios = seededFisherYatesShuffle(getNumberCrunchScenarios(trackSlug), `${seed}:nc`);
    const count = Math.min(config.questionCount, scenarios.length);
    for (let i = 0; i < count; i++) {
      const sc = scenarios[i];
      items.push({
        itemIndex: i,
        kind: "number_crunch",
        prompt: sc.prompt,
        unitLabel: sc.unitLabel,
        correctAnswer: sc.correctAnswer,
        acceptableAnswers: sc.acceptableAnswers,
        hint: sc.hint,
        explanation: sc.explanation,
        sourceUrl: dbQuestions[0]?.sourceUrl ?? null,
        topicId: dbQuestions[0]?.topicId ?? topicId ?? null,
      });
    }
    return items;
  }

  // Default: quick_quiz — never repeat a question within the same level session & shuffle options
  const count = Math.min(config.questionCount, mergedMcq.length);
  for (let i = 0; i < count; i++) {
    const q = mergedMcq[i];
    const optPerm = shuffleOptionsWithCorrectIndex(
      q.options,
      q.correctIndex,
      `${seed}:qq:${i}:${q.id ?? i}`
    );
    items.push({
      itemIndex: i,
      kind: "quick_quiz",
      prompt: q.prompt,
      options: optPerm.options,
      correctAnswer: String(optPerm.correctIndex),
      hint: q.hint,
      explanation: q.explanation,
      sourceUrl: q.sourceUrl,
      topicId: q.topicId ?? topicId ?? null,
      questionId: q.id ?? null,
    });
  }
  return items;
}

/**
 * Strips authoritative answers before sending challenge deck to the client so scoring stays cheat-proof.
 */
export function sanitizeDeckForClient(items: LevelChallengeItem[]) {
  return items.map((it) => {
    if (it.kind === "quick_quiz") {
      return {
        itemIndex: it.itemIndex,
        kind: it.kind,
        prompt: it.prompt,
        options: it.options,
        hint: it.hint,
      };
    }
    if (it.kind === "match_pair") {
      return {
        itemIndex: it.itemIndex,
        kind: it.kind,
        prompt: it.prompt,
        pairs: it.pairs.map((p) => ({ id: p.id, left: p.left })),
        shuffledRights: it.shuffledRights,
        hint: it.hint,
      };
    }
    if (it.kind === "drag_sort") {
      return {
        itemIndex: it.itemIndex,
        kind: it.kind,
        prompt: it.prompt,
        shuffledSteps: it.shuffledSteps,
        hint: it.hint,
      };
    }
    return {
      itemIndex: it.itemIndex,
      kind: it.kind,
      prompt: it.prompt,
      unitLabel: it.unitLabel,
      hint: it.hint,
    };
  });
}
