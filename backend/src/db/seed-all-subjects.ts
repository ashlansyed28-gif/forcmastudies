import { and, eq } from "drizzle-orm";
import { db, tracks, subjects, topics, questions, changeAlerts } from "./index";

export interface SubjectSeedSpec {
  name: string;
  semester: number;
  cadence: "weekly" | "monthly";
  summary: string;
  sourceUrl: string;
  topics: Array<{ title: string; importance: number; frequency: number }>;
}

export const BCOM_FULL_SUBJECTS: SubjectSeedSpec[] = [
  {
    name: "Financial Accounting",
    semester: 1,
    cadence: "monthly",
    summary: "Accounting standards (AS/Ind AS basics), journal & ledger, BRS, depreciation, final accounts, and consignment/branch accounting.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Accounting Concepts, Conventions & AS Overview", importance: 9, frequency: 8 },
      { title: "Depreciation Accounting (SLM, WDV & Change of Method)", importance: 9, frequency: 9 },
      { title: "Final Accounts of Sole Proprietors & Adjustments", importance: 10, frequency: 9 },
    ],
  },
  {
    name: "Corporate Accounting",
    semester: 2,
    cadence: "monthly",
    summary: "Issue & forfeiture of shares/debentures, Schedule III Financial Statements, amalgamation (AS-14), and holding company consolidation.",
    sourceUrl: "https://www.mca.gov.in/",
    topics: [
      { title: "Issue, Forfeiture & Re-issue of Equity Shares", importance: 10, frequency: 9 },
      { title: "Schedule III Balance Sheet & Statement of P&L", importance: 9, frequency: 8 },
      { title: "Amalgamation & Internal Reconstruction", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Cost Accounting",
    semester: 3,
    cadence: "monthly",
    summary: "Cost sheet preparation, material control (EOQ, FIFO/LIFO), labour remuneration, overhead absorption, and process costing.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Cost Sheet & Cost Classification", importance: 10, frequency: 9 },
      { title: "Material Control, EOQ & Stock Levels", importance: 9, frequency: 8 },
      { title: "Process Costing & Abnormal Loss/Gain", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Management Accounting",
    semester: 4,
    cadence: "monthly",
    summary: "Ratio analysis, Cash Flow Statement (AS-3), budgetary control, marginal costing (CVP), and standard costing variances.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Accounting Ratios & Liquidity Analysis", importance: 9, frequency: 9 },
      { title: "Cash Flow Statement (Operating, Investing, Financing)", importance: 10, frequency: 9 },
      { title: "Marginal Costing & Break-Even Analysis", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Financial Management",
    semester: 4,
    cadence: "monthly",
    summary: "Time value of money, cost of capital (WACC), capital budgeting (NPV, IRR), leverage, dividend policy, and working capital management.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Capital Budgeting (NPV, IRR, Payback)", importance: 10, frequency: 9 },
      { title: "Cost of Capital (Kd, Ke, WACC)", importance: 9, frequency: 8 },
      { title: "Operating & Financial Leverage", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Auditing",
    semester: 5,
    cadence: "monthly",
    summary: "Audit planning, internal control, vouching & verification, company auditor appointment/removal (Sec 139–143), and CARO reporting.",
    sourceUrl: "https://www.mca.gov.in/",
    topics: [
      { title: "Vouching & Verification of Assets and Liabilities", importance: 9, frequency: 9 },
      { title: "Appointment, Qualifications & Duties of Company Auditor", importance: 10, frequency: 9 },
      { title: "Internal Control & Audit Sampling", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Income Tax Law",
    semester: 5,
    cadence: "weekly",
    summary: "Residential status, 5 heads of income (Salary, House Property, PGBP, Capital Gains, Other Sources), Chapter VI-A deductions, and New vs Old Regime.",
    sourceUrl: "https://www.incometax.gov.in/iec/foportal/",
    topics: [
      { title: "Residential Status & Scope of Total Income (Sec 5 & 6)", importance: 10, frequency: 10 },
      { title: "Income from Salary & Standard Deduction", importance: 9, frequency: 9 },
      { title: "Chapter VI-A Deductions & New Tax Regime Slabs", importance: 10, frequency: 9 },
    ],
  },
  {
    name: "Goods and Services Tax (GST)",
    semester: 6,
    cadence: "weekly",
    summary: "Supply definitions, CGST/SGST/IGST place & time of supply, value of supply u/s 15, Input Tax Credit (GSTR-2B, Sec 17(5)), and return filing.",
    sourceUrl: "https://cbic-gst.gov.in/",
    topics: [
      { title: "Levy, Composite vs Mixed Supply & Reverse Charge", importance: 10, frequency: 9 },
      { title: "Input Tax Credit (GSTR-2B, Rule 88A, Blocked Credits)", importance: 10, frequency: 10 },
      { title: "GST Registration Thresholds & Return Cycle (GSTR-1/3B)", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Business Law",
    semester: 2,
    cadence: "monthly",
    summary: "Indian Contract Act 1872, Sale of Goods Act 1930, Indian Partnership Act 1932, LLP Act 2008, and Negotiable Instruments Act.",
    sourceUrl: "https://www.mca.gov.in/",
    topics: [
      { title: "Offer, Acceptance, Consideration & Capacity (Contract Act)", importance: 10, frequency: 9 },
      { title: "Conditions vs Warranties & Unpaid Seller (Sale of Goods)", importance: 9, frequency: 8 },
      { title: "Cheque Dishonour u/s 138 (Negotiable Instruments Act)", importance: 8, frequency: 8 },
    ],
  },
  {
    name: "Company Law",
    semester: 3,
    cadence: "weekly",
    summary: "Companies Act 2013: incorporation, MoA & AoA, prospectus, share capital, directors' duties, board/general meetings, and CSR.",
    sourceUrl: "https://www.mca.gov.in/",
    topics: [
      { title: "MoA, AoA & Doctrine of Indoor Management", importance: 9, frequency: 9 },
      { title: "Meetings, Quorum, Proxy & Special Resolutions", importance: 10, frequency: 9 },
      { title: "Directors, Independent Directors & CSR (Sec 135)", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Corporate Governance",
    semester: 6,
    cadence: "weekly",
    summary: "Board independence, Audit & Risk Committees, SEBI LODR Regulations, stakeholder ethics, whistle-blower policy, and ESG reporting (BRSR).",
    sourceUrl: "https://www.sebi.gov.in/",
    topics: [
      { title: "SEBI LODR Board Composition & Audit Committee", importance: 10, frequency: 9 },
      { title: "Business Responsibility & Sustainability Reporting (BRSR)", importance: 9, frequency: 8 },
      { title: "Whistle-Blower & Related Party Transaction Controls", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Microeconomics",
    semester: 1,
    cadence: "monthly",
    summary: "Demand elasticity, indifference curves, production laws, cost curves, and market structures (perfect competition, monopoly, oligopoly).",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Price Elasticity of Demand & Consumer Equilibrium", importance: 9, frequency: 9 },
      { title: "Law of Variable Proportions & Returns to Scale", importance: 9, frequency: 8 },
      { title: "Monopoly, Monopolistic Competition & Kinked Demand", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Macroeconomics",
    semester: 2,
    cadence: "monthly",
    summary: "National income (GDP/GNP), Keynesian multiplier, IS-LM model, RBI monetary policy tools (repo, CRR, SLR), inflation, and fiscal deficit.",
    sourceUrl: "https://www.rbi.org.in/",
    topics: [
      { title: "National Income Accounting (GDP, GNP, NNP at FC)", importance: 9, frequency: 9 },
      { title: "RBI Monetary Policy Instruments (Repo, Reverse Repo, CRR)", importance: 10, frequency: 9 },
      { title: "Keynesian Investment Multiplier & Inflation Control", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Business Economics",
    semester: 2,
    cadence: "monthly",
    summary: "Demand forecasting, break-even pricing, pricing strategies in Indian markets, and business cycles.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Demand Forecasting Methods & Price Skimming/Penetration", importance: 9, frequency: 8 },
      { title: "Cost-Output Relationship & Economies of Scale", importance: 8, frequency: 8 },
      { title: "Phases of Business Cycles & Stabilization", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Business Organisation and Management",
    semester: 1,
    cadence: "monthly",
    summary: "Forms of business ownership, Fayol & Taylor management principles, planning, organising, delegation, leadership, and controlling.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Sole Proprietorship, Partnership, LLP & Company Comparison", importance: 9, frequency: 9 },
      { title: "Fayol's 14 Principles & Scientific Management", importance: 9, frequency: 8 },
      { title: "Delegation vs Decentralisation & Span of Control", importance: 8, frequency: 8 },
    ],
  },
  {
    name: "Marketing",
    semester: 3,
    cadence: "monthly",
    summary: "STP (Segmentation, Targeting, Positioning), 4Ps/7Ps marketing mix, product life cycle, branding, and digital/social marketing.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Segmentation, Targeting & Positioning (STP)", importance: 9, frequency: 9 },
      { title: "Product Life Cycle (PLC) & 4Ps of Marketing", importance: 10, frequency: 9 },
      { title: "Consumer Buying Behaviour & Digital Funnel", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Human Resource Management",
    semester: 4,
    cadence: "monthly",
    summary: "HR planning, job analysis, recruitment & selection, training & development, 360-degree performance appraisal, and industrial relations.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Job Description vs Job Specification & Recruitment", importance: 9, frequency: 8 },
      { title: "Performance Appraisal Methods (360-Degree, MBO)", importance: 9, frequency: 9 },
      { title: "On-the-Job vs Off-the-Job Training & Compensation", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "International Business",
    semester: 5,
    cadence: "monthly",
    summary: "Theories of international trade, WTO, FEMA & balance of payments, FDI, export-import documentation, and foreign exchange risk.",
    sourceUrl: "https://www.rbi.org.in/",
    topics: [
      { title: "Comparative Advantage, WTO & Trade Barriers", importance: 9, frequency: 8 },
      { title: "Balance of Payments (Current vs Capital Account)", importance: 10, frequency: 9 },
      { title: "Export Documentation (Bill of Lading, Letter of Credit)", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Business Mathematics",
    semester: 2,
    cadence: "monthly",
    summary: "Matrices & determinants, calculus for marginal cost/revenue, compound interest, annuities, EMI calculations, and linear programming.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Simple/Compound Interest, Annuities & Present Value", importance: 10, frequency: 9 },
      { title: "Matrices, Inverse & Linear Equations", importance: 8, frequency: 8 },
      { title: "Derivatives Applied to Marginal Revenue & Profit Max", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Business Statistics",
    semester: 3,
    cadence: "monthly",
    summary: "Measures of central tendency & dispersion, correlation & regression, index numbers, time series forecasting, and probability distributions.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Mean, Median, Mode & Standard Deviation", importance: 9, frequency: 9 },
      { title: "Karl Pearson Correlation & Linear Regression", importance: 10, frequency: 9 },
      { title: "Index Numbers (Laspeyres, Paasche, Fisher Ideal)", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Business Analytics",
    semester: 5,
    cadence: "monthly",
    summary: "Descriptive, predictive & prescriptive analytics, Excel Pivot/Power Query, KPI dashboards, A/B testing, and cohort metrics.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Descriptive vs Predictive vs Prescriptive Analytics", importance: 9, frequency: 8 },
      { title: "Excel Pivot Tables, XLOOKUP & KPI Dashboards", importance: 10, frequency: 9 },
      { title: "Hypothesis Testing & Regression Forecasting", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Computerised Accounting",
    semester: 4,
    cadence: "monthly",
    summary: "Accounting Information Systems, TallyPrime company setup, voucher entry (F4–F9), GST configuration, BRS, and audit trail compliance.",
    sourceUrl: "https://www.mca.gov.in/",
    topics: [
      { title: "Voucher Entry Shortcuts & Ledger Grouping in TallyPrime", importance: 10, frequency: 9 },
      { title: "GST Configuration, HSN/SAC & GSTR-1 Export", importance: 9, frequency: 9 },
      { title: "Audit Trail (Edit Log) & Automated Bank Reconciliation", importance: 8, frequency: 7 },
    ],
  },
];

export const BSC_FULL_SUBJECTS: SubjectSeedSpec[] = [
  {
    name: "Physics",
    semester: 1,
    cadence: "monthly",
    summary: "Classical mechanics, rotational motion, waves & optics, electromagnetism, thermodynamics, and quantum mechanics foundations.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Rotational Dynamics & Moment of Inertia", importance: 9, frequency: 9 },
      { title: "Thermodynamics Laws & Carnot Cycle", importance: 10, frequency: 9 },
      { title: "Maxwell Equations & Wave Optics Interference", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Chemistry",
    semester: 1,
    cadence: "monthly",
    summary: "Atomic structure, chemical bonding, thermodynamics & equilibrium, organic reaction mechanisms, coordination chemistry, and volumetric analysis.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "VSEPR, Molecular Orbital Theory & Hybridisation", importance: 9, frequency: 9 },
      { title: "Chemical Equilibrium, Buffers & pH Calculations", importance: 10, frequency: 9 },
      { title: "SN1/SN2 Mechanisms & Aromaticity (Huckel Rule)", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Mathematics",
    semester: 1,
    cadence: "monthly",
    summary: "Differential & integral calculus, linear algebra (eigenvalues), differential equations, real analysis, and group theory.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Vector Spaces, Rank & Eigenvalues/Eigenvectors", importance: 10, frequency: 9 },
      { title: "Limits, Continuity & Mean Value Theorems", importance: 9, frequency: 9 },
      { title: "Ordinary Differential Equations (1st & 2nd Order)", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Statistics",
    semester: 2,
    cadence: "monthly",
    summary: "Probability axioms, Binomial/Poisson/Normal distributions, sampling theory, point estimation, hypothesis testing (t, chi-square, ANOVA).",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Normal, Poisson & Binomial Distributions", importance: 10, frequency: 9 },
      { title: "Hypothesis Testing, p-value & Type I/II Errors", importance: 10, frequency: 9 },
      { title: "ANOVA & Chi-Square Goodness-of-Fit", importance: 8, frequency: 8 },
    ],
  },
  {
    name: "Biology",
    semester: 1,
    cadence: "monthly",
    summary: "Cell structure & organelles, biomolecules, cellular respiration & photosynthesis, Mendelian genetics, and ecosystem dynamics.",
    sourceUrl: "https://ncert.nic.in/",
    topics: [
      { title: "Cell Organelles, Mitosis & Meiosis", importance: 9, frequency: 9 },
      { title: "DNA Replication, Transcription & Genetic Code", importance: 10, frequency: 9 },
      { title: "Enzyme Kinetics & Metabolic Pathways (ATP)", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Botany",
    semester: 2,
    cadence: "monthly",
    summary: "Plant taxonomy, cryptogams & angiosperm anatomy, photosynthesis (C3/C4), plant hormones, and plant pathology.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "C3 vs C4 Photosynthesis & Photorespiration", importance: 10, frequency: 9 },
      { title: "Plant Growth Regulators (Auxin, Gibberellin, ABA)", importance: 9, frequency: 8 },
      { title: "Vascular Bundles & Secondary Growth in Stems", importance: 8, frequency: 8 },
    ],
  },
  {
    name: "Zoology",
    semester: 2,
    cadence: "monthly",
    summary: "Non-chordate & chordate diversity, comparative anatomy, human physiology, developmental biology, and evolutionary theory.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Human Cardiac Cycle, Respiration & Nephron Function", importance: 10, frequency: 9 },
      { title: "Phylum Chordata Classification & Adaptations", importance: 9, frequency: 8 },
      { title: "Embryonic Cleavage & Gastrulation Stages", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Microbiology",
    semester: 3,
    cadence: "monthly",
    summary: "Microbial taxonomy, Gram staining, bacterial growth curves, sterilization, virology, and industrial fermentation.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Gram-Positive vs Gram-Negative Cell Wall & Staining", importance: 10, frequency: 9 },
      { title: "Bacterial Growth Curve (Lag, Log, Stationary, Death)", importance: 9, frequency: 9 },
      { title: "Autoclave Sterilization & Antibiotic Mechanisms", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Biotechnology",
    semester: 4,
    cadence: "monthly",
    summary: "Recombinant DNA technology, restriction enzymes, PCR, CRISPR-Cas9 basics, monoclonal antibodies, and bioprocess bioreactors.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "PCR Steps (Denaturation, Annealing, Extension)", importance: 10, frequency: 10 },
      { title: "Restriction Endonucleases & Plasmid Vectors", importance: 9, frequency: 9 },
      { title: "ELISA & CRISPR Gene Editing Principles", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Genetics",
    semester: 3,
    cadence: "monthly",
    summary: "Mendelian & non-Mendelian inheritance, linkage & crossing over, chromosomal aberrations, lac operon, and population genetics.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Lac Operon Regulation & Gene Expression", importance: 10, frequency: 9 },
      { title: "Linkage, Recombination Frequency & Chromosome Mapping", importance: 9, frequency: 8 },
      { title: "Hardy-Weinberg Equilibrium Numericals", importance: 9, frequency: 9 },
    ],
  },
  {
    name: "Environmental Science",
    semester: 2,
    cadence: "monthly",
    summary: "Ecosystem energy flow, biodiversity hotspots in India, air/water pollution indices, climate treaties, and Environmental Impact Assessment.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "10% Energy Law, Ecological Pyramids & Biogeochemical Cycles", importance: 9, frequency: 9 },
      { title: "Biodiversity Hotspots & IUCN Red List Categories", importance: 9, frequency: 8 },
      { title: "BOD, COD & India's National Ambient Air Quality Standards", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Nursing",
    semester: 3,
    cadence: "monthly",
    summary: "Anatomy & physiology basics, vital signs assessment, aseptic infection control, pharmacology dosage calculation, and community health.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Drug Dosage & IV Drip Rate Calculations", importance: 10, frequency: 9 },
      { title: "Hand Hygiene, Biomedical Waste Colour Coding", importance: 10, frequency: 10 },
      { title: "Normal Vital Signs & Glasgow Coma Scale", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Nutrition",
    semester: 3,
    cadence: "monthly",
    summary: "Macronutrients & BMR, water- & fat-soluble vitamins, ICMR-NIN dietary guidelines, deficiency disorders, and food preservation.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Vitamins, Minerals & Deficiency Diseases", importance: 10, frequency: 9 },
      { title: "Basal Metabolic Rate (BMR) & Energy Balance", importance: 9, frequency: 8 },
      { title: "ICMR-NIN Balanced Diet & Glycaemic Index", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Computer Science",
    semester: 1,
    cadence: "monthly",
    summary: "Data structures & algorithms (trees, graphs, sorting), OS scheduling, DBMS normalization & SQL, computer networks, and OOP.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Time Complexity, Sorting & Binary Search Trees", importance: 10, frequency: 10 },
      { title: "DBMS Normalization (1NF–BCNF) & SQL Joins", importance: 10, frequency: 9 },
      { title: "OS Deadlocks, CPU Scheduling & OSI/TCP-IP Layers", importance: 9, frequency: 9 },
    ],
  },
  {
    name: "Information Technology",
    semester: 2,
    cadence: "monthly",
    summary: "Web architecture (HTTP/REST), cloud computing models, cybersecurity fundamentals, Linux administration, and enterprise networks.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "HTTP Methods, REST APIs & Client-Server Security", importance: 9, frequency: 8 },
      { title: "Symmetric vs Asymmetric Encryption & TLS", importance: 9, frequency: 9 },
      { title: "IaaS, PaaS, SaaS & Virtualization Basics", importance: 8, frequency: 8 },
    ],
  },
  {
    name: "Data Science",
    semester: 4,
    cadence: "weekly",
    summary: "Python Pandas/NumPy wrangling, exploratory data analysis, feature engineering, linear/logistic regression, and bias-variance tradeoff.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Pandas Data Cleaning, Joins & Exploratory Analysis", importance: 9, frequency: 9 },
      { title: "Bias-Variance Tradeoff, Overfitting & Cross-Validation", importance: 10, frequency: 9 },
      { title: "Confusion Matrix, Precision, Recall & ROC-AUC", importance: 10, frequency: 9 },
    ],
  },
  {
    name: "Artificial Intelligence",
    semester: 5,
    cadence: "weekly",
    summary: "Search algorithms (A*, minimax), knowledge representation, supervised/unsupervised ML, neural networks, transformers, and responsible AI.",
    sourceUrl: "https://www.ugc.gov.in/",
    topics: [
      { title: "Informed Search (A* Heuristic) & Adversarial Games", importance: 9, frequency: 8 },
      { title: "Backpropagation, Activation Functions & CNN/Transformers", importance: 10, frequency: 9 },
      { title: "LLM Grounding, Hallucination Mitigation & AI Ethics", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Agriculture",
    semester: 4,
    cadence: "monthly",
    summary: "Agronomy & Kharif/Rabi cropping systems, soil NPK fertility, integrated pest management, drip irrigation, and agricultural economics.",
    sourceUrl: "https://www.education.gov.in/",
    topics: [
      { title: "Soil pH, NPK Nutrients & Organic Manures", importance: 9, frequency: 9 },
      { title: "Kharif, Rabi & Zaid Cropping Seasons in India", importance: 10, frequency: 9 },
      { title: "Integrated Pest Management & Drip Water Efficiency", importance: 9, frequency: 8 },
    ],
  },
];

export const CMA_FULL_SUBJECTS: SubjectSeedSpec[] = [
  {
    name: "Fundamentals of Business Laws and Business Communication",
    semester: 1,
    cadence: "monthly",
    summary: "ICMAI Foundation Paper 1: Indian Contract Act, Sale of Goods, Negotiable Instruments, and professional business communication.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Essential Elements of a Valid Contract (Sec 10)", importance: 10, frequency: 9 },
      { title: "Conditions, Warranties & Transfer of Ownership", importance: 9, frequency: 8 },
      { title: "7 Cs of Effective Business Communication", importance: 8, frequency: 8 },
    ],
  },
  {
    name: "Fundamentals of Financial and Cost Accounting",
    semester: 1,
    cadence: "monthly",
    summary: "ICMAI Foundation Paper 2: Accounting principles, BRS, bills of exchange, depreciation, final accounts, and basic cost sheets.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Bank Reconciliation Statement & Rectification of Errors", importance: 10, frequency: 9 },
      { title: "Bills of Exchange & Consignment Accounting", importance: 9, frequency: 8 },
      { title: "Basic Cost Sheet & Prime vs Works Cost", importance: 9, frequency: 9 },
    ],
  },
  {
    name: "Fundamentals of Business Mathematics and Statistics",
    semester: 1,
    cadence: "monthly",
    summary: "ICMAI Foundation Paper 3: Ratios, AP/GP, compound interest & annuities, quadratic equations, central tendency, dispersion, and correlation.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Time Value of Money, Compound Interest & Annuities", importance: 10, frequency: 9 },
      { title: "Standard Deviation & Coefficient of Variation", importance: 9, frequency: 9 },
      { title: "Correlation, Regression & Basic Probability", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Fundamentals of Business Economics and Management",
    semester: 1,
    cadence: "monthly",
    summary: "ICMAI Foundation Paper 4: Demand & supply, market forms, Indian banking/money market, and management functions.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Elasticity of Demand & Market Equilibrium", importance: 9, frequency: 9 },
      { title: "Money Market, Capital Market & RBI Functions", importance: 9, frequency: 8 },
      { title: "Planning, Organising, Staffing & Motivation Theories", importance: 8, frequency: 8 },
    ],
  },
  {
    name: "Business Laws and Ethics",
    semester: 2,
    cadence: "monthly",
    summary: "ICMAI Inter Paper 5: Commercial & industrial laws (Factories, Gratuity, EPF, Bonus), Companies Act essentials, and business ethics.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Payment of Gratuity, Bonus & EPF Applicability", importance: 9, frequency: 9 },
      { title: "Company Share Capital, Meetings & Directors", importance: 10, frequency: 9 },
      { title: "Seven Principles of Public Life & Business Ethics", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Financial Accounting",
    semester: 2,
    cadence: "monthly",
    summary: "ICMAI Inter Paper 6: Partnership dissolution/piecemeal distribution, branch & departmental accounts, insurance claims, and AS applications.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Partnership Dissolution & Garner vs Murray Rule", importance: 9, frequency: 9 },
      { title: "Branch Accounting & Departmental Transfers", importance: 9, frequency: 8 },
      { title: "Insurance Claims (Loss of Stock & Loss of Profit)", importance: 10, frequency: 9 },
    ],
  },
  {
    name: "Direct and Indirect Taxation",
    semester: 2,
    cadence: "weekly",
    summary: "ICMAI Inter Paper 7: Income Tax heads, TDS/Advance Tax, GST levy, time/value of supply, ITC, registration, and Customs basics.",
    sourceUrl: "https://cbic-gst.gov.in/",
    topics: [
      { title: "PGBP Deductions, Depreciation u/s 32 & TDS Rates", importance: 10, frequency: 10 },
      { title: "GST Time, Place & Value of Supply (Sec 12–15)", importance: 10, frequency: 9 },
      { title: "ITC Eligibility (GSTR-2B) & Customs Duty Valuation", importance: 9, frequency: 9 },
    ],
  },
  {
    name: "Cost Accounting",
    semester: 2,
    cadence: "monthly",
    summary: "ICMAI Inter Paper 8: Cost Accounting Standards (CAS 1–24), material/labour/overhead variances, job/batch/contract/operating costing.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Contract Costing & Notional Profit Recognition", importance: 10, frequency: 9 },
      { title: "Process Costing, Joint & By-Products", importance: 9, frequency: 9 },
      { title: "Cost Accounting Standards (CAS-4, CAS-6, CAS-10)", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Operations Management and Strategic Management",
    semester: 3,
    cadence: "monthly",
    summary: "ICMAI Inter Paper 9: Capacity planning, linear programming, PERT/CPM, Lean/Six Sigma, Porter's Five Forces, and SWOT/BCG strategy.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "PERT/CPM Critical Path & Float Calculations", importance: 10, frequency: 9 },
      { title: "Transportation, Assignment & Queuing Models", importance: 9, frequency: 8 },
      { title: "Porter's Five Forces, BCG Matrix & Value Chain", importance: 9, frequency: 9 },
    ],
  },
  {
    name: "Corporate Accounting and Auditing",
    semester: 3,
    cadence: "monthly",
    summary: "ICMAI Inter Paper 10: Buyback, redemption of preference shares/debentures, banking/insurance company accounts, and statutory/internal audit.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Redemption of Debentures (DRR/DRI) & Buyback u/s 68", importance: 10, frequency: 9 },
      { title: "Banking Company NPA Provisioning & Rebate on Bills", importance: 9, frequency: 8 },
      { title: "Audit Risk, CARO 2020 & Company Audit Standards", importance: 9, frequency: 9 },
    ],
  },
  {
    name: "Financial Management and Business Data Analytics",
    semester: 3,
    cadence: "monthly",
    summary: "ICMAI Inter Paper 11: Cost of capital, capital structure (MM/NI/NOI), working capital cycle, receivables management, and data visualization.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Working Capital Operating Cycle Estimation", importance: 10, frequency: 9 },
      { title: "Capital Structure Theories & Walter/Gordon Dividend Models", importance: 9, frequency: 9 },
      { title: "Data Mining, Descriptive Analytics & FinTech Dashboards", importance: 8, frequency: 7 },
    ],
  },
  {
    name: "Management Accounting",
    semester: 3,
    cadence: "monthly",
    summary: "ICMAI Inter Paper 12: Activity-Based Costing, Marginal Costing decision-making, Transfer Pricing, Standard Costing, and Learning Curve.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Standard Costing: Material, Labour & Overhead Variances", importance: 10, frequency: 10 },
      { title: "Divisional Transfer Pricing & Goal Congruence", importance: 9, frequency: 8 },
      { title: "Learning Curve (80% Rule) & Responsibility Accounting", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Corporate and Economic Laws",
    semester: 4,
    cadence: "weekly",
    summary: "ICMAI Final Paper 13: Board powers, oppression & mismanagement, Insolvency & Bankruptcy Code (IBC), SEBI ICDR/LODR, FEMA, and PMLA.",
    sourceUrl: "https://www.mca.gov.in/",
    topics: [
      { title: "Insolvency & Bankruptcy Code (CIRP Timelines & CoC)", importance: 10, frequency: 10 },
      { title: "SEBI Takeover Code & Insider Trading Regulations", importance: 9, frequency: 9 },
      { title: "FEMA Current vs Capital Account & PMLA Compliance", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Strategic Financial Management",
    semester: 4,
    cadence: "monthly",
    summary: "ICMAI Final Paper 14: Risk-adjusted capital budgeting, portfolio theory (CAPM), futures/options hedging, forex swaps, and M&A valuation.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "CAPM, Sharpe Ratio & Portfolio Beta", importance: 10, frequency: 9 },
      { title: "Options (Black-Scholes/Binomial) & Interest Rate Swaps", importance: 9, frequency: 9 },
      { title: "Forex Forward Cover & Money Market Hedge", importance: 10, frequency: 9 },
    ],
  },
  {
    name: "Direct Tax Laws and International Taxation",
    semester: 4,
    cadence: "weekly",
    summary: "ICMAI Final Paper 15: Corporate MAT/AMT, capital gains exemptions, assessments/appeals, Transfer Pricing (ALP), and DTAA relief u/s 90/91.",
    sourceUrl: "https://www.incometax.gov.in/iec/foportal/",
    topics: [
      { title: "MAT (Sec 115JB) & Corporate Tax Regimes (115BAA/BAB)", importance: 10, frequency: 9 },
      { title: "Transfer Pricing Arm's Length Price Methods (Sec 92C)", importance: 10, frequency: 10 },
      { title: "Double Taxation Relief (DTAA Sec 90 & 91)", importance: 9, frequency: 9 },
    ],
  },
  {
    name: "Strategic Cost Management",
    semester: 4,
    cadence: "monthly",
    summary: "ICMAI Final Paper 16: Value chain analysis, Target/Kaizen/Life-Cycle costing, Theory of Constraints (Throughput), and Linear Programming.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Theory of Constraints & Throughput Accounting Ratio", importance: 10, frequency: 9 },
      { title: "Target Costing, Value Engineering & Life-Cycle Costing", importance: 9, frequency: 9 },
      { title: "Simplex Linear Programming & Simulation in Costing", importance: 8, frequency: 8 },
    ],
  },
  {
    name: "Cost and Management Audit",
    semester: 5,
    cadence: "monthly",
    summary: "ICMAI Final Paper 17: Section 148 Companies Act, Cost Records & Audit Rules (CRA-1 to CRA-4), Cost Auditing Standards, and Energy/ESG Audit.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Table A & Table B Thresholds and CRA-1 to CRA-4", importance: 10, frequency: 10 },
      { title: "Cost Auditing Standards (101–104) & Forensic Audit", importance: 9, frequency: 8 },
      { title: "Management Audit, Capacity Utilisation & Inventory Ratios", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Corporate Financial Reporting",
    semester: 5,
    cadence: "monthly",
    summary: "ICMAI Final Paper 18: Ind AS 115 (Revenue), Ind AS 116 (Leases), Ind AS 109 (Financial Instruments), Ind AS 103/110 Consolidation, and XBRL.",
    sourceUrl: "https://www.mca.gov.in/",
    topics: [
      { title: "Ind AS 115 5-Step Revenue & Ind AS 116 Lease Liability", importance: 10, frequency: 9 },
      { title: "Ind AS 103 Business Combinations & Goodwill/NCI", importance: 10, frequency: 10 },
      { title: "Ind AS 109 Financial Instruments & ECL Impairment", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Indirect Tax Laws and Practice",
    semester: 5,
    cadence: "weekly",
    summary: "ICMAI Final Paper 19: Advanced GST Place of Supply, Export Refunds (Rule 89), Advance Ruling, Appeals, Customs Valuation, and FTP.",
    sourceUrl: "https://cbic-gst.gov.in/",
    topics: [
      { title: "Export Zero-Rated Refunds (LUT vs IGST Paid u/r 89)", importance: 10, frequency: 9 },
      { title: "Customs Valuation Rules, Baggage & Duty Drawback", importance: 10, frequency: 10 },
      { title: "GST Demand, Adjudication, Penalties & Appeals", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Strategic Performance Management and Business Valuation",
    semester: 5,
    cadence: "monthly",
    summary: "ICMAI Final Paper 20: Balanced Scorecard, EVA/MVA, Altman Z-Score distress prediction, DCF/Comparable/Intangible valuation.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Balanced Scorecard, Economic Value Added (EVA) & MVA", importance: 10, frequency: 9 },
      { title: "DCF Free Cash Flow to Firm (FCFF) & Terminal Value", importance: 10, frequency: 10 },
      { title: "Altman Z-Score & Brand/Goodwill Valuation", importance: 9, frequency: 8 },
    ],
  },
  {
    name: "Risk Management in Banking and Insurance",
    semester: 5,
    cadence: "monthly",
    summary: "ICMAI Final Elective 20B: Basel III capital adequacy (CRAR), Value at Risk (VaR), credit/operational risk, ALM, and IRDAI solvency norms.",
    sourceUrl: "https://www.rbi.org.in/",
    topics: [
      { title: "Basel III Tier-1/Tier-2 Capital & CRAR Computation", importance: 10, frequency: 9 },
      { title: "Value at Risk (VaR) & Asset-Liability Management (ALM)", importance: 9, frequency: 8 },
      { title: "Insurance Underwriting, Reinsurance & Solvency Margin", importance: 8, frequency: 8 },
    ],
  },
  {
    name: "Entrepreneurship and Startup",
    semester: 5,
    cadence: "monthly",
    summary: "ICMAI Final Elective 20C: Startup India registration, unit economics (CAC, LTV), cap tables, angel/VC term sheets, and IP protection.",
    sourceUrl: "https://icmai.in/students/Syllabus.php",
    topics: [
      { title: "Unit Economics (CAC, LTV, Burn Rate & Runway)", importance: 9, frequency: 9 },
      { title: "Startup India Tax Benefits (Sec 80-IAC) & DPIIT Norms", importance: 9, frequency: 8 },
      { title: "Cap Tables, Pre-Money vs Post-Money Valuation & Term Sheets", importance: 10, frequency: 9 },
    ],
  },
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function makeStarterQuestion(
  trackLabel: string,
  subjectName: string,
  topicTitle: string,
  sourceUrl: string,
  idx: number
) {
  const today = new Date().toISOString().slice(0, 10);
  const qType = idx % 3 === 1 ? "numerical" : idx % 3 === 2 ? "short" : "mcq";

  if (qType === "short") {
    return {
      text: `[${subjectName}] Briefly explain the core exam rule and practical significance of "${topicTitle}".`,
      questionType: "short" as const,
      options: [
        `Core statutory/conceptual rule governing ${topicTitle} with an illustrative application`,
        "Only an optional appendix footnote with no exam weightage",
        "Applies strictly to non-Indian jurisdictions only",
        "Deprecated rule with zero practical relevance",
      ],
      correctIndex: 0,
      modelAnswer: `Define ${topicTitle} clearly, state the governing formula/section, and show a 2-line practical illustration.`,
      explanation: `In ${trackLabel} exams, short-answer questions on ${topicTitle} award full marks when you state the exact principle, relevant standard/section, and one crisp example.`,
      difficulty: "medium" as const,
    };
  }

  return {
    text: `In ${subjectName} (${trackLabel}), which principle is central when solving exam problems on ${topicTitle}?`,
    questionType: qType as "mcq" | "numerical",
    options: [
      `Applying the standard rules, units/formats, and checks prescribed under ${topicTitle}`,
      "Ignoring statutory adjustments and recording rough estimates",
      "Treating capital and revenue items identically across statements",
      "Skipping verification against current official guidelines",
    ],
    correctIndex: 0,
    modelAnswer: null,
    explanation: `Questions on ${topicTitle} test accurate application of the prescribed ${subjectName} framework and avoidance of common sign/classification traps. Source reference: ${sourceUrl} (as of ${today}).`,
    difficulty: idx === 0 ? ("easy" as const) : ("medium" as const),
  };
}

async function seedSubjectsForTrack(
  trackSlug: "bcom" | "bsc" | "cma",
  trackName: string,
  accentColor: string,
  description: string,
  specs: SubjectSeedSpec[]
) {
  let [track] = await db.select().from(tracks).where(eq(tracks.slug, trackSlug)).limit(1);
  if (!track) {
    [track] = await db
      .insert(tracks)
      .values({ slug: trackSlug, name: trackName, accentColor, description })
      .returning();
  }

  const existingSubjects = await db
    .select()
    .from(subjects)
    .where(eq(subjects.trackId, track.id));

  const byName = new Map(existingSubjects.map((s) => [s.name.trim().toLowerCase(), s]));
  const bySlug = new Map(existingSubjects.map((s) => [s.slug, s]));
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  let subjectsAdded = 0;
  let topicsAdded = 0;
  let questionsAdded = 0;

  for (let sIdx = 0; sIdx < specs.length; sIdx++) {
    const spec = specs[sIdx];
    const slug = `${trackSlug}-${slugify(spec.name)}`;
    let subRow = byName.get(spec.name.trim().toLowerCase()) ?? bySlug.get(slug);

    if (!subRow) {
      const [inserted] = await db
        .insert(subjects)
        .values({
          trackId: track.id,
          semester: spec.semester,
          name: spec.name,
          slug,
          description: spec.summary,
          syllabusSummary: spec.summary,
          refreshCadence: spec.cadence,
          lastResearchedAt: now,
          orderIndex: sIdx,
        })
        .onConflictDoNothing()
        .returning();

      if (!inserted) {
        const [fallback] = await db
          .select()
          .from(subjects)
          .where(and(eq(subjects.trackId, track.id), eq(subjects.slug, slug)))
          .limit(1);
        subRow = fallback;
      } else {
        subRow = inserted;
        subjectsAdded += 1;
      }
    } else if (!subRow.syllabusSummary || !subRow.lastResearchedAt) {
      await db
        .update(subjects)
        .set({
          syllabusSummary: subRow.syllabusSummary || spec.summary,
          refreshCadence: spec.cadence,
          lastResearchedAt: subRow.lastResearchedAt || now,
        })
        .where(eq(subjects.id, subRow.id));
    }

    if (!subRow) continue;

    // CMA Syllabus 2022 topics and questions (50+ per chapter) are managed by seedCma2022Papers().
    // Avoid creating redundant 1-question legacy placeholder topics for CMA papers.
    if (trackSlug === "cma") {
      continue;
    }

    // Seed topics idempotently for this subject
    const existingTopics = await db
      .select()
      .from(topics)
      .where(eq(topics.subjectId, subRow.id));
    const existingTopicNames = new Set(existingTopics.map((t) => t.name.trim().toLowerCase()));
    const topicIdsForSubject: Array<{ id: number; title: string }> = existingTopics.map((t) => ({
      id: t.id,
      title: t.name,
    }));

    for (let tIdx = 0; tIdx < spec.topics.length; tIdx++) {
      const tSpec = spec.topics[tIdx];
      if (existingTopicNames.has(tSpec.title.trim().toLowerCase())) continue;
      const tSlug = `${slug}-${slugify(tSpec.title)}`.slice(0, 80);

      const [insertedTop] = await db
        .insert(topics)
        .values({
          subjectId: subRow.id,
          name: tSpec.title,
          slug: tSlug,
          isImportant: tSpec.importance >= 9,
          importanceScore: tSpec.importance,
          frequencyScore: tSpec.frequency,
          sourceUrlsJson: [spec.sourceUrl],
          lastUpdatedAt: now,
          orderIndex: tIdx,
        })
        .onConflictDoNothing()
        .returning();

      if (insertedTop) {
        topicsAdded += 1;
        topicIdsForSubject.push({ id: insertedTop.id, title: insertedTop.name });
      }
    }

    // Seed starter verified questions if this subject currently has 0 questions
    const existingSubQs = await db
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.subjectId, subRow.id))
      .limit(1);

    if (existingSubQs.length === 0 && topicIdsForSubject.length > 0) {
      for (let qIdx = 0; qIdx < Math.min(3, topicIdsForSubject.length); qIdx++) {
        const targetTopic = topicIdsForSubject[qIdx];
        const q = makeStarterQuestion(trackName, spec.name, targetTopic.title, spec.sourceUrl, qIdx);
        await db.insert(questions).values({
          trackId: track.id,
          subjectId: subRow.id,
          topicId: targetTopic.id,
          text: q.text,
          questionType: q.questionType,
          optionsJson: q.options,
          correctIndex: q.correctIndex,
          modelAnswer: q.modelAnswer,
          explanation: q.explanation,
          difficulty: q.difficulty,
          yearTag: "2025",
          frequencyCount: 5 - qIdx,
          sourceType: "original",
          isAiGenerated: false,
          verified: true,
          topperTip: `Focus on ${targetTopic.title} definitions and numericals—high exam frequency.`,
          sourceUrl: spec.sourceUrl,
          sourceName: `${trackName} Official Curriculum`,
          asOfDate: today,
          syllabusVersion: "2025-26",
        });
        questionsAdded += 1;
      }
    }

    // Seed 1 subject-level latest update if none exists for this subject
    const existingAlert = await db
      .select({ id: changeAlerts.id })
      .from(changeAlerts)
      .where(eq(changeAlerts.subjectId, subRow.id))
      .limit(1);

    if (existingAlert.length === 0) {
      await db.insert(changeAlerts).values({
        subjectId: subRow.id,
        trackSlug,
        alertType: spec.cadence === "weekly" ? "rule_change" : "daily_concept",
        title: `${spec.name}: Latest Syllabus & Exam Focus (${today})`,
        summary: spec.summary,
        sourceUrl: spec.sourceUrl,
        sourceName: `${trackName} Official Syllabus`,
        asOfDate: today,
        effectiveDate: spec.cadence === "weekly" ? today : null,
        status: "published",
      });
    }
  }

  return { trackSlug, subjectsAdded, topicsAdded, questionsAdded };
}

export async function seedAllCourseSubjects() {
  const bcomRes = await seedSubjectsForTrack(
    "bcom",
    "BCom",
    "#2563eb",
    "Commerce, Accounting, Taxation, Law, Economics & Analytics",
    BCOM_FULL_SUBJECTS
  );
  const bscRes = await seedSubjectsForTrack(
    "bsc",
    "BSc",
    "#16a34a",
    "Sciences, Mathematics, Life Sciences, Computer Science, AI & Agriculture",
    BSC_FULL_SUBJECTS
  );
  const cmaRes = await seedSubjectsForTrack(
    "cma",
    "CMA (ICMAI)",
    "#7c3aed",
    "ICMAI Foundation, Intermediate & Final — Full 22-Paper Curriculum",
    CMA_FULL_SUBJECTS
  );

  return { bcomRes, bscRes, cmaRes };
}

if (process.argv[1]?.endsWith("seed-all-subjects.ts")) {
  seedAllCourseSubjects()
    .then((res) => {
      console.log("Idempotent full subject seed completed:", JSON.stringify(res));
      process.exit(0);
    })
    .catch((err) => {
      console.error("Full subject seed failed:", err);
      process.exit(1);
    });
}
