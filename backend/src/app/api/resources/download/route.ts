import { NextResponse } from "next/server";

const RESOURCES: Record<
  string,
  { filename: string; mime: string; content: string }
> = {
  "bcom-excel-practice": {
    filename: "skillprep-bcom-excel-gst-practice.csv",
    mime: "text/csv; charset=utf-8",
    content: [
      "InvoiceNo,CustomerState,SupplierState,TaxableValue,GSTRate,Hint_Formula",
      "INV-101,Maharashtra,Maharashtra,12000,18%,=IF(B2=C2,\"CGST+SGST\",\"IGST\")",
      "INV-102,Telangana,Andhra Pradesh,25000,18%,=D3*0.18",
      "INV-103,Karnataka,Karnataka,8500,12%,=SUMIFS(D2:D6,B2:B6,\"Karnataka\")",
      "INV-104,Delhi,Maharashtra,15000,5%,=VLOOKUP(A5,A2:D6,4,FALSE)",
      "INV-105,Gujarat,Gujarat,30000,18%,=D6*0.09",
    ].join("\n"),
  },
  "bcom-resume-checklist": {
    filename: "skillprep-bcom-accounting-resume-guide.md",
    mime: "text/markdown; charset=utf-8",
    content: [
      "# BCom Accounting & Banking Resume + Interview Guide",
      "",
      "## Top Resume Bullet Formula (Action + Tool + Result)",
      "- Prepared Bank Reconciliation Statements (BRS) and reconciled 200+ monthly vouchers in TallyPrime & Excel.",
      "- Automated GST GSTR-2B vs Purchase Register matching using Excel VLOOKUP and SUMIFS.",
      "",
      "## Must-Know Interview Questions",
      "1. Explain the 3 Golden Rules of Accounting with examples.",
      "2. Difference between Provision and Reserve.",
      "3. When do you charge CGST + SGST vs IGST?",
      "4. How does Input Tax Credit (ITC) set-off order work under Rule 88A?",
    ].join("\n"),
  },
  "bsc-python-lab-data": {
    filename: "skillprep-bsc-pendulum-lab-dataset.csv",
    mime: "text/csv; charset=utf-8",
    content: [
      "Trial,Length_m,Time_20_Osc_s,Period_T_s,Calculated_g_ms2",
      "1,0.40,25.4,1.27,9.79",
      "2,0.60,31.0,1.55,9.86",
      "3,0.80,35.8,1.79,9.85",
      "4,1.00,40.1,2.01,9.77",
      "5,1.20,44.0,2.20,9.79",
    ].join("\n"),
  },
  "bsc-lab-report-template": {
    filename: "skillprep-bsc-practical-lab-template.md",
    mime: "text/markdown; charset=utf-8",
    content: [
      "# BSc University Practical / Lab Report Template",
      "",
      "## 1. Aim",
      "State the physical/chemical quantity being measured and the method used.",
      "",
      "## 2. Apparatus & Reagents (with Least Count)",
      "- Instrument 1 (Least Count: ...)",
      "",
      "## 3. Principle & Working Formula",
      "Write formula with clear SI units for every variable.",
      "",
      "## 4. Observation Table",
      "| S.No | Reading 1 | Reading 2 | Mean |",
      "|------|-----------|-----------|------|",
      "",
      "## 5. Calculation & Percentage Error",
      "`% Error = |Observed - Standard| / Standard * 100`",
      "",
      "## 6. Result & Precautions",
      "- State final result with units and +/- error.",
    ].join("\n"),
  },
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get("slug") || "";
  const resource = RESOURCES[slug];

  if (!resource) {
    return NextResponse.json({ error: "Resource not found" }, { status: 404 });
  }

  return new NextResponse(resource.content, {
    headers: {
      "Content-Type": resource.mime,
      "Content-Disposition": `attachment; filename="${resource.filename}"`,
    },
  });
}
