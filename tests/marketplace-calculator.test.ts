import assert from "node:assert/strict";
import test from "node:test";
import { featureFlags, resolveFeatureFlags } from "../src/lib/feature-flags";
import { calculateMarketplace, solveIdealPrice } from "../src/lib/marketplace/calculator";
import { defaultMarketplaceState } from "../src/lib/marketplace/defaults";
import { divideHalfUp, percentOf } from "../src/lib/marketplace/money";

function cleanState(marketplace: ReturnType<typeof defaultMarketplaceState>["marketplace"]) {
  return {
    ...defaultMarketplaceState(marketplace),
    unitCostCents: 0,
    taxesBps: 0,
    tiktokShippingProgram: false
  };
}

test("dinheiro usa centavos inteiros e arredondamento meio para cima", () => {
  assert.equal(divideHalfUp(1, 2), 1);
  assert.equal(divideHalfUp(5, 2), 3);
  assert.equal(percentOf(1, 5_000), 1);
  assert.equal(percentOf(10_000, 1_499), 1_499);
});

test("feature flags preservam Tutorial e Marketplace em estados independentes", () => {
  assert.deepEqual(featureFlags, { showTutorialButton: false, showMarketplaceCalculator: true });
  assert.deepEqual(resolveFeatureFlags({ showTutorialButton: true, showMarketplaceCalculator: false }), {
    showTutorialButton: true,
    showMarketplaceCalculator: false
  });
});

test("Shopee replica as faixas da calculadora de referência", () => {
  const scenarios = [
    [700, 540],
    [799, 560],
    [800, 560],
    [7_999, 2_000],
    [8_000, 2_720],
    [9_999, 3_000],
    [10_000, 3_400],
    [19_999, 4_800],
    [20_000, 5_400]
  ];
  for (const [priceCents, expectedFees] of scenarios) {
    const result = calculateMarketplace({ ...cleanState("shopee"), priceCents });
    assert.equal(result.totalFeesCents, expectedFees, `faixa de ${priceCents}`);
  }
  const nearBand = calculateMarketplace({ ...cleanState("shopee"), priceCents: 7_999 });
  assert.ok(nearBand.insights.some((insight) => insight.includes("um centavo abaixo")));

  const cnpj = calculateMarketplace({ ...cleanState("shopee"), priceCents: 10_000, shopeeSellerType: "cnpj", shopeeCpfSeller: true });
  const cpfWithoutAdditional = calculateMarketplace({ ...cleanState("shopee"), priceCents: 10_000, shopeeSellerType: "cpf", shopeeCpfSeller: false });
  const cpfWithAdditional = calculateMarketplace({ ...cleanState("shopee"), priceCents: 10_000, shopeeSellerType: "cpf", shopeeCpfSeller: true });
  assert.equal(cnpj.totalFeesCents, 3_400);
  assert.equal(cpfWithoutAdditional.totalFeesCents, 3_400);
  assert.equal(cpfWithAdditional.totalFeesCents, 3_700);
});

test("TikTok muda em R$ 50, limita o frete e mantém outras taxas no incentivo", () => {
  const below = calculateMarketplace({ ...cleanState("tiktok-shop"), priceCents: 4_999 });
  const at = calculateMarketplace({ ...cleanState("tiktok-shop"), priceCents: 5_000 });
  assert.equal(below.totalFeesCents, 900);
  assert.equal(at.totalFeesCents, 900);

  const capped = calculateMarketplace({ ...cleanState("tiktok-shop"), priceCents: 100_000, tiktokShippingProgram: true });
  assert.equal(capped.fees.find((line) => line.key === "tiktok-shipping")?.cents, 5_000);

  const incentive = calculateMarketplace({ ...cleanState("tiktok-shop"), priceCents: 10_000, tiktokShippingProgram: true, tiktokNewSeller: true });
  assert.equal(incentive.fees.find((line) => line.key === "tiktok-commission")?.cents, 0);
  assert.equal(incentive.totalFeesCents, 1_200);

  const sellerDiscount = calculateMarketplace({ ...cleanState("tiktok-shop"), priceCents: 5_500, sellerDiscountCents: 600 });
  const platformDiscount = calculateMarketplace({ ...cleanState("tiktok-shop"), priceCents: 5_500, platformDiscountCents: 600 });
  assert.equal(sellerDiscount.totalFeesCents, 890);
  assert.equal(platformDiscount.totalFeesCents, 930);

  const partialIncentive = calculateMarketplace({ ...cleanState("tiktok-shop"), priceCents: 10_000, tiktokNewSeller: true, tiktokRemainingWaiverCents: 100 });
  assert.equal(partialIncentive.fees.find((line) => line.key === "tiktok-commission")?.cents, 500);
});

