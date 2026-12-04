import { eq } from "drizzle-orm";
import { db, tracks, subjects, topics, lessons, sponsorSlots, careerRoadmaps } from "./index";
import type { LessonCard, RoadmapStep } from "./schema";

const EXTRA_BCOM_LESSONS: Array<{
  subjectSlug: string;
  topicSlug: string;
  title: string;
  summary: string;
  durationMins: number;
  cards: LessonCard[];
}> = [
  {
    subjectSlug: "financial-accounting",
    topicSlug: "final-accounts",
    title: "Excel Basics to Advanced for BCom (VLOOKUP & Pivot)",
    summary: "Essential Excel formulas, Pivot Tables, and GST reconciliation tricks employers test in interviews.",
    durationMins: 10,
    cards: [
      {
        id: "bcom-excel-1",
        type: "concept",
        title: "Top 4 Accounting Excel Formulas",
        body: "• SUMIFS(sum_range, criteria_range, criteria) — total sales by state or GST rate.\n• XLOOKUP / VLOOKUP — match Invoice No. from GSTR-2B to your Purchase Register.\n• IFERROR(..., 0) — keep reports clean when matches are missing.",
      },
      {
        id: "bcom-excel-2",
        type: "example",
        title: "Worked Example: GST Match",
        body: "=VLOOKUP(A2, GSTR2B!A:D, 4, FALSE)\nLooks up Invoice Number in A2 inside your GSTR-2B sheet and returns the tax amount from column 4. Always use FALSE for exact match!",
      },
      {
        id: "bcom-excel-q1",
        type: "quiz",
        title: "Quick Check 1",
        body: "Test exact lookup.",
        question: "Which 4th argument in VLOOKUP ensures an EXACT invoice match instead of an approximate match?",
        options: ["TRUE", "FALSE (or 0)", "1", "EXACT"],
        correctIndex: 1,
        explanation: "FALSE (or 0) enforces an exact match so mismatched invoice numbers return #N/A instead of a wrong neighbour.",
      },
    ],
  },
  {
    subjectSlug: "corporate-law-gst",
    topicSlug: "gst-returns-invoicing",
    title: "TallyPrime & GST Return Filing Workflow",
    summary: "Understand voucher entry in TallyPrime and how GSTR-1 & GSTR-3B connect.",
    durationMins: 9,
    cards: [
      {
        id: "bcom-tally-1",
        type: "concept",
        title: "Tally Voucher Shortcuts",
        body: "F4: Contra (Cash <-> Bank) | F5: Payment | F6: Receipt | F8: Sales | F9: Purchase.\nEnable GST in F11 Features -> set GSTIN & HSN/SAC codes on stock items.",
      },
      {
        id: "bcom-tally-2",
        type: "example",
        title: "Monthly GST Workflow",
        body: "1. Enter all Sales & Purchase vouchers in TallyPrime.\n2. File GSTR-1 (sales details) by 11th of next month.\n3. Reconcile ITC in GSTR-2B.\n4. Pay net tax & file GSTR-3B by 20th.",
      },
      {
        id: "bcom-tally-q1",
        type: "quiz",
        title: "Quick Check",
        body: "Tally shortcut check.",
        question: "Which function key opens the Sales Voucher in TallyPrime?",
        options: ["F5", "F6", "F8", "F9"],
        correctIndex: 2,
        explanation: "F8 is Sales Voucher (F9 is Purchase, F5 Payment, F6 Receipt).",
      },
    ],
  },
  {
    subjectSlug: "financial-accounting",
    topicSlug: "accounting-principles",
    title: "Stock Market, Mutual Funds & Personal Finance Basics",
    summary: "Emergency fund, SIP compounding, Nifty 50 index funds, and P/E ratio basics.",
    durationMins: 8,
    cards: [
      {
        id: "bcom-fin-1",
        type: "concept",
        title: "3 Pillars Before Investing",
        body: "1. Emergency Fund: 3–6 months expenses in savings/liquid fund.\n2. Term + Health Insurance before risky stocks.\n3. Long-term Equity SIP: Equity Mutual Funds / Nifty 50 Index for 5+ year goals.",
      },
      {
        id: "bcom-fin-2",
        type: "example",
        title: "Reading a Stock Quote",
        body: "Market Cap = Share Price × Total Shares.\nP/E Ratio = Share Price / EPS (Earnings Per Share). Compare P/E against industry peers, never in isolation.",
      },
      {
        id: "bcom-fin-q1",
        type: "quiz",
        title: "Quick Check",
        body: "Basic valuation check.",
        question: "If a company share trades at Rs. 300 and its Earnings Per Share (EPS) is Rs. 15, what is its P/E ratio?",
        options: ["15", "20", "45", "0.05"],
        correctIndex: 1,
        explanation: "P/E = 300 / 15 = 20.",
      },
    ],
  },
  {
    subjectSlug: "corporate-law-gst",
    topicSlug: "company-incorporation",
    title: "CA, CS & CMA Starting Guide + Accounting Resume Tips",
    summary: "Compare CA, CS, CMA pathways and craft an ATS-ready BCom resume for banking & audit roles.",
    durationMins: 9,
    cards: [
      {
        id: "bcom-ca-1",
        type: "concept",
        title: "CA vs CS vs CMA",
        body: "• CA (ICAI): Audit, taxation, statutory compliance (Direct Entry to Intermediate possible after BCom with 55%+).\n• CS (ICSI): Corporate governance & SEBI/ROC law.\n• CMA (ICMAI): Cost accounting & corporate finance.",
      },
      {
        id: "bcom-ca-2",
        type: "example",
        title: "Accounting & Banking Resume Formula",
        body: "Use Action + Tool + Outcome bullets:\n'Reconciled 250+ monthly GST invoices using Excel VLOOKUP & TallyPrime, cutting mismatch errors by 30%.'\nPrepare for interviews: Golden Rules, Bank Reconciliation Statement (BRS), and GST ITC rules.",
      },
      {
        id: "bcom-ca-q1",
        type: "quiz",
        title: "Quick Check",
        body: "Direct entry eligibility check.",
        question: "Which professional body conducts the Company Secretary (CS) qualification in India?",
        options: ["ICAI", "ICSI", "ICMAI", "SEBI"],
        correctIndex: 1,
        explanation: "The Institute of Company Secretaries of India (ICSI) conducts CS exams.",
      },
    ],
  },
];

