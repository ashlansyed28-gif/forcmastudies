export interface StarterFlashcardSeed {
  front: string;
  back: string;
  hint: string;
  sourceKind: string;
}

export const STARTER_FLASHCARDS_BY_TRACK: Record<
  "bcom" | "bsc" | "cma",
  StarterFlashcardSeed[]
> = {
  bcom: [
    {
      front: "DEALER Mnemonic: Which accounts increase with Debit vs Credit?",
      back: "Debit increases D-E-A (Drawings, Expenses, Assets).\nCredit increases L-E-R (Liabilities, Equity/Capital, Revenue).",
      hint: "D-E-A = Debit | L-E-R = Credit",
      sourceKind: "starter_trick",
    },
    {
      front: "Bank Reconciliation Statement (BRS) Trick: Starting from Cash Book (+ve)",
      back: "• Cheques issued but NOT presented -> ADD (+)\n• Cheques deposited but NOT cleared -> LESS (−)\n• Direct deposit by customer / Bank interest -> ADD (+)\n• Bank charges / Dishonoured cheque -> LESS (−)",
      hint: "Goal: Make Cash Book match Pass Book!",
      sourceKind: "starter_trick",
    },
    {
      front: "SLM vs WDV Depreciation: Which makes Book Value hit ZERO?",
      back: "• SLM (Straight Line Method) can reduce Book Value to 0 (if scrap = 0).\n• WDV (Written Down Value / Reducing Balance) NEVER reaches zero mathematically because a % is applied on the remaining balance.",
      hint: "SLM = Constant amount | WDV = Constant % on reducing BV",
      sourceKind: "starter_formula",
    },
    {
      front: "GST Intra-State vs Inter-State Supply Rule (IGST vs CGST+SGST)",
      back: "• Location of Supplier == Place of Supply (same State/UT) -> CGST + SGST (50:50 split).\n• Different States / Import / Export / SEZ -> IGST (100%).",
      hint: "I in IGST = Inter-state",
      sourceKind: "starter_law",
    },
    {
      front: "GST ITC Utilization Order Trick (Sec 49)",
      back: "1. Use IGST credit FIRST to set off IGST, then CGST/SGST in any order.\n2. CGST credit CANNOT pay SGST.\n3. SGST credit CANNOT pay CGST.",
      hint: "IGST is universal; CGST & SGST never cross-pay!",
      sourceKind: "starter_trick",
    },
    {
      front: "Current Ratio vs Quick (Acid-Test) Ratio Formula",
      back: "• Current Ratio = Current Assets / Current Liabilities (Ideal = 2:1)\n• Quick Ratio = (Current Assets − Inventory − Prepaid Expenses) / Current Liabilities (Ideal = 1:1)",
      hint: "Subtract Stock & Prepaid to get Liquid Assets",
      sourceKind: "starter_formula",
    },
    {
      front: "Sec 80C vs Sec 80D Income Tax Deduction Limits",
      back: "• Sec 80C (PPF, ELSS, LIC, EPF, Tuition): Max Rs. 1,50,000 (Old Regime).\n• Sec 80D (Health Insurance): Rs. 25,000 self/family + Rs. 25,000 parents (Rs. 50,000 if senior citizen 60+).",
      hint: "80C = Capital/Savings | 80D = Doctor/Medical",
      sourceKind: "starter_law",
    },
    {
      front: "Income Tax TDS Mnemonic: 194C vs 194J vs 194I",
      back: "• 194C: Contractors (1% Ind/HUF, 2% Others)\n• 194I: Rent (I = Immovable property/Plant)\n• 194J: Professional / Technical Fees (10% / 2%)",
      hint: "C = Contractor | I = Immovable Rent | J = Job/Professional",
      sourceKind: "starter_trick",
    },
    {
      front: "Indian Contract Act 1872: Void Agreement vs Voidable Contract",
      back: "• Void ab initio (e.g., Minor's agreement, Mohiri Bibee case): Enforceable by NEITHER party.\n• Voidable (Coercion, Undue Influence, Fraud, Misrepresentation): Valid until the aggrieved party cancels it.",
      hint: "Voidable = One party holds the cancel switch",
      sourceKind: "starter_law",
    },
    {
      front: "Company Law: Ordinary Resolution vs Special Resolution Voting Threshold",
      back: "• Ordinary Resolution (OR): Simple majority (> 50% votes in favour).\n• Special Resolution (SR, Sec 114): Votes cast in favour >= 3 times votes against (75% majority).",
      hint: "3:1 (75%) rule for Special Resolution",
      sourceKind: "starter_law",
    },
    {
      front: "Economic Order Quantity (EOQ) Formula",
      back: "EOQ = √(2 × A × O / C)\nWhere A = Annual demand, O = Ordering cost per order, C = Carrying cost per unit p.a.",
      hint: "At EOQ: Ordering Cost == Carrying Cost!",
      sourceKind: "starter_formula",
    },
    {
      front: "Price Elasticity of Demand (Ed): Midpoint & Revenue Test",
      back: "• |Ed| > 1 (Elastic): Price fall ↑ Total Revenue.\n• |Ed| < 1 (Inelastic): Price rise ↑ Total Revenue.\n• |Ed| = 1 (Unitary): Total Revenue stays constant.",
      hint: "Necessities have |Ed| < 1; luxuries have |Ed| > 1",
      sourceKind: "starter_concept",
    },
    {
      front: "TallyPrime Function Key Shortcuts (F4 to F9)",
      back: "F4: Contra | F5: Payment | F6: Receipt | F7: Journal | F8: Sales | F9: Purchase",
      hint: "Order: Contra -> Pay -> Receive -> Journal -> Sell -> Buy",
      sourceKind: "starter_trick",
    },
    {
      front: "Excel Lookup Power Pair for B.Com Audits",
      back: "=VLOOKUP(lookup_val, table_array, col_index, FALSE)\nWrap with =IFERROR(..., 0) so #N/A disappears when matching GSTR-2B invoices.",
      hint: "Always pass FALSE (or 0) for exact invoice match",
      sourceKind: "starter_trick",
    },
    {
      front: "Suspense Account Rule in Rectification of Errors",
      back: "Only ONE-SIDED errors affecting Trial Balance agreement use Suspense A/c.\nErrors of Omission, Principle, or Commission affecting BOTH Dr & Cr equally do NOT use Suspense A/c.",
      hint: "Two-sided error -> Direct rectifying entry (no Suspense)",
      sourceKind: "starter_trick",
    },
    {
      front: "NPV vs IRR Capital Budgeting Rule",
      back: "• Accept project if NPV > 0 OR IRR > Cost of Capital (WACC).\n• When mutually exclusive projects conflict (size/timing), ALWAYS choose higher NPV (it maximizes shareholder wealth).",
      hint: "NPV wins whenever IRR & NPV disagree",
      sourceKind: "starter_concept",
    },
    {
      front: "WACC (Weighted Average Cost of Capital) Formula",
      back: "WACC = (Ke × We) + (Kd(after-tax) × Wd) + (Kp × Wp)\nNote: After-tax Kd = Pre-tax Kd × (1 − Tax Rate) because interest is tax-deductible.",
      hint: "Debt gets the (1 − t) tax shield; Equity does not",
      sourceKind: "starter_formula",
    },
    {
      front: "Sacrificing Ratio vs Gaining Ratio in Partnership",
      back: "• Admission of Partner -> Sacrificing Ratio = Old Share − New Share (used to distribute incoming Goodwill).\n• Retirement/Death -> Gaining Ratio = New Share − Old Share.",
      hint: "Admission = O − N (Old minus New) | Retirement = N − O",
      sourceKind: "starter_trick",
    },
  ],
  bsc: [
    {
      front: "Dimensional Analysis Catch-All Exam Trick",
      back: "Every valid physical equation has identical dimensions [M^a L^b T^c] on both LHS & RHS.\nIn MCQs, check units first—usually 2 to 3 wrong options fail dimensional balance immediately!",
      hint: "Check [M], [L], [T] before computing numbers",
      sourceKind: "starter_trick",
    },
    {
      front: "Escape Velocity vs Orbital Velocity Relation",
      back: "v_orbital = √(gR) ≈ 7.9 km/s near Earth.\nv_escape = √(2gR) = √2 × v_orbital ≈ 11.2 km/s.\nShortcut: Escape velocity is independent of the projectile's mass!",
      hint: "v_e = √2 × v_o (~41.4% higher)",
      sourceKind: "starter_formula",
    },
    {
      front: "First & Second Laws of Thermodynamics Signs (IUPAC)",
      back: "• ΔU = q + w (Physics convention: ΔU = Q − W where W = PΔV done BY gas).\n• Adiabatic (q = 0) | Isothermal (ΔT = 0 -> ΔU = 0 for ideal gas) | Isochoric (ΔV = 0 -> W = 0).",
      hint: "Always check whether +W means work ON or BY the system",
      sourceKind: "starter_concept",
    },
    {
      front: "Sign Convention Trick for Mirrors & Lenses (New Cartesian)",
      back: "• Object distance u is ALWAYS negative (−).\n• Convex lens / Concave mirror: focal length f rule -> Converging = +f (lens), −f (concave mirror).\n• Power P(D) = 1 / f(in meters).",
      hint: "Converging Lens = +f | Diverging Lens = −f",
      sourceKind: "starter_trick",
    },
    {
      front: "Henderson-Hasselbalch Buffer pH Formula",
      back: "• Acidic Buffer: pH = pKa + log10([Salt] / [Acid])\n• Maximum buffer capacity occurs when [Salt] = [Acid], i.e., pH = pKa!",
      hint: "log(1) = 0 -> Equal concentrations mean pH == pKa",
      sourceKind: "starter_formula",
    },
    {
      front: "SN1 vs SN2 Reaction Mechanism Quick Table",
      back: "• SN1: 2 steps, Carbocation intermediate, Racemization, Rate = k[R-X], Favoured by 3° > 2° > 1° & polar protic solvent.\n• SN2: 1 step, Inversion (Walden), Rate = k[R-X][Nu], Favoured by 1° > 2° > 3° & polar aprotic solvent.",
      hint: "SN1 = 1st order kinetics, 2 steps | SN2 = 2nd order, 1 step inversion",
      sourceKind: "starter_trick",
    },
    {
      front: "Le Chatelier's Principle Temperature & Pressure Shortcut",
      back: "• Increasing Pressure shifts equilibrium toward FEWER gas moles (Δn_g < 0).\n• Increasing Temperature shifts equilibrium toward the ENDOTHERMIC direction (ΔH > 0).",
      hint: "High P -> less crowd (fewer gas moles)",
      sourceKind: "starter_trick",
    },
    {
      front: "Eigenvalues MCQ 5-Second Shortcut (Trace & Determinant)",
      back: "For any square matrix A:\n1. Sum of Eigenvalues = Trace(A) (sum of main diagonal)\n2. Product of Eigenvalues = det(A)\nTest MCQ option pairs against Trace & Det in 5 seconds!",
      hint: "Sum = Trace | Product = Determinant",
      sourceKind: "starter_trick",
    },
    {
      front: "Bayes' Theorem Structure",
      back: "P(A|B) = [ P(B|A) × P(A) ] / P(B)\nUsed to reverse conditional probabilities (e.g., medical false-positive vs true disease probability).",
      hint: "Posterior = (Likelihood × Prior) / Evidence",
      sourceKind: "starter_formula",
    },
    {
      front: "Variance Shortcut Formula (Statistics)",
      back: "Var(X) = E(X²) − [E(X)]²\nAlways verify: Variance >= 0, so E(X²) is ALWAYS >= [E(X)]²!",
      hint: "Mean of Squares minus Square of Mean",
      sourceKind: "starter_formula",
    },
    {
      front: "Cell Cycle Stages Mnemonic (PMAT)",
      back: "Prophase -> Metaphase (chromosomes align at Middle plate) -> Anaphase (Move Apart to poles) -> Telophase (Two nuclei reform).",
      hint: "M = Middle | A = Apart | T = Two nuclei",
      sourceKind: "starter_trick",
    },
    {
      front: "Mitosis vs Meiosis Key Difference",
      back: "• Mitosis: 1 division -> 2 identical diploid (2n) daughter cells (growth/repair).\n• Meiosis: 2 divisions -> 4 genetically varied haploid (n) gametes (crossing over in Pachytene).",
      hint: "Meiosis halves chromosome number & adds genetic variation",
      sourceKind: "starter_concept",
    },
    {
      front: "Enzyme Kinetics: Michaelis-Menten Constant (Km)",
      back: "v = (Vmax [S]) / (Km + [S])\nKm equals the substrate concentration [S] at which reaction velocity reaches Vmax / 2. Lower Km = HIGHER affinity for substrate!",
      hint: "Low Km -> Strong binding affinity",
      sourceKind: "starter_concept",
    },
    {
      front: "p-Value & Hypothesis Testing Decision Rule",
      back: "'If p is low, the Null (H0) must go!'\nIf p-value < α (e.g. 0.05), reject Null Hypothesis H0 as statistically significant.",
      hint: "Low p -> Reject H0",
      sourceKind: "starter_trick",
    },
    {
      front: "Big-O Time Complexity Ranking (Fastest to Slowest)",
      back: "O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2^n)\nBinary Search = O(log n); Merge/QuickSort avg = O(n log n); Hash Table lookup avg = O(1).",
      hint: "Divide in half each step -> O(log n)",
      sourceKind: "starter_concept",
    },
    {
      front: "SQL Query Execution Order vs Writing Order",
      back: "Written: SELECT -> FROM -> WHERE -> GROUP BY -> HAVING -> ORDER BY\nExecuted: FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY.\n(Why aliases in SELECT cannot be used inside WHERE!)",
      hint: "WHERE filters rows before GROUP BY; HAVING filters groups after",
      sourceKind: "starter_trick",
    },
    {
      front: "AI / Machine Learning: Bias vs Variance Tradeoff",
      back: "• High Bias = Underfitting (model too simple; high train AND test error).\n• High Variance = Overfitting (memorizes noise; low train error, high test error). Regularization (L1/L2) reduces variance.",
      hint: "Underfit = High Bias | Overfit = High Variance",
      sourceKind: "starter_concept",
    },
    {
      front: "Lab Error Propagation Rule (Quick Check)",
      back: "If Z = A^a × B^b / C^c, then maximum fractional error:\nΔZ/Z = a(ΔA/A) + b(ΔB/B) + c(ΔC/C).\nNotice errors ALWAYS ADD even when dividing!",
      hint: "Maximum % error adds all power-weighted % errors",
      sourceKind: "starter_formula",
    },
  ],
  cma: [
    {
      front: "CMA Cost Sheet 4-Stage Ladder & Adjustment Placement",
      back: "1. Prime Cost = Direct Material + Direct Labour + Direct Expenses\n2. Works Cost = Prime Cost + Factory OH + Op WIP − Cl WIP\n3. Cost of Production = Works Cost + Quality/Admin(Prod) OH − Scrap\n4. COGS = COP + Op FG − Cl FG -> + Selling OH = Cost of Sales.",
      hint: "WIP adjusts Works Cost | Finished Goods adjusts COGS",
      sourceKind: "starter_trick",
    },
    {
      front: "Marginal Costing 4-in-1 CVP Triangle",
      back: "• Contribution (C) = Sales − VC = Fixed Cost + Profit\n• P/V Ratio = (C / Sales) × 100 = (ΔProfit / ΔSales) × 100\n• BEP (Rs.) = Fixed Cost / P/V Ratio\n• Profit = Margin of Safety (MOS) × P/V Ratio.",
      hint: "If given 2 periods' Sales & Profit, P/V = ΔProfit / ΔSales!",
      sourceKind: "starter_formula",
    },
    {
      front: "Standard Costing Material Variance 3-Column Trick (No Formula Cramming!)",
      back: "Write 3 terms left-to-right: (1) SQ×SP | (2) AQ×SP | (3) AQ×AP.\n• Material Cost Variance = (1) − (3)\n• Material Usage Variance = (1) − (2)\n• Material Price Variance = (2) − (3).\n(+ve = Favourable F, −ve = Adverse A)",
      hint: "SQ×SP | AQ×SP | AQ×AP solves all 3 variances cleanly!",
      sourceKind: "starter_trick",
    },
    {
      front: "Limiting Factor (Key Factor) Decision Rule in CMA Inter",
      back: "Rank products by **Contribution per unit of Key Factor** (e.g., Contribution / Machine Hour or kg of raw material), NOT Contribution per unit or P/V Ratio alone!",
      hint: "Highest Contribution per Scarce Resource unit wins!",
      sourceKind: "starter_trick",
    },
    {
      front: "Cost Audit Forms CRA-1 to CRA-4 & Sec 148 Ladder",
      back: "• CRA-1: Maintenance of Cost Records\n• CRA-2: Company notifies Central Gov of Cost Auditor appointment (within 30 days of Board meeting / 180 days of FY)\n• CRA-3: Cost Auditor submits Report to Board (180 days from FY close)\n• CRA-4: Company files CRA-3 with Central Gov in XBRL (30 days).",
      hint: "1 Records -> 2 Appointment -> 3 Audit Report -> 4 MCA XBRL Filing",
      sourceKind: "starter_trick",
    },
    {
      front: "Cost Accounting Standards (CAS) High-Yield Standards",
      back: "• CAS-3: Production & Operation Overheads\n• CAS-4: Cost of Production for Captive Consumption (Crucial for GST valuation!)\n• CAS-6: Material Cost\n• CAS-7: Employee Cost | CAS-10: Direct Expenses | CAS-22: Manufacturing Cost.",
      hint: "CAS-4 = Captive Consumption | CAS-6 = Material | CAS-7 = Employee",
      sourceKind: "starter_law",
    },
    {
      front: "Transfer Pricing Rule (General Opportunity Cost Formula)",
      back: "Minimum Transfer Price = Variable Cost per unit + Lost Contribution per unit from external market.\nIf idle capacity exists -> Lost Contribution = 0 -> Min TP = Variable Cost only!",
      hint: "Idle capacity makes Minimum TP equal to Marginal Cost",
      sourceKind: "starter_formula",
    },
    {
      front: "Relevant vs Irrelevant Costs for Decision Making",
      back: "• Relevant: Differential / Future Cash Flows & Opportunity Costs.\n• Irrelevant: Sunk Costs (past historical cost), Committed Fixed Costs, and Book Value of existing machinery.",
      hint: "Ignore Sunk Costs & apportioned existing Fixed Overheads!",
      sourceKind: "starter_concept",
    },
    {
      front: "Direct Tax New Regime u/s 115BAC(1A) Rebate u/s 87A",
      back: "Default tax regime for Individuals/HUF. Sec 87A rebate covers taxable income up to threshold limit under 115BAC (check current Finance Act slab + Marginal Relief when slightly above threshold; standard deduction applies for salaried taxpayers).",
      hint: "Sec 115BAC is default; always check standard deduction + 87A",
      sourceKind: "starter_law",
    },
    {
      front: "GST Reverse Charge Mechanism (RCM) Sec 9(3) Key Trigger",
      back: "Under RCM, the **Recipient** (not the supplier) must pay GST in CASH (cannot use ITC balance to pay RCM output tax liability!), and may claim ITC after payment if eligible.",
      hint: "RCM tax liability must be discharged via Electronic Cash Ledger!",
      sourceKind: "starter_law",
    },
    {
      front: "EOQ & Reorder Inventory Levels Formula Pack",
      back: "• Reorder Level (ROL) = Max Consumption × Max Lead Time\n• Min Level = ROL − (Normal Consumption × Normal Lead Time)\n• Max Level = ROL + ROQ − (Min Consumption × Min Lead Time)",
      hint: "ROL uses Max×Max; Max Level uses Min×Min!",
      sourceKind: "starter_formula",
    },
    {
      front: "Gantt Task & Bonus vs Halsey & Rowan Wage Plans",
      back: "• Halsey Bonus = 50% × (Time Saved × Hourly Rate)\n• Rowan Bonus = (Time Saved / Time Allowed) × Time Taken × Hourly Rate.\nTrap: At 50% time saved, Halsey == Rowan; below 50% time saved, Rowan pays MORE!",
      hint: "Rowan prevents worker rush because bonus is capped proportionally",
      sourceKind: "starter_formula",
    },
    {
      front: "Economic Value Added (EVA) Formula (CMA Final SPMBV)",
      back: "EVA = NOPAT − (Invested Capital × WACC)\nWhere NOPAT = EBIT × (1 − Tax Rate). Positive EVA means true economic profit above cost of all debt & equity capital.",
      hint: "EVA deducts BOTH debt interest & equity cost via WACC",
      sourceKind: "starter_formula",
    },
    {
      front: "Process Costing: Equivalent Production & Abnormal Loss",
      back: "• Normal Loss units are valued at Scrap Value ONLY (reduces good unit cost).\n• Abnormal Loss / Abnormal Gain units are valued at FULL Cost per Equivalent Unit (same as Completed Output).",
      hint: "Normal loss = scrap value | Abnormal loss/gain = full cost/unit",
      sourceKind: "starter_trick",
    },
    {
      front: "FIFO vs Weighted Average in Process Costing with Opening WIP",
      back: "• FIFO: Separates Opening WIP work done last period vs current period (adds only remaining %).\n• Weighted Average: Blends Opening WIP cost + Current Cost and divides by Total Equivalent Units (100% Opening+Started).",
      hint: "Check if problem specifies FIFO or Average before making Equivalent Statement",
      sourceKind: "starter_concept",
    },
    {
      front: "Target Costing Formula (Strategic Cost Management)",
      back: "Target Cost = Competitive Market Selling Price − Desired Target Profit.\nUnlike traditional Cost-Plus pricing, the market sets the price first!",
      hint: "Value Engineering closes the Cost Gap (Drifting Cost − Target Cost)",
      sourceKind: "starter_concept",
    },
    {
      front: "Throughput Accounting (Theory of Constraints) Ratio",
      back: "Throughput Return / Factory Hour = (Sales − Direct Material Cost) / Bottleneck Time.\nTA Accounting Ratio = Return per Bottleneck Hour / Total Factory Cost per Hour (> 1 is profitable).",
      hint: "Only Direct Material is treated as truly variable in Throughput Accounting!",
      sourceKind: "starter_trick",
    },
    {
      front: "Contract Costing: Profit Recognized on Incomplete Contracts",
      back: "When Contract Value is <25% complete -> Nil notional profit transferred to P&L.\n25% to <50% -> 1/3 × Notional Profit × (Cash Received / Work Certified).\n>=50% -> 2/3 × Notional Profit × (Cash Received / Work Certified).",
      hint: "<25%: Nil | 25–49%: 1/3 | >=50%: 2/3 (adjusted by Cash/Certified)",
      sourceKind: "starter_formula",
    },
  ],
};