test("Mercado Livre não presume comissão e apenas informa o peso volumétrico", () => {
  const result = calculateMarketplace({ ...cleanState("mercado-livre"), priceCents: 10_000, commissionBps: 0, lengthCm: 60, widthCm: 40, heightCm: 30 });
  assert.ok(result.warnings.some((warning) => warning.includes("comissão exata")));
  assert.ok(result.insights.some((insight) => insight.includes("12,00 kg")));
});

test("Amazon aplica comissão mínima, faixa progressiva, plano e parcelamento", () => {
  const minimum = calculateMarketplace({ ...cleanState("amazon"), priceCents: 100, amazonCategory: "food" });
  assert.equal(minimum.totalFeesCents, 300);

  const tiered = calculateMarketplace({ ...cleanState("amazon"), priceCents: 15_000, amazonCategory: "electronics-accessories" });
  assert.equal(tiered.fees.find((line) => line.key === "amazon-commission")?.cents, 2_000);
  assert.equal(tiered.totalFeesCents, 2_200);

  const professional = calculateMarketplace({ ...cleanState("amazon"), priceCents: 10_000, amazonCategory: "food", amazonPlan: "professional", amazonMonthlyVolume: 30 });
  assert.equal(professional.fees.find((line) => line.key === "amazon-plan")?.cents, 63);

  const installments = calculateMarketplace({ ...cleanState("amazon"), priceCents: 4_000, amazonCategory: "food", amazonInterestFree: true });
  assert.equal(installments.fees.find((line) => line.key === "amazon-interest")?.cents, 60);
  const beforeInstallments = calculateMarketplace({ ...cleanState("amazon"), priceCents: 3_999, amazonCategory: "food", amazonInterestFree: true });
  assert.equal(beforeInstallments.fees.find((line) => line.key === "amazon-interest")?.cents, 0);

  const furniture = calculateMarketplace({ ...cleanState("amazon"), priceCents: 25_000, amazonCategory: "furniture", amazonPlan: "professional", amazonProfessionalPromo: true });
  assert.equal(furniture.fees.find((line) => line.key === "amazon-commission")?.cents, 3_500);
});

test("Magalu mantém cenários promocionais mutuamente explícitos", () => {
  const result = calculateMarketplace({ ...cleanState("magalu"), priceCents: 10_000, magaluNewSeller: true, magaluNewSellerEligible: true, magaluPromotionStart: "2026-08-01", referenceDate: "2026-08-26", magaluPas: "anticipated" });
  assert.equal(result.fees.find((line) => line.key === "magalu-commission")?.cents, 990);
  assert.ok(result.warnings.some((warning) => warning.includes("cenários alternativos")));
});

test("Magalu encerra promoção por prazo ou faturamento e usa fallback manual", () => {
  const expired = calculateMarketplace({ ...cleanState("magalu"), priceCents: 10_000, commissionBps: 1_800, magaluNewSeller: true, magaluNewSellerEligible: true, magaluPromotionStart: "2026-01-01", referenceDate: "2026-08-26" });
  assert.equal(expired.fees.find((line) => line.key === "magalu-commission")?.cents, 1_800);
  assert.ok(expired.warnings.some((warning) => warning.includes("três meses")));

  const capped = calculateMarketplace({ ...cleanState("magalu"), priceCents: 10_000, commissionBps: 1_800, magaluNewSeller: true, magaluNewSellerEligible: true, magaluPromotionStart: "2026-08-01", referenceDate: "2026-08-26", magaluPromotionRevenueCents: 10_000_000 });
  assert.equal(capped.fees.find((line) => line.key === "magalu-commission")?.cents, 1_800);

  const anticipated = calculateMarketplace({ ...cleanState("magalu"), priceCents: 10_000, magaluPas: "anticipated", magaluPasEligible: true });
  const installments = calculateMarketplace({ ...cleanState("magalu"), priceCents: 10_000, magaluPas: "installments", magaluPasEligible: true });
  assert.equal(anticipated.fees.find((line) => line.key === "magalu-commission")?.cents, 1_300);
  assert.equal(installments.fees.find((line) => line.key === "magalu-commission")?.cents, 1_100);
});