const EXTRA_BSC_LESSONS: Array<{
  subjectSlug: string;
  topicSlug: string;
  title: string;
  summary: string;
  durationMins: number;
  cards: LessonCard[];
}> = [
  {
    subjectSlug: "physics-mechanics-waves",
    topicSlug: "kinematics-newtons-laws",
    title: "Python & Data Analysis Basics for BSc Students",
    summary: "Use Python lists, NumPy arrays, and linear regression to plot BSc physics & chemistry lab readings.",
    durationMins: 10,
    cards: [
      {
        id: "bsc-py-1",
        type: "concept",
        title: "Why Every BSc Student Should Learn Python",
        body: "Python automates lab error bars, curve fitting, and opens careers in Data Analytics & Scientific Computing.\nCore tools: Python basics -> NumPy (arrays) -> Pandas (CSV tables) -> Matplotlib (plots).",
      },
      {
        id: "bsc-py-2",
        type: "example",
        title: "Worked Example: Pendulum g Calculation",
        body: "lengths = [0.4, 0.6, 0.8, 1.0]\nperiods = [1.27, 1.55, 1.79, 2.01]\nfor L, T in zip(lengths, periods):\n    g = 4 * 3.1416**2 * L / (T**2)\n    print(round(g, 2))",
      },
      {
        id: "bsc-py-q1",
        type: "quiz",
        title: "Quick Check",
        body: "Python library check.",
        question: "Which Python library is standard for loading CSV lab datasets into DataFrames?",
        options: ["Pandas", "Tkinter", "PyGame", "Flask"],
        correctIndex: 0,
        explanation: "Pandas provides DataFrames for reading, cleaning, and analyzing tabular CSV/Excel data.",
      },
    ],
  },
  {
    subjectSlug: "chemistry-data-foundations",
    topicSlug: "analytical-lab-titration",
    title: "Lab Report & Practical File Guide + Error Analysis",
    summary: "Structure clean practical files: Aim, Apparatus, Principle, Observation Table, Percentage Error & Precautions.",
    durationMins: 8,
    cards: [
      {
        id: "bsc-lab-1",
        type: "concept",
        title: "6-Part University Practical Format",
        body: "1. Aim & Apparatus\n2. Theory & Balanced Equation / Formula\n3. Observation Table (with SI units & least count!)\n4. Sample Calculation\n5. % Error = |Observed - Standard| / Standard × 100\n6. Result & Precautions.",
      },
      {
        id: "bsc-lab-2",
        type: "example",
        title: "Viva Voce Tip",
        body: "Examiners always ask: 'Why did you use this indicator?' and 'What is the least count of your burette/vernier calliper?'\nBurette least count = 0.1 mL; Vernier calliper typical LC = 0.01 cm.",
      },
      {
        id: "bsc-lab-q1",
        type: "quiz",
        title: "Quick Check",
        body: "Error calculation check.",
        question: "If measured g = 9.6 m/s² and standard g = 9.8 m/s², what is the approximate percentage error?",
        options: ["0.2%", "2.04%", "4.0%", "9.6%"],
        correctIndex: 1,
        explanation: "|9.6 - 9.8| / 9.8 × 100 = 0.2 / 9.8 × 100 ≈ 2.04%.",
      },
    ],
  },
  {
    subjectSlug: "physics-mechanics-waves",
    topicSlug: "gravitation-kepler",
    title: "MSc Entrances (IIT JAM, CUET-PG), CSIR-NET, GATE & Research",
    summary: "Subject roadmaps for Physics, Chemistry, Maths, Biology & CS plus undergraduate mini-project ideas.",
    durationMins: 9,
    cards: [
      {
        id: "bsc-msc-1",
        type: "concept",
        title: "Post-BSc Entrance Pathways",
        body: "• IIT JAM & CUET-PG: Gateway to MSc at IITs, NITs, DU, JNU, Hyderabad Univ.\n• NIMCET: MCA at NITs for BSc CS/Maths students.\n• After MSc: CSIR-NET (JRF/Lectureship) & GATE for PhD / PSU roles.\n• Gov Exams: SSC CGL, UPSC CDS, State PSC.",
      },
      {
        id: "bsc-msc-2",
        type: "example",
        title: "BSc Final-Year Project Ideas",
        body: "• Physics: Solar cell I-V curve plotter with Arduino/Python.\n• Chemistry: Natural pH indicator from hibiscus/turmeric.\n• Maths/CS: Water quality classifier or SIR epidemic simulator in Python.",
      },
      {
        id: "bsc-msc-q1",
        type: "quiz",
        title: "Quick Check",
        body: "Entrance exam check.",
        question: "Which national exam is specifically used for MSc admissions into IITs?",
        options: ["IIT JAM", "CAT", "CLAT", "NEET"],
        correctIndex: 0,
        explanation: "IIT JAM (Joint Admission Test for Masters) grants admission to MSc and Integrated PhD programs at IITs.",
      },
    ],
  },
];

