interface MailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

async function sendEmail(payload: MailPayload): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "SkillPrep <no-reply@skillprep.in>";

  if (!apiKey) {
    console.info(
      `[SkillPrep Mail Dev Fallback]\nTo: ${payload.to}\nSubject: ${payload.subject}\n${payload.text}`
    );
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown error");
    console.error("Failed to send email via Resend:", response.status, errText);
  }
}

export async function sendVerificationEmail(to: string, verifyUrl: string): Promise<void> {
  await sendEmail({
    to,
    subject: "Verify your SkillPrep email",
    text: `Welcome to SkillPrep! Verify your email by opening this link (valid for 24 hours): ${verifyUrl}`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <h2>Verify your SkillPrep account</h2>
      <p>Click the button below to confirm your email address. This link expires in 24 hours.</p>
      <p style="margin:24px 0;">
        <a href="${verifyUrl}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Verify Email</a>
      </p>
      <p style="color:#64748b;font-size:13px;">Or copy this link: ${verifyUrl}</p>
    </div>`,
  });
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  await sendEmail({
    to,
    subject: "Reset your SkillPrep password",
    text: `Reset your SkillPrep password using this link (valid for 1 hour): ${resetUrl}`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <h2>Reset your SkillPrep password</h2>
      <p>Use this link within 1 hour to choose a new password.</p>
      <p style="margin:24px 0;">
        <a href="${resetUrl}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Reset Password</a>
      </p>
      <p style="color:#64748b;font-size:13px;">Or copy this link: ${resetUrl}</p>
    </div>`,
  });
}

export async function sendStudyNotificationEmail(
  to: string,
  subject: string,
  message: string,
  ctaUrl?: string
): Promise<void> {
  await sendEmail({
    to,
    subject,
    text: ctaUrl ? `${message}\n\nOpen SkillPrep: ${ctaUrl}` : message,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <h2>${subject}</h2>
      <p style="line-height:1.6;">${message}</p>
      ${
        ctaUrl
          ? `<p style="margin:20px 0;"><a href="${ctaUrl}" style="background:#7C6CF6;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Open SkillPrep</a></p>`
          : ""
      }
    </div>`,
  });
}
