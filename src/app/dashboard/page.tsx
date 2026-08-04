import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { DashboardClient } from "@/components/DashboardClient";
import { LogoutButton } from "@/components/LogoutButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { db } from "@/lib/db";
import { hasActiveAccess, requireUser } from "@/lib/auth";
import { quoteSummary } from "@/lib/quote-data";
import { getSettings, publicSettings } from "@/lib/settings";

export default async function DashboardPage() {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";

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
            O acesso desta conta está bloqueado ou vencido. Quando a assinatura for renovada na Kiwify, o webhook reativará a conta automaticamente.
          </p>
        </section>
      </main>
    );
  }

  if (!isAdmin && (!user.tenantId || !user.tenant)) redirect("/login");

  const stockItems = user.tenantId
    ? await db.stockItem.findMany({
        where: { tenantId: user.tenantId },
        orderBy: [{ name: "asc" }]
      })
    : [];
  const quotes = await db.serviceQuote.findMany({
    where: { userId: user.id },
    orderBy: [{ quoteDate: "desc" }, { updatedAt: "desc" }],
    take: 100
  });

  return (
    <DashboardClient
      user={{
        name: user.name,
        email: user.email,
        tenantName: user.tenant?.name || "Modo administrador",
        accessEndsAt: user.tenant?.accessEndsAt?.toISOString() || null,
        isAdmin
      }}
      initialStock={stockItems.map((item) => ({
        id: item.id,
        sku: item.sku,
        name: item.name,
        purchaseUnit: item.purchaseUnit as "L" | "ml" | "kg" | "g" | "m" | "cm" | "un",
        packageQuantity: item.packageQuantity,
        packagePrice: item.packagePrice
      }))}
      initialQuotes={quotes.map(quoteSummary)}
      supportWhatsapp={settings.supportWhatsapp}
      tutorialUrl={settings.tutorialUrl}
      tutorialPromptSeenAt={user.tutorialPromptSeenAt?.toISOString() || null}
      canManageStock={Boolean(user.tenantId)}
    />
  );
}
