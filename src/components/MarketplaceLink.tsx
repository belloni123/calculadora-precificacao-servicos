import Link from "next/link";
import { Store } from "lucide-react";
import { featureFlags } from "@/lib/feature-flags";

export function MarketplaceLink() {
  if (!featureFlags.showMarketplaceCalculator) return null;
  return (
    <Link aria-label="Calculadora Marketplace" className="marketplace-header-link" href="/marketplaces?canal=shopee">
      <Store size={17} aria-hidden="true" />
      <span className="marketplace-link-desktop">Calculadora Marketplace</span>
      <span className="marketplace-link-mobile">Marketplace</span>
      <span className="marketplace-new-badge">Novo</span>
    </Link>
  );
}
