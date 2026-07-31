import { NextResponse } from "next/server";
import { requireAdminApiUser } from "@/lib/api";
import { getAdminStats } from "@/lib/admin-stats";

export async function GET() {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  return NextResponse.json({ stats: await getAdminStats() });
}
