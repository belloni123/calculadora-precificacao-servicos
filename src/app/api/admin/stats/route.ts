import { NextResponse } from "next/server";
import { requireAdminApiUser } from "@/lib/api";
import { db } from "@/lib/db";

export async function GET() {
  const { response } = await requireAdminApiUser();
  if (response) return response;

  const [users, activeTenants, blockedTenants, events] = await Promise.all([
    db.user.count({ where: { role: "USER" } }),
    db.tenant.count({ where: { status: "ACTIVE" } }),
    db.tenant.count({ where: { status: { in: ["BLOCKED", "EXPIRED"] } } }),
    db.webhookEvent.count()
  ]);

  return NextResponse.json({
    stats: {
      users,
      activeTenants,
      blockedTenants,
      events
    }
  });
}