export async function seedPhase3And4() {
  const [bcom] = await db.select().from(tracks).where(eq(tracks.slug, "bcom")).limit(1);
  const [bsc] = await db.select().from(tracks).where(eq(tracks.slug, "bsc")).limit(1);
  if (!bcom || !bsc) return;

  const allSubs = await db.select().from(subjects);
  const allTops = await db.select().from(topics);
  const subBySlug = new Map(allSubs.map((s) => [s.slug, s.id]));
  const topBySlug = new Map(allTops.map((t) => [t.slug, t.id]));

  const existingLessons = await db.select({ title: lessons.title }).from(lessons);
  const existingTitles = new Set(existingLessons.map((l) => l.title));

  for (const item of EXTRA_BCOM_LESSONS) {
    if (existingTitles.has(item.title)) continue;
    const subjectId = subBySlug.get(item.subjectSlug);
    const topicId = topBySlug.get(item.topicSlug);
    if (!subjectId || !topicId) continue;
    await db.insert(lessons).values({
      trackId: bcom.id,
      subjectId,
      topicId,
      title: item.title,
      summary: item.summary,
      durationMins: item.durationMins,
      cardsJson: item.cards,
      orderIndex: 10,
    });
  }

  for (const item of EXTRA_BSC_LESSONS) {
    if (existingTitles.has(item.title)) continue;
    const subjectId = subBySlug.get(item.subjectSlug);
    const topicId = topBySlug.get(item.topicSlug);
    if (!subjectId || !topicId) continue;
    await db.insert(lessons).values({
      trackId: bsc.id,
      subjectId,
      topicId,
      title: item.title,
      summary: item.summary,
      durationMins: item.durationMins,
      cardsJson: item.cards,
      orderIndex: 10,
    });
  }

  // Ensure BSc roadmap also reflects Physics, Chemistry, Maths, Biology, CS paths
  const bscExtraRoadmap: RoadmapStep[] = [
    {
      step: 1,
      title: "Choose Your BSc Stream Focus (Physics / Chem / Maths / Bio / CS)",
      description:
        "Physics -> Simulation & Optics; Chemistry -> Analytical QC & Pharma; Maths -> Actuarial & Stats; Biology -> Biotech & Clinical Data; CS -> Software & Data Engineering.",
      skills: ["Core Theory", "Python / Excel", "Lab Precision"],
      roles: ["Research Intern", "Data Trainee", "Lab Analyst"],
      nextAction: "Complete Python & Lab Report mini-lessons",
    },
    {
      step: 2,
      title: "Build Practical Skills + Mini Research Project",
      description:
        "Document 1 reproducible project with data tables and error bars—valuable for both MSc SOPs and campus interviews.",
      skills: ["Pandas / NumPy", "Error Analysis", "Technical Writing"],
      roles: ["Junior Data Analyst", "QA/QC Chemist"],
      nextAction: "Download the Lab Report & Python CSV templates",
    },
    {
      step: 3,
      title: "Target MSc Entrances (IIT JAM / CUET-PG / NET / GATE) or Gov Jobs",
      description:
        "Take weekly timed mock tests, clear spaced-repetition mistakes, and review past-year topic frequencies.",
      skills: ["Timed Problem Solving", "Aptitude", "Interview Readiness"],
      roles: ["MSc Scholar", "Project Assistant", "SSC / Banking Aspirant"],
      nextAction: "Follow your personalized Weekly Study Plan",
    },
  ];

  const [bscMap] = await db
    .select()
    .from(careerRoadmaps)
    .where(eq(careerRoadmaps.trackId, bsc.id))
    .limit(1);
  if (bscMap && bscMap.stepsJson.length <= 3) {
    await db
      .update(careerRoadmaps)
      .set({ stepsJson: bscExtraRoadmap })
      .where(eq(careerRoadmaps.id, bscMap.id));
  }

  // Seed ethical clearly-labeled sponsor slots (never uses mood data)
  const existingSponsors = await db.select({ id: sponsorSlots.id }).from(sponsorSlots).limit(1);
  if (existingSponsors.length === 0) {
    await db.insert(sponsorSlots).values([
      {
        placement: "dashboard_banner",
        title: "Free Tally & GST Certification Bootcamp (Partner)",
        description: "Weekend live workshop for Indian BCom undergraduates. Clearly labeled partner slot.",
        targetUrl: "https://skillprep.in/for-colleges",
        badgeLabel: "Sponsored",
        isActive: true,
      },
      {
        placement: "resources_card",
        title: "IIT JAM & CUET-PG Prep Booklist (Affiliate)",
        description: "Curated standard reference textbooks for BSc Physics, Chemistry & Maths.",
        targetUrl: "https://skillprep.in/pricing",
        badgeLabel: "Affiliate",
        isActive: true,
      },
    ]);
  }
}
