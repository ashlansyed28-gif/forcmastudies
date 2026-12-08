export type CmaStage = "foundation" | "intermediate" | "final";

export interface CmaChapterConfig {
  slug: string;
  name: string;
  weightagePct: number;
  topicTags: string[];
}

export interface CmaPaperConfig {
  paperCode: string;
  paperNumber: number;
  stage: CmaStage;
  group: string;
  name: string;
  subjectName: string;
  totalMarks: number;
  semesterSlot: number;
  electiveCode?: "20A" | "20B" | "20C";
  chapters: CmaChapterConfig[];
}

/**
 * Single source of truth for ICMAI CMA Syllabus 2022.
 * All papers carry 100 marks; chapter weightages reflect official paper allocations.
 * Update only this file when ICMAI notifies a future syllabus revision.
 */
export const CMA_SYLLABUS_2022: CmaPaperConfig[] = [
  // ============================================================
  // STAGE 1: FOUNDATION (4 Papers, 400 Marks)
  // ============================================================
  {
    paperCode: "P1",
    paperNumber: 1,
    stage: "foundation",
    group: "Foundation",
    name: "Fundamentals of Business Laws and Business Communication",
    subjectName: "Fundamentals of Business Laws and Business Communication",
    totalMarks: 100,
    semesterSlot: 1,
    chapters: [
      {
        slug: "p1-business-laws",
        name: "Business Laws (Indian Contract Act, Sale of Goods & Negotiable Instruments)",
        weightagePct: 80,
        topicTags: ["Indian Contract Act 1872", "Sale of Goods Act 1930", "Negotiable Instruments Act 1881"],
      },
      {
        slug: "p1-business-communication",
        name: "Business Communication",
        weightagePct: 20,
        topicTags: ["7 Cs of Communication", "Business Correspondence", "Verbal & Non-Verbal"],
      },
    ],
  },
  {
    paperCode: "P2",
    paperNumber: 2,
    stage: "foundation",
    group: "Foundation",
    name: "Fundamentals of Financial and Cost Accounting",
    subjectName: "Fundamentals of Financial and Cost Accounting",
    totalMarks: 100,
    semesterSlot: 1,
    chapters: [
      {
        slug: "p2-financial-accounting",
        name: "Fundamentals of Financial Accounting",
        weightagePct: 70,
        topicTags: ["Accounting Principles", "BRS", "Depreciation", "Bills of Exchange", "Final Accounts"],
      },
      {
        slug: "p2-cost-accounting",
        name: "Fundamentals of Cost Accounting",
        weightagePct: 30,
        topicTags: ["Cost Concepts", "Cost Sheet", "Material & Labour Basics"],
      },
    ],
  },
  {
    paperCode: "P3",
    paperNumber: 3,
    stage: "foundation",
    group: "Foundation",
    name: "Fundamentals of Business Mathematics and Statistics",
    subjectName: "Fundamentals of Business Mathematics and Statistics",
    totalMarks: 100,
    semesterSlot: 1,
    chapters: [
      {
        slug: "p3-mathematics",
        name: "Business Mathematics",
        weightagePct: 40,
        topicTags: ["Ratio & Proportion", "AP/GP", "Time Value of Money", "Quadratic Equations", "Indices & Logs"],
      },
      {
        slug: "p3-statistics",
        name: "Business Statistics",
        weightagePct: 60,
        topicTags: ["Central Tendency", "Dispersion", "Correlation & Regression", "Probability", "Index Numbers"],
      },
    ],
  },
  {
    paperCode: "P4",
    paperNumber: 4,
    stage: "foundation",
    group: "Foundation",
    name: "Fundamentals of Business Economics and Management",
    subjectName: "Fundamentals of Business Economics and Management",
    totalMarks: 100,
    semesterSlot: 1,
    chapters: [
      {
        slug: "p4-economics",
        name: "Fundamentals of Business Economics",
        weightagePct: 70,
        topicTags: ["Demand & Supply", "Elasticity", "Production & Cost", "Market Forms", "Money & Banking"],
      },
      {
        slug: "p4-management",
        name: "Fundamentals of Management",
        weightagePct: 30,
        topicTags: ["Planning & Organising", "Staffing & Directing", "Motivation & Leadership", "Control"],
      },
    ],
  },

  // ============================================================
  // STAGE 2: INTERMEDIATE (Group I: Papers 5-8, Group II: Papers 9-12)
  // ============================================================
  {
    paperCode: "P5",
    paperNumber: 5,
    stage: "intermediate",
    group: "Group I",
    name: "Business Laws and Ethics",
    subjectName: "Business Laws and Ethics",
    totalMarks: 100,
    semesterSlot: 2,
    chapters: [
      {
        slug: "p5-business-laws",
        name: "Commercial / Business Laws",
        weightagePct: 30,
        topicTags: ["Special Contracts", "Partnership Act 1932", "LLP Act 2008", "Negotiable Instruments"],
      },
      {
        slug: "p5-industrial-laws",
        name: "Industrial Laws",
        weightagePct: 15,
        topicTags: ["Factories Act", "Payment of Gratuity", "EPF & MP Act", "Code on Wages / ESI"],
      },
      {
        slug: "p5-corporate-laws",
        name: "Corporate Laws (Companies Act, 2013)",
        weightagePct: 40,
        topicTags: ["Incorporation", "Share Capital & Debentures", "General Meetings", "Directors Basics"],
      },
      {
        slug: "p5-business-ethics",
        name: "Business Ethics",
        weightagePct: 15,
        topicTags: ["Seven Principles of Public Life", "Corporate Governance Ethics", "Ethical Dilemmas"],
      },
    ],
  },
  {
    paperCode: "P6",
    paperNumber: 6,
    stage: "intermediate",
    group: "Group I",
    name: "Financial Accounting",
    subjectName: "Financial Accounting",
    totalMarks: 100,
    semesterSlot: 2,
    chapters: [
      {
        slug: "p6-accounting-fundamentals",
        name: "Accounting Fundamentals",
        weightagePct: 15,
        topicTags: ["Rectification of Errors", "BRS", "Capital vs Revenue", "Inventory Valuation"],
      },
      {
        slug: "p6-special-transactions",
        name: "Special Transactions (Bills, Consignment, Joint Venture, Insurance Claims)",
        weightagePct: 10,
        topicTags: ["Consignment", "Joint Venture", "Insurance Claims", "Royalty & Hire Purchase"],
      },
      {
        slug: "p6-financial-statements",
        name: "Preparation of Financial Statements (Profit & Non-Profit, Incomplete Records)",
        weightagePct: 20,
        topicTags: ["NPO Income & Expenditure", "Single Entry", "Trading & P&L"],
      },
      {
        slug: "p6-partnership-accounts",
        name: "Partnership Accounts",
        weightagePct: 20,
        topicTags: ["Admission/Retirement", "Dissolution", "Garner vs Murray", "Piecemeal Distribution"],
      },
      {
        slug: "p6-lease-branch-departmental",
        name: "Lease, Branch and Departmental Accounts",
        weightagePct: 15,
        topicTags: ["Debtors & Stock System", "Independent Branch", "Departmental Transfers", "Lease"],
      },
      {
        slug: "p6-accounting-standards",
        name: "Accounting Standards (AS 1, 2, 10, 11, 12, 16, 22)",
        weightagePct: 20,
        topicTags: ["AS-1", "AS-2 Inventory", "AS-10 PPE", "AS-11 Forex", "AS-12 Grants", "AS-16 Borrowing", "AS-22 Deferred Tax"],
      },
    ],
  },
  {
    paperCode: "P7",
    paperNumber: 7,
    stage: "intermediate",
    group: "Group I",
    name: "Direct and Indirect Taxation",
    subjectName: "Direct and Indirect Taxation",
    totalMarks: 100,
    semesterSlot: 2,
    chapters: [
      {
        slug: "p7-direct-tax",
        name: "Direct Taxation (Income Tax Act, 1961)",
        weightagePct: 50,
        topicTags: ["Residential Status", "5 Heads of Income", "Chapter VI-A Deductions", "TDS & Advance Tax"],
      },
      {
        slug: "p7-indirect-tax",
        name: "Indirect Taxation (GST & Customs Basics)",
        weightagePct: 50,
        topicTags: ["Supply & Levy", "Time, Place & Value of Supply", "ITC & Blocked Credit", "Registration & Returns", "Customs Duty Basics"],
      },
    ],
  },
  {
    paperCode: "P8",
    paperNumber: 8,
    stage: "intermediate",
    group: "Group I",
    name: "Cost Accounting",
    subjectName: "Cost Accounting",
    totalMarks: 100,
    semesterSlot: 2,
    chapters: [
      {
        slug: "p8-introduction",
        name: "Introduction to Cost Accounting & Cost Elements (CAS 1-24)",
        weightagePct: 40,
        topicTags: ["CAS Standards", "Material & EOQ", "Labour Plans (Halsey/Rowan)", "Overheads & Absorption", "Cost Sheet"],
      },
      {
        slug: "p8-methods-of-costing",
        name: "Methods of Costing",
        weightagePct: 30,
        topicTags: ["Job & Batch Costing", "Contract Costing", "Process Costing", "Operating/Service Costing", "Joint & By-Products"],
      },
      {
        slug: "p8-cost-accounting-techniques",
        name: "Cost Accounting Techniques",
        weightagePct: 30,
        topicTags: ["Marginal Costing & CVP", "Standard Costing Variances", "Budget & Budgetary Control"],
      },
    ],
  },
  {
    paperCode: "P9",
    paperNumber: 9,
    stage: "intermediate",
    group: "Group II",
    name: "Operations Management and Strategic Management",
    subjectName: "Operations Management and Strategic Management",
    totalMarks: 100,
    semesterSlot: 3,
    chapters: [
      {
        slug: "p9-operations-management",
        name: "Operations Management",
        weightagePct: 60,
        topicTags: ["Operations Planning", "Capacity & Forecasting", "Linear Programming / Transportation / Assignment", "PERT/CPM", "Quality & Maintenance"],
      },
      {
        slug: "p9-strategic-management",
        name: "Strategic Management",
        weightagePct: 40,
        topicTags: ["Mission & Vision", "Porter Five Forces", "SWOT & BCG Matrix", "Value Chain", "Strategy Implementation"],
      },
    ],
  },
  {
    paperCode: "P10",
    paperNumber: 10,
    stage: "intermediate",
    group: "Group II",
    name: "Corporate Accounting and Auditing",
    subjectName: "Corporate Accounting and Auditing",
    totalMarks: 100,
    semesterSlot: 3,
    chapters: [
      {
        slug: "p10-corporate-accounting",
        name: "Corporate Accounting",
        weightagePct: 50,
        topicTags: ["Shares & Debentures", "Buyback u/s 68", "Redemption & DRR", "Schedule III", "Banking/Insurance/Electricity Accounts", "Cash Flow"],
      },
      {
        slug: "p10-auditing",
        name: "Auditing",
        weightagePct: 50,
        topicTags: ["Auditing Concepts", "Audit Risk & Internal Control", "Company Auditor Sec 139-143", "CARO 2020", "Audit of Special Entities"],
      },
    ],
  },
  {
    paperCode: "P11",
    paperNumber: 11,
    stage: "intermediate",
    group: "Group II",
    name: "Financial Management and Business Data Analytics",
    subjectName: "Financial Management and Business Data Analytics",
    totalMarks: 100,
    semesterSlot: 3,
    chapters: [
      {
        slug: "p11-financial-management",
        name: "Financial Management",
        weightagePct: 80,
        topicTags: ["Financial Ratios", "Cost of Capital (WACC)", "Capital Structure & Leverage", "Capital Budgeting (NPV/IRR)", "Working Capital", "Dividend Policy"],
      },
      {
        slug: "p11-data-analytics",
        name: "Business Data Analytics",
        weightagePct: 20,
        topicTags: ["Data Sources & Cleaning", "Data Mining & Predictive Basics", "Data Visualisation & FinTech"],
      },
    ],
  },
  {
    paperCode: "P12",
    paperNumber: 12,
    stage: "intermediate",
    group: "Group II",
    name: "Management Accounting",
    subjectName: "Management Accounting",
    totalMarks: 100,
    semesterSlot: 3,
    chapters: [
      { slug: "p12-intro", name: "Introduction to Management Accounting", weightagePct: 5, topicTags: ["Role of Management Accountant", "Financial vs Management Accounting"] },
      { slug: "p12-abc", name: "Activity Based Costing (ABC)", weightagePct: 10, topicTags: ["Cost Pools", "Cost Drivers", "ABC vs Traditional Absorption"] },
      { slug: "p12-decision-making-tools", name: "Decision Making Tools", weightagePct: 30, topicTags: ["Marginal Costing", "Make or Buy", "Key Factor / Limiting Factor", "Shutdown Point", "Pricing"] },
      { slug: "p12-standard-costing", name: "Standard Costing and Variances", weightagePct: 15, topicTags: ["Material Variance", "Labour Variance", "Overhead Variance", "Sales Variance"] },
      { slug: "p12-budgeting", name: "Forecasting, Budgeting and Budgetary Control", weightagePct: 15, topicTags: ["Flexible Budget", "Cash Budget", "Zero-Based Budgeting", "Performance Budgeting"] },
      { slug: "p12-divisional-performance", name: "Divisional Performance Measurement", weightagePct: 10, topicTags: ["ROI", "Residual Income", "Transfer Pricing", "EVA"] },
      { slug: "p12-responsibility-accounting", name: "Responsibility Accounting", weightagePct: 5, topicTags: ["Cost Centre", "Profit Centre", "Investment Centre", "Revenue Centre"] },
      { slug: "p12-decision-theory", name: "Decision Theory", weightagePct: 10, topicTags: ["Expected Monetary Value (EMV)", "Decision Trees", "Maximax/Maximin/Minimax Regret", "EVPI"] },
    ],
  },

  // ============================================================
  // STAGE 3: FINAL (Group III: Papers 13-16, Group IV: Papers 17-20)
  // ============================================================
  {
    paperCode: "P13",
    paperNumber: 13,
    stage: "final",
    group: "Group III",
    name: "Corporate and Economic Laws",
    subjectName: "Corporate and Economic Laws",
    totalMarks: 100,
    semesterSlot: 4,
    chapters: [
      {
        slug: "p13-corporate-laws",
        name: "Corporate Laws",
        weightagePct: 60,
        topicTags: ["Board Powers & Meetings", "Oppression & Mismanagement", "Mergers & Amalgamations", "IBC 2016 CIRP & CoC", "Corporate Governance"],
      },
      {
        slug: "p13-economic-laws",
        name: "Economic Laws and Regulations",
        weightagePct: 40,
        topicTags: ["SEBI ICDR/LODR/PIT", "FEMA 1999", "Competition Act 2002", "PMLA 2002", "Banking & Insurance Laws"],
      },
    ],
  },
  {
    paperCode: "P14",
    paperNumber: 14,
    stage: "final",
    group: "Group III",
    name: "Strategic Financial Management",
    subjectName: "Strategic Financial Management",
    totalMarks: 100,
    semesterSlot: 4,
    chapters: [
      { slug: "p14-investment-decisions", name: "Investment Decisions", weightagePct: 25, topicTags: ["Risk-Adjusted NPV", "Certainty Equivalent", "Simulation & Sensitivity", "Leasing vs Buying"] },
      { slug: "p14-security-portfolio", name: "Security Analysis and Portfolio Management", weightagePct: 35, topicTags: ["Bond Valuation & Duration", "CAPM & SML", "Markowitz Portfolio", "Sharpe/Treynor/Jensen Alpha", "Mutual Funds"] },
      { slug: "p14-risk-management", name: "Financial Risk Management", weightagePct: 20, topicTags: ["Forwards & Futures", "Options & Black-Scholes", "Interest Rate Swaps & FRAs", "VaR"] },
      { slug: "p14-international-fm", name: "International Financial Management", weightagePct: 15, topicTags: ["Forex Cross Rates", "Interest Rate Parity", "Purchasing Power Parity", "Money Market Hedge"] },
      { slug: "p14-digital-finance", name: "Digital Finance", weightagePct: 5, topicTags: ["FinTech", "Blockchain & CBDC", "UPI & Digital Ecosystems"] },
    ],
  },
  {
    paperCode: "P15",
    paperNumber: 15,
    stage: "final",
    group: "Group III",
    name: "Direct Tax Laws and International Taxation",
    subjectName: "Direct Tax Laws and International Taxation",
    totalMarks: 100,
    semesterSlot: 4,
    chapters: [
      {
        slug: "p15-direct-tax",
        name: "Direct Tax Laws",
        weightagePct: 60,
        topicTags: ["Corporate Taxation", "MAT 115JB & 115BAA", "Assessments, Appeals & Penalties", "Tax Planning & GAAR", "Business Restructuring Tax"],
      },
      {
        slug: "p15-international-tax",
        name: "International Taxation",
        weightagePct: 40,
        topicTags: ["Residential Status & POEM", "DTAA Relief u/s 90 & 91", "Transfer Pricing Sec 92-92F", "NRI Taxation", "Equalisation Levy & BEPS"],
      },
    ],
  },
  {
    paperCode: "P16",
    paperNumber: 16,
    stage: "final",
    group: "Group III",
    name: "Strategic Cost Management",
    subjectName: "Strategic Cost Management",
    totalMarks: 100,
    semesterSlot: 4,
    chapters: [
      {
        slug: "p16-scm-decision-making",
        name: "Strategic Cost Management for Decision Making",
        weightagePct: 60,
        topicTags: ["Value Chain Analysis", "Target Costing & Kaizen", "Life-Cycle Costing", "Theory of Constraints (Throughput)", "Cost of Quality", "ABM & JIT"],
      },
      {
        slug: "p16-quantitative-techniques",
        name: "Quantitative Techniques in Decision Making",
        weightagePct: 40,
        topicTags: ["Linear Programming (Simplex & Dual)", "Transportation & Assignment", "Simulation & Game Theory", "Learning Curve", "Network PERT/CPM Crashing"],
      },
    ],
  },
  {
    paperCode: "P17",
    paperNumber: 17,
    stage: "final",
    group: "Group IV",
    name: "Cost and Management Audit",
    subjectName: "Cost and Management Audit",
    totalMarks: 100,
    semesterSlot: 5,
    chapters: [
      { slug: "p17-cost-audit", name: "Cost Audit", weightagePct: 50, topicTags: ["Sec 148 Companies Act", "Companies Cost Records & Audit Rules", "CRA-1 to CRA-4", "Cost Auditing Standards 101-104", "XBRL Taxonomy"] },
      { slug: "p17-management-audit", name: "Management Audit", weightagePct: 25, topicTags: ["Management Audit Scope", "Capacity Utilisation", "Energy, Environment & ESG Audit", "Corporate Image Audit"] },
      { slug: "p17-internal-control-audit", name: "Internal Control, Internal Audit and Operational Audit", weightagePct: 15, topicTags: ["Internal Audit Sec 138", "Operational Review", "COSO Control Framework"] },
      { slug: "p17-forensic-aml", name: "Forensic Audit and Anti-Money Laundering", weightagePct: 10, topicTags: ["Fraud Red Flags", "Forensic Investigation", "PMLA & AML Compliance"] },
    ],
  },
  {
    paperCode: "P18",
    paperNumber: 18,
    stage: "final",
    group: "Group IV",
    name: "Corporate Financial Reporting",
    subjectName: "Corporate Financial Reporting",
    totalMarks: 100,
    semesterSlot: 5,
    chapters: [
      { slug: "p18-ind-as", name: "Indian Accounting Standards (Ind AS)", weightagePct: 25, topicTags: ["Ind AS 115 Revenue", "Ind AS 116 Leases", "Ind AS 36 Impairment", "Ind AS 19 Employee Benefits"] },
      { slug: "p18-valuation-fi-nbfc", name: "Valuation of Shares, Financial Instruments and NBFCs", weightagePct: 15, topicTags: ["Ind AS 109 Financial Instruments", "ECL Impairment", "Share Valuation", "NBFC Prudential Norms"] },
      { slug: "p18-business-combinations", name: "Business Combinations (Ind AS 103)", weightagePct: 20, topicTags: ["Acquisition Method", "Goodwill & NCI", "Common Control Mergers"] },
      { slug: "p18-consolidated-statements", name: "Consolidated Financial Statements (Ind AS 110 & 111)", weightagePct: 20, topicTags: ["Control Definition", "Subsidiary Consolidation", "Associates & JVs Ind AS 28"] },
      { slug: "p18-recent-developments", name: "Recent Developments in Financial Reporting", weightagePct: 10, topicTags: ["BRSR / ESG Reporting", "Integrated Reporting (<IR>)", "XBRL"] },
      { slug: "p18-government-accounting", name: "Government Accounting in India", weightagePct: 10, topicTags: ["IGAS Standards", "C&AG", "Public Financial Management"] },
    ],
  },
  {
    paperCode: "P19",
    paperNumber: 19,
    stage: "final",
    group: "Group IV",
    name: "Indirect Tax Laws and Practice",
    subjectName: "Indirect Tax Laws and Practice",
    totalMarks: 100,
    semesterSlot: 5,
    chapters: [
      {
        slug: "p19-gst",
        name: "Goods and Services Tax (GST) Laws & Practice",
        weightagePct: 70,
        topicTags: ["Place/Time/Value of Supply", "ITC Reversals Rule 42/43", "Zero-Rated Exports & Rule 89 Refunds", "Demand, Adjudication & Appeals", "Advance Ruling & Anti-Profiteering"],
      },
      {
        slug: "p19-customs",
        name: "Customs Act & Foreign Trade Policy (FTP)",
        weightagePct: 30,
        topicTags: ["Customs Valuation Rules 2007", "Warehousing & Baggage", "Duty Drawback Sec 74/75", "Foreign Trade Policy"],
      },
    ],
  },
  {
    paperCode: "P20A",
    paperNumber: 20,
    stage: "final",
    group: "Group IV (Elective)",
    name: "Elective 20A: Strategic Performance Management and Business Valuation",
    subjectName: "Strategic Performance Management and Business Valuation",
    totalMarks: 100,
    semesterSlot: 5,
    electiveCode: "20A",
    chapters: [
      { slug: "p20a-spm", name: "Strategic Performance Management", weightagePct: 50, topicTags: ["Balanced Scorecard", "DuPont & EVA/MVA", "Six Sigma & TQM", "Altman Z-Score & Distress"] },
      { slug: "p20a-business-valuation", name: "Business Valuation", weightagePct: 50, topicTags: ["DCF FCFF/FCFE", "Comparable Multiples", "Brand & Intangibles Valuation", "M&A Synergy & Swap Ratio"] },
    ],
  },
  {
    paperCode: "P20B",
    paperNumber: 20,
    stage: "final",
    group: "Group IV (Elective)",
    name: "Elective 20B: Risk Management in Banking and Insurance",
    subjectName: "Risk Management in Banking and Insurance",
    totalMarks: 100,
    semesterSlot: 5,
    electiveCode: "20B",
    chapters: [
      { slug: "p20b-banking-risk", name: "Risk Management in Banking", weightagePct: 60, topicTags: ["Basel III Tier-1/Tier-2 CRAR", "Credit & Market Risk (VaR)", "ALM & Liquidity Coverage Ratio", "RBI NPA Norms"] },
      { slug: "p20b-insurance-risk", name: "Risk Management in Insurance", weightagePct: 40, topicTags: ["Underwriting & Actuary", "Reinsurance Treaties", "IRDAI Solvency Margin", "Bancassurance"] },
    ],
  },
  {
    paperCode: "P20C",
    paperNumber: 20,
    stage: "final",
    group: "Group IV (Elective)",
    name: "Elective 20C: Entrepreneurship and Startup",
    subjectName: "Entrepreneurship and Startup",
    totalMarks: 100,
    semesterSlot: 5,
    electiveCode: "20C",
    chapters: [
      { slug: "p20c-entrepreneurial-mindset", name: "Entrepreneurial Skill Sets & Opportunity Sensing", weightagePct: 12, topicTags: ["Design Thinking", "Problem-Solution Fit", "Business Model Canvas"] },
      { slug: "p20c-startup-ecosystem", name: "Startup Ecosystem & Government Schemes", weightagePct: 13, topicTags: ["DPIIT Recognition", "Startup India Seed Fund", "Incubators & Accelerators"] },
      { slug: "p20c-ideation-mvp", name: "Business Idea Validation & MVP", weightagePct: 12, topicTags: ["Lean Startup", "MVP Testing", "Customer Discovery"] },
      { slug: "p20c-legal-ip", name: "Legal Structure, Compliance & Intellectual Property", weightagePct: 13, topicTags: ["Entity Selection (Pvt Ltd/LLP)", "Patents, Trademarks & Copyright", "ESOPs"] },
      { slug: "p20c-unit-economics", name: "Startup Finance & Unit Economics", weightagePct: 15, topicTags: ["CAC & LTV", "Burn Rate & Runway", "Sec 80-IAC Tax Holiday"] },
      { slug: "p20c-fundraising", name: "Funding Stages, Valuation & Term Sheets", weightagePct: 15, topicTags: ["Pre-Money vs Post-Money", "Cap Tables", "Angel/VC Term Sheets"] },
      { slug: "p20c-scaling-gtm", name: "Go-To-Market & Scaling Operations", weightagePct: 10, topicTags: ["GTM Channels", "Growth Metrics", "Product-Market Fit"] },
      { slug: "p20c-exit-strategies", name: "Turnaround, Exit Strategies & Succession", weightagePct: 10, topicTags: ["IPO Readiness", "M&A Exit", "Governance & Risk"] },
    ],
  },
];

export function getCmaPapersByStage(stage?: CmaStage | "all"): CmaPaperConfig[] {
  if (!stage || stage === "all") return CMA_SYLLABUS_2022;
  return CMA_SYLLABUS_2022.filter((p) => p.stage === stage);
}

export function findCmaPaperByCodeOrSubject(
  paperCode?: string | null,
  subjectName?: string | null
): CmaPaperConfig | undefined {
  if (paperCode) {
    const byCode = CMA_SYLLABUS_2022.find(
      (p) => p.paperCode.toUpperCase() === paperCode.toUpperCase()
    );
    if (byCode) return byCode;
  }
  if (subjectName) {
    const lower = subjectName.trim().toLowerCase();
    const exact = CMA_SYLLABUS_2022.find(
      (p) =>
        p.subjectName.toLowerCase() === lower ||
        p.name.toLowerCase() === lower
    );
    if (exact) return exact;

    // Fallback to longest matching canonical subject name to avoid short substring collisions
    return [...CMA_SYLLABUS_2022]
      .sort((a, b) => b.subjectName.length - a.subjectName.length)
      .find((p) => lower.includes(p.subjectName.toLowerCase()));
  }
  return undefined;
}
