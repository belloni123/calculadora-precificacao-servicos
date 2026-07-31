import { AdminClient } from "@/components/AdminClient";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getAdminStats } from "@/lib/admin-stats";
import { getSettings } from "@/lib/settings";

const USERS_PAGE_SIZE = 100;

export default async function AdminPage() {
  const currentUser = await requireAdmin();

  const [users, settings, stats, apiKeys] = await Promise.all([
    db.user.findMany({
      include: { tenant: true },
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
      take: USERS_PAGE_SIZE
    }),
    getSettings(),
    getAdminStats(),
    db.integrationApiKey.findMany({ orderBy: { createdAt: "desc" } })
  ]);

  return (
    <AdminClient
      initialSettings={{ ...settings, "smtp.pass": "" }}
      currentUserId={currentUser.id}
      initialStats={stats}
      initialUsersTotal={stats.totalUsers}
      initialUsers={users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        cpf: user.cpf,
        phone: user.phone,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
        lastLoginAt: user.lastLoginAt?.toISOString() || null,
        tenant: user.tenant
          ? {
              id: user.tenant.id,
              name: user.tenant.name,
              email: user.tenant.email,
              document: user.tenant.document,
              phone: user.tenant.phone,
              status: user.tenant.status,
              accessEndsAt: user.tenant.accessEndsAt?.toISOString() || null,
              kiwifySubscriptionId: user.tenant.kiwifySubscriptionId
            }
          : null
      }))}
      initialApiKeys={apiKeys.map((key) => ({
        id: key.id,
        name: key.name,
        prefix: key.prefix,
        scopes: key.scopes.split(","),
        active: key.active,
        lastUsedAt: key.lastUsedAt?.toISOString() || null,
        createdAt: key.createdAt.toISOString()
      }))}
    />
  );
}
