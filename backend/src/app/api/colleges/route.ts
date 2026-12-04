import { NextResponse } from "next/server";
import { z } from "zod";

const enquirySchema = z.object({
  collegeName: z.string().trim().min(3).max(160),
  contactName: z.string().trim().min(2).max(100),
  email: z.string().email(),
  phone: z.string().trim().min(8).max(20),
  trackFocus: z.enum(["BCom", "BSc", "Both"]),
  message: z.string().trim().min(10).max(1500),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please fill all enquiry fields" },
      { status: 400 }
    );
  }

  console.info("[SkillPrep College Workshop Enquiry]", {
    college: parsed.data.collegeName,
    contact: parsed.data.contactName,
    trackFocus: parsed.data.trackFocus,
    submittedAt: new Date().toISOString(),
  });

  return NextResponse.json({
    ok: true,
    message: "Thank you! Our campus partnerships team will reach out within 2 business days.",
  });
}
