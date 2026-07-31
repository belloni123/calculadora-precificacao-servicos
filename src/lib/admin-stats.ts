import "server-only";

import { db } from "@/lib/db";

export async function getAdminStats() {
  const now = new Date();
  const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const next45Days = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);

  const [users, activeTenants, blockedTenants, events, logins24h, logins30d, expiring45d, totalUsers] =
    await Promise.all([
      db.user.count({ where: { role: "USER" } }),
      db.user.count({
        where: { role: "USER", status: "ACTIVE", tenant: { is: { status: "ACTIVE" } } }
      }),
      db.user.count({
        where: {
          role: "USER",
          OR: [{ status: "BLOCKED" }, { tenant: { is: { status: { in: ["BLOCKED", "EXPIRED"] } } } }]
        }
      }),
      db.webhookEvent.count(),
      db.user.count({ where: { lastLoginAt: { gte: last24Hours } } }),
      db.user.count({ where: { lastLoginAt: { gte: last30Days } } }),
      db.user.count({
        where: {
          role: "USER",
          status: "ACTIVE",
          tenant: {
            is: {
              status: "ACTIVE",
              accessEndsAt: { gte: now, lte: next45Days }
            }
          }
        }
      }),
      db.user.count()
    ]);

  return {
    users,
    activeTenants,
    blockedTenants,
    events,
    logins24h,
    logins30d,
    expiring45d,
    totalUsers
  };
}
