import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, certificates, tracks, users } from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { generateCertificatePdfBuffer } from "@/lib/pdf-certificate";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const certId = Number(id);
    if (!Number.isFinite(certId)) {
      return NextResponse.json({ error: "Invalid certificate ID" }, { status: 400 });
    }

    const [row] = await db
      .select({
        cert: certificates,
        trackName: tracks.name,
        nickname: users.nickname,
      })
      .from(certificates)
      .innerJoin(tracks, eq(certificates.trackId, tracks.id))
      .innerJoin(users, eq(certificates.userId, users.id))
      .where(and(eq(certificates.id, certId), eq(certificates.userId, user.id)))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: "Certificate not found" }, { status: 404 });
    }

    const pdf = generateCertificatePdfBuffer({
      recipientNickname: row.nickname || "Student",
      courseTitle: row.cert.title,
      trackName: row.trackName,
      issuedDate: row.cert.issuedAt.toISOString().slice(0, 10),
      verifyCode: row.cert.verifyCode,
    });

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="skillprep-certificate-${row.cert.verifyCode}.pdf"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to generate PDF" }, { status: 500 });
  }
}
