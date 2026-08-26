import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { LogoutButton } from "@/components/LogoutButton";
import { MarketplaceCalculator } from "@/components/MarketplaceCalculator";
import { MarketplaceLink } from "@/components/MarketplaceLink";
import { ThemeToggle } from "@/components/ThemeToggle";
import { hasActiveAccess, requireUser } from "@/lib/auth";
import { marketplaceSlugs, type MarketplaceSlug } from "@/lib/marketplace/types";

type MarketplacePageProps = {
  searchParams: Promise<{ canal?: string }>;
};

export default async function MarketplacePage({ searchParams }: MarketplacePageProps) {
  const user = await requireUser();
  if (!hasActiveAccess(user)) redirect("/dashboard");
  const params = await searchParams;
  const requested = params.canal as MarketplaceSlug | undefined;
  const initialMarketplace = requested && marketplaceSlugs.includes(requested) ? requested : "shopee";

  return (
    <main className="app-shell marketplace-shell">
      <header className="app-header">
        <div className="header-brand">
          <div className="header-brand-row">
            <BrandLogo />
            <MarketplaceLink />
          </div>
          <span className="subtle-text">{user.tenant?.name || "Modo administrador"} · simulação sem alterar seus dados</span>
        </div>
        <div className="header-actions">
          <a className="btn ghost" href="/dashboard">Voltar ao painel</a>
          <ThemeToggle />
          <LogoutButton className="btn ghost" />
        </div>
      </header>
      <MarketplaceCalculator initialMarketplace={initialMarketplace} />
    </main>
  );
}
