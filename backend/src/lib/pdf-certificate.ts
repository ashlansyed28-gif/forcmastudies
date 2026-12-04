function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/**
 * Generates a valid single-page PDF 1.4 completion certificate with zero native dependencies.
 */
export function generateCertificatePdfBuffer({
  recipientNickname,
  courseTitle,
  trackName,
  issuedDate,
  verifyCode,
}: {
  recipientNickname: string;
  courseTitle: string;
  trackName: string;
  issuedDate: string;
  verifyCode: string;
}): Buffer {
  const safeName = escapePdfText(recipientNickname);
  const safeTitle = escapePdfText(courseTitle);
  const safeTrack = escapePdfText(trackName);
  const safeDate = escapePdfText(issuedDate);
  const safeCode = escapePdfText(verifyCode);

  const accentRgb = trackName.toLowerCase().includes("bsc")
    ? "0.086 0.639 0.290"
    : "0.145 0.388 0.922";

  // Landscape A4-ish certificate: 792 x 612 pt
  const streamLines = [
    // Border frame
    `${accentRgb} RG 4 w 28 28 736 556 re S`,
    `0.85 0.87 0.90 RG 1 w 40 40 712 532 re S`,
    // Header brand
    `BT /F2 22 Tf ${accentRgb} rg 72 520 Td (SkillPrep) Tj ET`,
    `BT /F1 11 Tf 0.40 0.45 0.52 rg 72 498 Td (Focused Learning & Career Skills for BCom & BSc) Tj ET`,
    // Certificate heading
    `BT /F2 30 Tf 0.08 0.12 0.20 rg 72 430 Td (CERTIFICATE OF COMPLETION) Tj ET`,
    `BT /F1 14 Tf 0.35 0.40 0.48 rg 72 390 Td (This certifies that) Tj ET`,
    // Recipient
    `BT /F2 26 Tf ${accentRgb} rg 72 345 Td (@${safeName}) Tj ET`,
    // Body
    `BT /F1 14 Tf 0.20 0.24 0.32 rg 72 302 Td (has successfully completed the SkillPrep mini-course:) Tj ET`,
    `BT /F2 19 Tf 0.08 0.12 0.20 rg 72 268 Td (${safeTitle}) Tj ET`,
    `BT /F1 13 Tf 0.35 0.40 0.48 rg 72 238 Td (Degree Track: ${safeTrack}  |  Issued on: ${safeDate}) Tj ET`,
    // Divider
    `0.82 0.85 0.89 RG 1 w 72 150 m 720 150 l S`,
    // Footer verification
    `BT /F1 11 Tf 0.40 0.45 0.52 rg 72 118 Td (Verification Code: ${safeCode}) Tj ET`,
    `BT /F1 11 Tf 0.40 0.45 0.52 rg 72 98 Td (Verify at skillprep.in/certificates  |  Shareable to LinkedIn & Resumes) Tj ET`,
  ].join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamLines, "utf8")} >>\nstream\n${streamLines}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
