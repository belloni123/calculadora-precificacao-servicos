import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiUser } from "@/lib/api";
import { getSettings, updateSettings } from "@/lib/settings";
import { isValidYoutubeUrl } from "@/lib/youtube";

const schema = z.object({
  "app.domain": z.string().min(1).optional(),
  "support.whatsapp": z.string().optional(),
  "tutorial.youtubeUrl": z
    .string()
    .refine(isValidYoutubeUrl, "Informe um link válido do YouTube.")
    .optional(),
  "kiwify.webhookToken": z.string().optional(),
  "smtp.host": z.string().optional(),
  "smtp.port": z.coerce.number().int().positive().optional(),
  "smtp.secure": z.boolean().optional(),
  "smtp.security": z.enum(["ssl", "tls", "none"]).optional(),
  "smtp.user": z.string().optional(),
  "smtp.pass": z.string().optional(),
  "smtp.fromName": z.string().optional(),
  "smtp.fromEmail": z.string().optional()
});

export async function GET() {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const settings = await getSettings();
  return NextResponse.json({ settings: { ...settings, "smtp.pass": "" } });
}

export async function PUT(request: Request) {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const payload = await request.json().catch(() => null);
  const parsed = schema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Configurações inválidas." },
      { status: 400 }
    );
  }

  const nextSettings = { ...parsed.data };
  if (nextSettings["smtp.pass"] === "") delete nextSettings["smtp.pass"];

  await updateSettings(nextSettings);
  const settings = await getSettings();

  return NextResponse.json({ settings: { ...settings, "smtp.pass": "" } });
}