test("motor separa desconto do seller, cupom da plataforma, quantidade e rateio", () => {
  const result = calculateMarketplace({ ...cleanState("personalizado"), priceCents: 10_000, quantity: 2, commissionBps: 0, sellerDiscountCents: 1_000, sellerDiscountBps: 1_000, platformDiscountCents: 500, monthlyPlatformCents: 1_900, monthlyVolume: 30 });
  assert.equal(result.grossRevenueCents, 20_000);
  assert.equal(result.sellerDiscountCents, 4_000);
  assert.equal(result.revenueCents, 16_000);
  assert.equal(result.fees.find((line) => line.key === "monthly-platform")?.cents, 63);
  assert.ok(result.insights.some((insight) => insight.includes("apenas como informação")));
});

test("canal personalizado aplica mínimo, teto e tarifas por item e pedido", () => {
  const minimum = calculateMarketplace({ ...cleanState("personalizado"), priceCents: 1_000, commissionBps: 100, commissionMinimumCents: 200, fixedFeeCents: 50, fixedOrderFeeCents: 75 });
  assert.equal(minimum.fees.find((line) => line.key === "custom-commission")?.cents, 200);
  assert.equal(minimum.marketplaceFeesCents, 325);

  const capped = calculateMarketplace({ ...cleanState("personalizado"), priceCents: 10_000, commissionBps: 2_000, commissionCapCents: 500 });
  assert.equal(capped.fees.find((line) => line.key === "custom-commission")?.cents, 500);

  const belowTier = calculateMarketplace({ ...cleanState("personalizado"), priceCents: 9_999, customTierEnabled: true, customTierThresholdCents: 10_000, customTierBelowBps: 2_000, customTierAboveBps: 1_000, customTierBelowFixedCents: 100, customTierAboveFixedCents: 500 });
  const atTier = calculateMarketplace({ ...cleanState("personalizado"), priceCents: 10_000, customTierEnabled: true, customTierThresholdCents: 10_000, customTierBelowBps: 2_000, customTierAboveBps: 1_000, customTierBelowFixedCents: 100, customTierAboveFixedCents: 500 });
  assert.equal(belowTier.marketplaceFeesCents, 2_100);
  assert.equal(atTier.marketplaceFeesCents, 1_500);
  assert.ok(atTier.bandLabel.includes("superior"));
});

test("solver procura o menor centavo válido em todos os segmentos de tarifa", () => {
  const state = { ...cleanState("shopee"), unitCostCents: 1_000, targetMarginBps: 2_500 };
  const result = solveIdealPrice(state);
  assert.ok(result);
  assert.ok(result.marginBps >= 2_500);
  if (result.unitPriceCents > 1) {
    const previous = calculateMarketplace({ ...state, priceCents: result.unitPriceCents - 1 });
    assert.ok(previous.marginBps < 2_500 || previous.profitCents < 0);
  }
});

test("preço ideal da Shopee usa a mesma fórmula e as mesmas viradas da referência", () => {
  const base = { ...cleanState("shopee"), unitCostCents: 3_500, packagingCents: 0, taxesBps: 600, targetMarginBps: 2_000 };
  const result = solveIdealPrice(base);
  assert.equal(result?.unitPriceCents, 7_222);
  assert.equal(result?.bandLabel, "Até R$ 79,99");

  const boundary = solveIdealPrice({ ...base, unitCostCents: 10_000 });
  assert.equal(boundary?.unitPriceCents, 21_000);
  assert.equal(boundary?.bandLabel, "R$ 200 ou mais");
});

test("solver aceita lucro por unidade e rejeita meta impossível", () => {
  const profitTarget = solveIdealPrice({ ...cleanState("tiktok-shop"), unitCostCents: 2_000, targetKind: "profit", targetProfitCents: 1_000 });
  assert.ok(profitTarget);
  assert.ok(profitTarget.profitCents >= 1_000);
  assert.equal(solveIdealPrice({ ...cleanState("shopee"), targetKind: "margin", targetMarginBps: 10_000 }), null);
});
