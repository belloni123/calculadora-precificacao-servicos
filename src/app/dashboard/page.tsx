import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { DashboardClient } from "@/components/DashboardClient";
import { LogoutButton } from "@/components/LogoutButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { db } from "@/lib/db";
import { hasActiveAccess, requireUser } from "@/lib/auth";
import { getSettings, publicSettings } from "@/lib/settings";

export default async function DashboardPage() {
  const user = await requireUser();
  if (user.role === "ADMIN") redirect("/admin");

  const settings = publicSettings(await getSettings());

  if (!hasActiveAccess(user)) {
    return (
      <main className="app-shell">
        <header className="app-header">
          <div className="header-brand">
            <BrandLogo />
            <span className="subtle-text">{user.email}</span>
          </div>
          <div className="header-actions">
            <ThemeToggle />
            <LogoutButton className="btn ghost" />
          </div>
        </header>
        <section className="panel blocked-panel animate-in">
          <h2>Acesso bloqueado</h2>
          <p>
            O acesso desta conta esta bloqueado ou vencido. Quando a assinatura for renovada na Kiwify, o webhook reativa a conta automaticamente.
          </p>
        </section>
      </main>
    );
  }

  if (!user.tenantId || !user.tenant) redirect("/login");

  const stockItems = await db.stockItem.findMany({
    where: { tenantId: user.tenantId },
    orderBy: [{ name: "asc" }]
  });

  return (
    <DashboardClient
      user={{
        name: user.name,
        email: user.email,
        tenantName: user.tenant.name,
        accessEndsAt: user.tenant.accessEndsAt?.toISOString() || null
      }}
      initialStock={stockItems.map((item) => ({
        id: item.id,
        sku: item.sku,
        name: item.name,
        purchaseUnit: item.purchaseUnit as "L" | "ml" | "kg" | "g" | "m" | "cm" | "un",
        packageQuantity: item.packageQuantity,
        packagePrice: item.packagePrice
      }))}
      supportWhatsapp={settings.supportWhatsapp}
    />
  );
}
