import { NextResponse } from "next/server";
import { requireAdminApiUser } from "@/lib/api";
import { getSettings, updateSettings } from "@/lib/settings";
import { makeToken } from "@/lib/security";

export async function POST() {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const token = `kw_${makeToken(24)}`;
  await updateSettings({ "kiwify.webhookToken": token });
  const settings = await getSettings();
  const base = String(settings["app.domain"] || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

  return NextResponse.json({
    token,
    endpoint: `${base}/api/webhooks/kiwify`,
    settings
  });
}
