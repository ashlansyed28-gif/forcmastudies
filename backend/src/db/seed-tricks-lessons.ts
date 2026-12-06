import { eq } from "drizzle-orm";
import { db, tracks, subjects, topics, lessons } from "./index";
import type { LessonCard } from "./schema";

interface TrickLessonSeed {
  trackSlug: "bcom" | "bsc" | "cma";
  title: string;
  summary: string;
  durationMins: number;
  cards: LessonCard[];
}

export const TRICK_LESSONS: TrickLessonSeed[] = [
  // ================= B.COM =================
  {
    trackSlug: "bcom",
    title: "Accounting Tricks: DEALER Rule, BRS & Suspense Shortcut",
    summary: "Solve Journal Entries, Bank Reconciliation & Error Rectification in half the time with foolproof exam mnemonics.",
    durationMins: 9,
    cards: [
      {
        id: "bcom-tr1-c1",
        type: "trick",
        title: "⚡ The DEALER Mnemonic (Replaces Confusing Golden Rules)",
        body: "Write D-E-A | L-E-R:\n• D-E-A (Drawings, Expenses, Assets) -> INCREASE = DEBIT (+), Decrease = Credit (−).\n• L-E-R (Liabilities, Equity/Capital, Revenue) -> INCREASE = CREDIT (+), Decrease = Debit (−).\n\nWhenever a question asks 'What is debited?', ask: Did an Expense or Asset go up? Done in 3 seconds!",
      },
      {
        id: "bcom-tr1-c2",
        type: "trick",
        title: "⚡ 30-Second Bank Reconciliation (BRS) Sign Trick",
        body: "Always ask ONE question: 'What did the OTHER book do?'\nStarting from Cash Book (+ve balance):\n1. Cheque issued, not presented -> Cash Book went down, Pass Book stayed UP -> ADD (+) back.\n2. Cheque deposited, not cleared -> Cash Book went up, Pass Book stayed DOWN -> SUBTRACT (−).\n3. Bank charged Rs. 200 directly -> Pass Book went DOWN -> SUBTRACT (−).",
      },
      {
        id: "bcom-tr1-c3",
        type: "concept",
        title: "Rectification of Errors: When to Use Suspense A/c",
        body: "• ONE-SIDED ERROR (only Dr or Cr side wrong, e.g., Sales Book overcast by Rs. 1,000) -> Trial Balance disagrees -> Use Suspense A/c.\n• TWO-SIDED ERROR (wrong A/c debited, e.g., Furniture debited to Purchases) -> Trial Balance STILL agrees -> Direct journal entry, NEVER touch Suspense A/c!",
      },
      {
        id: "bcom-tr1-q1",
        type: "quiz",
        title: "Quick Trick Check",
        body: "Apply the BRS & Suspense tricks right away.",
        question: "Machinery purchased for Rs. 50,000 was wrongly debited to Purchases A/c. While rectifying BEFORE final accounts, which statement is correct?",
        options: [
          "Debit Suspense A/c Rs. 50,000",
          "Debit Machinery A/c Rs. 50,000 and Credit Purchases A/c Rs. 50,000 (No Suspense A/c)",
          "Credit Suspense A/c Rs. 50,000",
          "Wait until next year's Profit & Loss Adjustment",
        ],
        correctIndex: 1,
        explanation: "It is an Error of Principle (two-sided, equal Dr & Cr), so Trial Balance still agreed—no Suspense A/c is used!",
      },
    ],
  },
  {
    trackSlug: "bcom",
    title: "GST ITC Set-Off Ladder & Blocked Credits (Sec 17(5)) Hacks",
    summary: "Master the exact CGST/SGST/IGST utilization rule and recall every blocked ITC item for university & tax exams.",
    durationMins: 8,
    cards: [
      {
        id: "bcom-tr2-c1",
        type: "trick",
        title: "⚡ The 'Brother-Brother Never Cross' GST Offset Ladder",
        body: "Think of IGST as the parent and CGST / SGST as siblings who don't share pockets:\n1. Exhaust IGST Input Credit FIRST (IGST -> IGST, then CGST/SGST in any order).\n2. CGST credit pays CGST, then IGST (NEVER SGST!).\n3. SGST credit pays SGST, then IGST (NEVER CGST!).",
      },
      {
        id: "bcom-tr2-c2",
        type: "trick",
        title: "⚡ Sec 17(5) Blocked Credits Mnemonic: 'MFG-Club'",
        body: "Remember ITC is BLOCKED (even for business!) on personal-benefit spends:\n• M: Motor vehicles (<= 13 seats) unless used for resale/training/transport.\n• F: Food, Beverages, Outdoor Catering, Health/Fitness.\n• G: Gifts, Free Samples, Lost/Stolen/Destroyed goods.\n• Club: Club memberships & personal travel benefits (LTA).",
      },
      {
        id: "bcom-tr2-q1",
        type: "quiz",
        title: "Quick GST Check",
        body: "Test the Offset Ladder rule.",
        question: "A registered B.Com trader has Rs. 10,000 excess CGST Input Tax Credit after paying CGST and IGST. Can they use it to pay SGST liability?",
        options: [
          "Yes, up to 50%",
          "No, CGST ITC can never be cross-utilized for SGST",
          "Yes, after 20th of next month",
          "Only if turnover exceeds Rs. 5 Crore",
        ],
        correctIndex: 1,
        explanation: "Under GST offset rules, CGST credit cannot pay SGST and SGST credit cannot pay CGST.",
      },
    ],
  },
  {
    trackSlug: "bcom",
    title: "Financial Management & Ratios: 60-Second Numerical Tricks",
    summary: "WACC tax shield, Operating vs Financial Leverage, Current/Quick ratios & NPV vs IRR tie-breakers.",
    durationMins: 9,
    cards: [
      {
        id: "bcom-tr3-c1",
        type: "trick",
        title: "⚡ Quick Ratio vs Current Ratio Inventory Elimination Trick",
        body: "To go from Current Ratio to Quick Ratio, kick out the 2 slow movers:\nQuick Assets = Current Assets − Stock (Inventory) − Prepaid Expenses.\nIf Current Ratio = 2.5, Quick Ratio = 1.5, and Current Liabilities = Rs. 1,00,000:\nStock (+Prepaid) = (2.5 − 1.5) × 1,00,000 = Rs. 1,00,000 instantly!",
      },
      {
        id: "bcom-tr3-c2",
        type: "concept",
        title: "Degree of Operating (DOL) vs Financial Leverage (DFL)",
        body: "• DOL = Contribution / EBIT (measures Fixed Operating Cost risk)\n• DFL = EBIT / EBT (measures Fixed Interest risk)\n• DCL (Combined) = DOL × DFL = Contribution / EBT!\nShortcut: EBIT cancels out cleanly when you multiply DOL × DFL.",
      },
      {
        id: "bcom-tr3-q1",
        type: "quiz",
        title: "Quick Ratio Check",
        body: "Use the ratio difference shortcut!",
        question: "If Current Ratio = 3:1, Quick Ratio = 2:1, and Current Liabilities = Rs. 80,000 (no prepaid expenses), what is the Inventory value?",
        options: ["Rs. 40,000", "Rs. 80,000", "Rs. 1,60,000", "Rs. 2,40,000"],
        correctIndex: 1,
        explanation: "CA = 3×80,000 = 2,40,000; QA = 2×80,000 = 1,60,000; Inventory = CA − QA = Rs. 80,000.",
      },
    ],
  },

  // ================= B.SC. =================
  {
    trackSlug: "bsc",
    title: "Dimensional Analysis & Unit Traps: Eliminate 50% Wrong Options",
    summary: "Use [M L T] scaling, limiting cases (x->0, θ->90°) and unit checks to crack Physics & Physical Chemistry MCQs fast.",
    durationMins: 8,
    cards: [
      {
        id: "bsc-tr1-c1",
        type: "trick",
        title: "⚡ The Boundary-Value & Units Plug-In Hack",
        body: "Stuck on a tough formula MCQ in Mechanics or Waves?\n1. Check dimensions [M^a L^b T^c] first — eliminate any option with mismatched powers.\n2. Plug an extreme angle (θ = 0° or 90°) or equal masses (m1 = m2)! Half the options collapse to absurd answers like ∞ or 0 when physics says they shouldn't.",
      },
      {
        id: "bsc-tr1-c2",
        type: "example",
        title: "Worked Trick: Elastic Head-On Collision (m1 = m2)",
        body: "Suppose an MCQ asks for final velocity v1 after elastic head-on collision.\nPlug m1 = m2: In equal-mass elastic collision, velocities MUST SWAP (v1 = u2, v2 = u1)!\nAny formula option that doesn't yield v1 = u2 when m1 = m2 is automatically wrong.",
      },
      {
        id: "bsc-tr1-q1",
        type: "quiz",
        title: "Quick Trick Check",
        body: "Test dimensional consistency quickly.",
        question: "Which physical quantity has the SAME dimensions [M L² T⁻²] as Work / Energy?",
        options: ["Power", "Momentum", "Torque", "Force"],
        correctIndex: 2,
        explanation: "Torque = r × F -> [L] × [M L T⁻²] = [M L² T⁻²], identical to Work (though Torque is a pseudovector).",
      },
    ],
  },
  {
    trackSlug: "bsc",
    title: "Linear Algebra & Stats Tricks: Eigenvalues, Trace & Bayes",
    summary: "Verify Matrix Eigenvalues in 5 seconds without solving cubic equations, plus Statistics p-value & Variance shortcuts.",
    durationMins: 9,
    cards: [
      {
        id: "bsc-tr2-c1",
        type: "trick",
        title: "⚡ 5-Second Eigenvalue MCQ Shortcut (Zero Characteristic Equation!)",
        body: "Never waste 3 minutes expanding |A − λI| = 0 in objective exams!\nInstead check two invariants:\n• Sum of λs = Trace(A) = a11 + a22 + a33\n• Product of λs = Determinant(A)\nAlso, if every row of A sums to K, then K is ALWAYS an eigenvalue!",
      },
      {
        id: "bsc-tr2-c2",
        type: "trick",
        title: "⚡ Normal Distribution 68-95-99.7 & Variance Rule",
        body: "• μ ± 1σ holds ~68.2% data\n• μ ± 2σ holds ~95.4% data\n• μ ± 3σ holds ~99.7% data\nAnd remember Variance is invariant to SHIFT (adding +10 to every score keeps σ unchanged) but scales by k² if multiplied by k!",
      },
      {
        id: "bsc-tr2-q1",
        type: "quiz",
        title: "Quick Eigenvalue Check",
        body: "Use the Row-Sum & Trace shortcut!",
        question: "For matrix A = [[4, 1], [2, 3]], without solving the quadratic, what are its eigenvalues? (Hint: Trace = 7, Det = 10)",
        options: ["1 and 6", "2 and 5", "3 and 4", "−2 and 9"],
        correctIndex: 1,
        explanation: "Only (2, 5) satisfies both Sum = 2 + 5 = 7 (Trace) and Product = 2 × 5 = 10 (Det = 12 − 2).",
      },
    ],
  },
  {
    trackSlug: "bsc",
    title: "Chemistry & Biology Hacks: SN1/SN2, pH Buffers & Cell Cycle PMAT",
    summary: "Instant memory anchors for Organic mechanisms, Le Chatelier equilibrium, DNA dogma, and SQL/Big-O for B.Sc. CS/DS.",
    durationMins: 10,
    cards: [
      {
        id: "bsc-tr3-c1",
        type: "trick",
        title: "⚡ SN1 vs SN2 Solvent & Inversion Hack",
        body: "• SN1 -> '1' = Unimolecular rate k[R-X]; Carbocation rearranges -> 3° fastest; Racemic mix.\n• SN2 -> '2' = Bimolecular back-side attack -> Complete WALDEN INVERSION (umbrella flips inside-out!); 1° fastest (less crowding); Polar Aprotic solvent (Acetone, DMSO).",
      },
      {
        id: "bsc-tr3-c2",
        type: "trick",
        title: "⚡ Molecular Bio & Computer Science Combo Hook",
        body: "• Biology Cell Division: P-M-A-T -> Metaphase (Middle), Anaphase (Apart), Telophase (Two).\n• CS SQL Order: FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY.\nNotice why you can't filter a SELECT alias inside WHERE: WHERE runs BEFORE SELECT!",
      },
      {
        id: "bsc-tr3-q1",
        type: "quiz",
        title: "Quick Check",
        body: "Test Organic mechanism preference.",
        question: "Which substrate undergoes an SN2 reaction the FASTEST with OH⁻ in DMSO?",
        options: ["CH3-Br (Methyl bromide)", "(CH3)3C-Br (tert-Butyl bromide)", "(CH3)2CH-Br", "C6H5-Br"],
        correctIndex: 0,
        explanation: "SN2 requires unobstructed backside attack, so sterically unhindered CH3-Br (0°/methyl > 1° > 2° > 3°) reacts fastest.",
      },
    ],
  },

  // ================= CMA =================
  {
    trackSlug: "cma",
    title: "Standard Costing Variance Tree Trick (Zero Formula Cramming!)",
    summary: "Solve Material & Labour Cost, Price, Usage, Mix and Yield variances from one single 3-column table.",
    durationMins: 10,
    cards: [
      {
        id: "cma-tr1-c1",
        type: "trick",
        title: "⚡ The 3-Column Material Variance Grid",
        body: "Stop memorizing 6 separate Material formulas! Write just 3 numbers left to right:\n  (1) SQ × SP   |   (2) AQ × SP   |   (3) AQ × AP\nNow subtract left minus right:\n• (1) − (3) = Material Cost Variance (MCV)\n• (1) − (2) = Material Usage Variance (MUV)\n• (2) − (3) = Material Price Variance (MPV)\nPositive = Favourable (F), Negative = Adverse (A)!",
      },
      {
        id: "cma-tr1-c2",
        type: "trick",
        title: "⚡ Exact Same Grid Solves LABOUR Variances!",
        body: "Replace Material with Labour Hours & Rate:\n  (1) SH × SR   |   (2) AH_paid × SR   |   (3) AH_paid × AR\n(If Idle Time exists, insert AH_worked × SR between (1) and (2) -> Idle Time Variance is ALWAYS Adverse!)\nCheck rule: Usage/Efficiency + Price/Rate MUST equal Total Cost Variance!",
      },
      {
        id: "cma-tr1-q1",
        type: "quiz",
        title: "Quick Variance Check",
        body: "Use the 3-column subtraction trick.",
        question: "Standard for actual output = 500 kg @ Rs. 10/kg. Actual used = 520 kg @ Rs. 9.50/kg. What is Material Price Variance?",
        options: ["Rs. 260 (F)", "Rs. 260 (A)", "Rs. 200 (A)", "Rs. 60 (F)"],
        correctIndex: 0,
        explanation: "Col (2) AQ×SP = 520×10 = 5,200; Col (3) AQ×AP = 520×9.50 = 4,940. MPV = 5,200 − 4,940 = +260 (Favourable).",
      },
    ],
  },
  {
    trackSlug: "cma",
    title: "CMA Inter/Final: Relevant Costing, Throughput & EVA Shortcuts",
    summary: "Quickly filter Sunk Costs, compute Minimum Transfer Price, and score full marks in Theory of Constraints (TOC).",
    durationMins: 9,
    cards: [
      {
        id: "cma-tr2-c1",
        type: "trick",
        title: "⚡ Transfer Pricing 1-Line Universal Rule",
        body: "Minimum Transfer Price = Variable Cost + Lost Contribution (Opportunity Cost).\n• Case A (Division has idle capacity): Lost Contribution = 0 -> Min TP = Variable Cost.\n• Case B (Division at 100% capacity): Lost Contribution = External Price − External VC -> Min TP = External Market Price (less saved external selling cost).",
      },
      {
        id: "cma-tr2-c2",
        type: "concept",
        title: "Throughput Accounting (Goldratt's TOC) vs Traditional Costing",
        body: "• Traditional: Sales − All Variable Costs = Contribution.\n• Throughput Accounting: ONLY Direct Material is treated as variable! Labour & Overheads are Fixed Factory Costs (Total Factory Cost).\n• Rank products by: Throughput Contribution per Bottleneck Minute!",
      },
      {
        id: "cma-tr2-q1",
        type: "quiz",
        title: "Quick Decision Check",
        body: "Apply the Minimum Transfer Price trick.",
        question: "Division X produces Component P (Variable Cost Rs. 40, Market Price Rs. 65). If Division X has spare capacity to meet internal demand without losing external sales, what is its Minimum Transfer Price to Division Y?",
        options: ["Rs. 65", "Rs. 40", "Rs. 25", "Rs. 52.50"],
        correctIndex: 1,
        explanation: "With idle capacity, opportunity cost (lost contribution) is zero, so Minimum Transfer Price = Variable Cost = Rs. 40.",
      },
    ],
  },
  {
    trackSlug: "cma",
    title: "ICMAI Process Costing & Contract Costing Profit Formula Hacks",
    summary: "Never mess up Equivalent Production (FIFO vs Average), Abnormal Gain valuation, or 1/3 vs 2/3 Contract Profit.",
    durationMins: 10,
    cards: [
      {
        id: "cma-tr3-c1",
        type: "trick",
        title: "⚡ Normal Loss vs Abnormal Loss/Gain Valuation Hook",
        body: "• Normal Loss = Scrap Value ONLY (credited to Process A/c; reduces cost of good units).\n• Abnormal Loss & Abnormal Gain = Valued at FULL Cost per Equivalent Unit, exact same rate as Completed Output!\nWait: Why? Because Abnormal units are unexpected deviations after normal waste is already priced into good units.",
      },
      {
        id: "cma-tr3-c2",
        type: "trick",
        title: "⚡ Contract Costing Incomplete Profit Threshold Table",
        body: "Check % Completion = (Work Certified / Contract Price) × 100:\n• Below 25% -> Rs. 0 profit to P&L (keep 100% in Reserve).\n• 25% to <50% -> 1/3 × Notional Profit × (Cash Received / Work Certified).\n• 50% or more -> 2/3 × Notional Profit × (Cash Received / Work Certified).",
      },
      {
        id: "cma-tr3-q1",
        type: "quiz",
        title: "Quick Contract Check",
        body: "Test the completion threshold table.",
        question: "A contract is 40% complete (Work Certified = Rs. 4,00,000 out of Rs. 10,00,000), Notional Profit = Rs. 90,000, Cash Received = Rs. 3,00,000. Profit credited to P&L is:",
        options: ["Rs. 60,000", "Rs. 22,500", "Rs. 45,000", "Rs. 0"],
        correctIndex: 1,
        explanation: "40% lies in 25%–50%, so Profit = (1/3) × 90,000 × (3,00,000 / 4,00,000) = 30,000 × 0.75 = Rs. 22,500.",
      },
    ],
  },
];

