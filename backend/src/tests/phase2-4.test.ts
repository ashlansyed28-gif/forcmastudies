import { describe, expect, it } from "vitest";
import { detectCrisisDistress, getCrisisSupportMessage, TELE_MANAS_HELPLINE } from "../lib/wellbeing-safety";
import { generateCertificatePdfBuffer } from "../lib/pdf-certificate";
import { checkAiRateLimit } from "../lib/ai/claude";

describe("Wellbeing crisis detection safety", () => {
  it("flags self-harm or suicide distress phrases and includes Tele-MANAS 14416", () => {
    expect(detectCrisisDistress("I feel like I want to die because of exams")).toBe(true);
    expect(detectCrisisDistress("thoughts of self-harm tonight")).toBe(true);
    expect(detectCrisisDistress("Just stressed about GST revision tomorrow")).toBe(false);

    const msg = getCrisisSupportMessage();
    expect(msg).toContain(TELE_MANAS_HELPLINE);
  });
});

describe("Certificate PDF generation", () => {
  it("generates a valid PDF 1.4 buffer containing recipient and verification code", () => {
    const buf = generateCertificatePdfBuffer({
      recipientNickname: "kavya_bcom",
      courseTitle: "Excel Basics to Advanced",
      trackName: "BCom",
      issuedDate: "2026-11-28",
      verifyCode: "SP-TEST1234",
    });

    const text = buf.toString("utf8");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("@kavya_bcom");
    expect(text).toContain("SP-TEST1234");
    expect(text.trim().endsWith("%%EOF")).toBe(true);
  });
});

describe("AI rate limiter", () => {
  it("allows up to 30 requests per hour per user and blocks the 31st", () => {
    const testUserId = 999_991;
    for (let i = 0; i < 30; i++) {
      expect(checkAiRateLimit(testUserId).allowed).toBe(true);
    }
    const blocked = checkAiRateLimit(testUserId);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});
