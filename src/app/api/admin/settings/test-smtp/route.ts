import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiUser } from "@/lib/api";
import { sendSmtpTestEmail } from "@/lib/mailer";

const schema = z.object({
  to: z.string().email().optional()
});

export async function POST(request: Request) {
  const { user, response } = await requireAdminApiUser();
  if (response) return response;

  const payload = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(payload);
  const result = await sendSmtpTestEmail(parsed.success ? parsed.data.to || user?.email : user?.email);

  if (!result.sent) {
    return NextResponse.json({ error: result.reason || "Falha no envio do teste SMTP." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