export async function ensureTrickLessonsForTrack(trackId: number, trackSlug: string) {
  const slug = trackSlug === "cma" ? "cma" : trackSlug === "bsc" ? "bsc" : "bcom";
  const matchingSeeds = TRICK_LESSONS.filter((l) => l.trackSlug === slug);
  if (matchingSeeds.length === 0) return;

  const existing = await db
    .select({ title: lessons.title })
    .from(lessons)
    .where(eq(lessons.trackId, trackId));
  const existingTitles = new Set(existing.map((e) => e.title));

  const missing = matchingSeeds.filter((s) => !existingTitles.has(s.title));
  if (missing.length === 0) return;

  const trackSubjects = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.trackId, trackId));

  const trackTopics = await db
    .select({ id: topics.id, subjectId: topics.subjectId })
    .from(topics)
    .where(
      trackSubjects.length > 0 ? eq(topics.subjectId, trackSubjects[0].id) : undefined
    );

  // Fallback if first subject has no topics: query any topic in this track via all track subjects
  let fallbackSubjId = trackSubjects[0]?.id;
  let fallbackTopicId = trackTopics[0]?.id;

  if (!fallbackTopicId && trackSubjects.length > 0) {
    const allTopics = await db.select({ id: topics.id, subjectId: topics.subjectId }).from(topics);
    const subjSet = new Set(trackSubjects.map((s) => s.id));
    const found = allTopics.find((t) => subjSet.has(t.subjectId));
    if (found) {
      fallbackSubjId = found.subjectId;
      fallbackTopicId = found.id;
    }
  }

  if (!fallbackSubjId || !fallbackTopicId) return;

  for (let i = 0; i < missing.length; i++) {
    const item = missing[i];
    await db.insert(lessons).values({
      trackId,
      subjectId: fallbackSubjId,
      topicId: fallbackTopicId,
      title: item.title,
      summary: item.summary,
      durationMins: item.durationMins,
      cardsJson: item.cards,
      orderIndex: 20 + i,
    });
  }
}

export async function seedAllTrickLessons() {
  const allTracks = await db.select().from(tracks);
  for (const tr of allTracks) {
    await ensureTrickLessonsForTrack(tr.id, tr.slug);
  }
}
