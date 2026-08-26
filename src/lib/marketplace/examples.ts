import { defaultMarketplaceState } from "./defaults";
import type { MarketplaceFormState, MarketplaceSlug } from "./types";

export function marketplaceExample(marketplace: MarketplaceSlug): MarketplaceFormState {
  const base = {
    ...defaultMarketplaceState(marketplace),
    priceCents: 12_990,
    unitCostCents: 4_200,
    packagingCents: 350,
    logisticsCents: 1_250,
    taxesBps: 600,
    adsBps: 250,
    refundReserveBps: 100,
    notes: "Exemplo didático — substitua pelos valores reais da sua operação."
  };
  if (marketplace === "shopee") return { ...base, campaignBps: 200 };
  if (marketplace === "tiktok-shop") return { ...base, affiliateBps: 300, tiktokShippingProgram: true };
  if (marketplace === "mercado-livre") return { ...base, commissionBps: 1_200, fixedFeeCents: 675, manualShippingCents: 1_100 };
  if (marketplace === "amazon") return { ...base, amazonCategory: "home", amazonPlan: "professional", amazonMonthlyVolume: 45 };
  if (marketplace === "magalu") return { ...base, magaluNewSeller: true, magaluNewSellerEligible: true, magaluPromotionStart: "2026-08-01" };
  return { ...base, customName: "Canal de exemplo", commissionBps: 1_250, fixedFeeCents: 450, fixedOrderFeeCents: 200 };
}
