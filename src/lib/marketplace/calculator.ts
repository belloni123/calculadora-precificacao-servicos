import { clampInteger, divideHalfUp, percentOf, ratioToBasisPoints } from "./money";
import { marketplaceStrategies } from "./strategies";
import type { CalculationResult, FeeLine, MarketplaceFormState } from "./types";

function allocatedMonthlyCost(monthlyCents: number, monthlyVolume: number) {
  return divideHalfUp(clampInteger(monthlyCents), clampInteger(monthlyVolume, 1, 1_000_000));
}

function sellerDiscountPerUnit(state: MarketplaceFormState) {
  return Math.min(state.priceCents, clampInteger(state.sellerDiscountCents) + percentOf(state.priceCents, state.sellerDiscountBps));
}

function effectiveUnitPrice(state: MarketplaceFormState) {
  return Math.max(0, state.priceCents - sellerDiscountPerUnit(state));
}

function commonFees(state: MarketplaceFormState, revenueCents: number): FeeLine[] {
  return [
    { key: "product-cost", label: "CMV — custo dos produtos", cents: state.unitCostCents * state.quantity, kind: "cost" },
    { key: "taxes", label: "Impostos", cents: percentOf(revenueCents, state.taxesBps), kind: "tax" },
    { key: "ads", label: "Publicidade / Ads", cents: percentOf(revenueCents, state.adsBps), kind: "marketing" },
    { key: "affiliate", label: "Afiliados", cents: percentOf(revenueCents, state.affiliateBps), kind: "marketing" },
    { key: "financing", label: "Antecipação / custo financeiro", cents: percentOf(revenueCents, state.financingBps), kind: "marketplace" },
    { key: "logistics", label: "Frete ou logística paga pelo vendedor", cents: state.logisticsCents, kind: "logistics" },
    { key: "packaging", label: "Embalagem", cents: state.packagingCents * state.quantity, kind: "cost" },
    { key: "storage", label: "Armazenagem", cents: state.storageCents, kind: "logistics" },
    { key: "collection", label: "Coleta", cents: state.collectionCents, kind: "logistics" },
    { key: "picking", label: "Picking", cents: state.pickingCents, kind: "logistics" },
    { key: "preparation", label: "Preparação", cents: state.preparationCents, kind: "logistics" },
    { key: "monthly-platform", label: "Mensalidade rateada", cents: allocatedMonthlyCost(state.monthlyPlatformCents, state.monthlyVolume), kind: "marketplace" },
    { key: "refund-reserve", label: "Reserva para devoluções", cents: percentOf(revenueCents, state.refundReserveBps), kind: "reserve" },
    { key: "other-fixed", label: "Outros custos fixos", cents: state.otherFixedCents, kind: "cost" },
    { key: "other-percent", label: "Outras taxas percentuais", cents: percentOf(revenueCents, state.otherBps), kind: "cost" }
  ];
}

function calculateInternal(stateInput: MarketplaceFormState, includeThresholdInsights: boolean): CalculationResult {
  const state: MarketplaceFormState = {
    ...stateInput,
    priceCents: clampInteger(stateInput.priceCents),
    sellerDiscountCents: clampInteger(stateInput.sellerDiscountCents),
    sellerDiscountBps: clampInteger(stateInput.sellerDiscountBps, 0, 10_000),
    quantity: clampInteger(stateInput.quantity, 1, 10_000),
    monthlyVolume: clampInteger(stateInput.monthlyVolume, 1, 1_000_000)
  };
  const strategy = marketplaceStrategies[state.marketplace];
  const discountPerUnit = sellerDiscountPerUnit(state);
  const effectiveUnitPriceCents = effectiveUnitPrice(state);
  const grossRevenueCents = state.priceCents * state.quantity;
  const sellerDiscountCents = discountPerUnit * state.quantity;
  const revenueCents = effectiveUnitPriceCents * state.quantity;
  const strategyResult = strategy.calculate(state, effectiveUnitPriceCents);
  const strategyFees = strategyResult.fees.map((line) => ({ ...line, cents: clampInteger(line.cents) }));
  const fees = [...strategyFees, ...commonFees(state, revenueCents)].map((line) => ({ ...line, cents: clampInteger(line.cents) }));
  const totalFeesCents = fees.reduce((total, line) => total + line.cents, 0);
  const totalCostsCents = fees
    .filter((line) => line.kind === "cost" || line.kind === "logistics")
    .reduce((total, line) => total + line.cents, 0);
  const marketplaceFeesCents = strategyFees.reduce((total, line) => total + line.cents, 0) +
    fees.filter((line) => line.key === "financing" || line.key === "monthly-platform").reduce((total, line) => total + line.cents, 0);
  const sellerReceivedCents = revenueCents - marketplaceFeesCents;
  const profitCents = revenueCents - totalFeesCents;
  const marginBps = ratioToBasisPoints(profitCents, revenueCents);
  const warnings = [...strategyResult.warnings];
  if (!state.priceCents) warnings.push("Informe um preço de venda maior que zero.");
  if (discountPerUnit >= state.priceCents && discountPerUnit > 0) warnings.push("Os descontos do vendedor precisam ser menores que o preço anunciado.");
  if (state.mode === "target" && state.targetKind === "margin" && state.targetMarginBps >= 10_000) warnings.push("A margem desejada precisa ser menor que 100%.");
  if (profitCents < 0) warnings.push("A operação está em prejuízo com os valores informados.");
  else if (marginBps < 1_000) warnings.push("A margem está abaixo de 10%; avalie se há espaço para imprevistos.");

  const insights = [...strategyResult.insights];
  if (state.platformDiscountCents > 0) {
    insights.push(`Cupom ou desconto da plataforma de R$ ${(state.platformDiscountCents / 100).toFixed(2).replace(".", ",")} registrado apenas como informação; ele não reduz o resultado do seller.`);
  }
  const nextThreshold = strategy.thresholdsCents(state).find((threshold) => threshold > effectiveUnitPriceCents);
  if (nextThreshold) {
    insights.push(`Próxima mudança de regra em R$ ${(nextThreshold / 100).toFixed(2).replace(".", ",")} — faltam R$ ${((nextThreshold - effectiveUnitPriceCents) / 100).toFixed(2).replace(".", ",")}.`);
    if (includeThresholdInsights) {
      const boundaryPrice = listingPriceForEffectiveThreshold(state, nextThreshold);
      const below = calculateInternal({ ...state, priceCents: Math.max(1, boundaryPrice - 1) }, false);
      const exact = calculateInternal({ ...state, priceCents: boundaryPrice }, false);
      const above = calculateInternal({ ...state, priceCents: boundaryPrice + 1 }, false);
      insights.push(`Impacto no limite: deduções de R$ ${(below.totalFeesCents / 100).toFixed(2).replace(".", ",")} um centavo abaixo, R$ ${(exact.totalFeesCents / 100).toFixed(2).replace(".", ",")} no limite e R$ ${(above.totalFeesCents / 100).toFixed(2).replace(".", ",")} um centavo acima.`);
    }
  }

  return {
    marketplace: state.marketplace,
    unitPriceCents: state.priceCents,
    effectiveUnitPriceCents,
    grossRevenueCents,
    sellerDiscountCents,
    revenueCents,
    commissionBaseCents: revenueCents,
    fees,
    totalFeesCents,
    totalCostsCents,
    marketplaceFeesCents,
    sellerReceivedCents,
    profitCents,
    marginBps,
    markupBps: ratioToBasisPoints(profitCents, totalFeesCents),
    effectiveMarketplaceBps: ratioToBasisPoints(marketplaceFeesCents, revenueCents),
    bandLabel: strategyResult.bandLabel,
    breakEven: profitCents >= 0,
    warnings,
    insights
  };
}

export function calculateMarketplace(state: MarketplaceFormState): CalculationResult {
  return calculateInternal(state, true);
}

function satisfiesTarget(state: MarketplaceFormState, priceCents: number) {
  const result = calculateInternal({ ...state, priceCents }, false);
  const goalReached = state.targetKind === "profit"
    ? result.profitCents >= state.targetProfitCents * state.quantity
    : result.marginBps >= state.targetMarginBps;
  return result.profitCents >= 0 && goalReached && result.warnings.every((warning) => !warning.startsWith("Informe"));
}

function binarySearchSegment(state: MarketplaceFormState, low: number, high: number) {
  if (low > high || !satisfiesTarget(state, high)) return null;
  let left = low;
  let right = high;
  while (left < right) {
    const middle = Math.floor((left + right) / 2);
    if (satisfiesTarget(state, middle)) right = middle;
    else left = middle + 1;
  }
  return left;
}

function listingPriceForEffectiveThreshold(state: MarketplaceFormState, effectiveThreshold: number) {
  const retainedBps = Math.max(1, 10_000 - clampInteger(state.sellerDiscountBps, 0, 9_999));
  const numerator = (effectiveThreshold + clampInteger(state.sellerDiscountCents)) * 10_000;
  return Math.ceil(numerator / retainedBps);
}

function canUseShopeeReferenceFormula(state: MarketplaceFormState) {
  return state.marketplace === "shopee" &&
    state.targetKind === "margin" &&
    state.quantity === 1 &&
    state.sellerDiscountCents === 0 &&
    state.sellerDiscountBps === 0 &&
    state.shopeeSellerType === "cnpj" &&
    !state.shopeeCpfSeller &&
    state.adsBps === 0 &&
    state.affiliateBps === 0 &&
    state.logisticsCents === 0 &&
    state.refundReserveBps === 0 &&
    state.otherFixedCents === 0 &&
    state.otherBps === 0 &&
    state.financingBps === 0 &&
    state.monthlyPlatformCents === 0 &&
    state.storageCents === 0 &&
    state.collectionCents === 0 &&
    state.pickingCents === 0 &&
    state.preparationCents === 0;
}

function solveShopeeReferencePrice(state: MarketplaceFormState, maxPriceCents: number) {
  const bands = [
    { min: 0, max: 7_999, commissionBps: 2_000, fixedCents: 400 },
    { min: 8_000, max: 9_999, commissionBps: 1_400, fixedCents: 1_600 },
    { min: 10_000, max: 19_999, commissionBps: 1_400, fixedCents: 2_000 },
    { min: 20_000, max: maxPriceCents, commissionBps: 1_400, fixedCents: 2_600 }
  ];
  const costCents = clampInteger(state.unitCostCents) + clampInteger(state.packagingCents);
  const percentageBps = clampInteger(state.taxesBps) + clampInteger(state.campaignBps) + clampInteger(state.targetMarginBps);

  for (const band of bands) {
    const denominatorBps = 10_000 - band.commissionBps - percentageBps;
    if (denominatorBps <= 0) continue;

    const exactPriceCents = ((costCents + band.fixedCents) * 10_000) / denominatorBps;
    if (exactPriceCents < band.min || exactPriceCents > band.max) continue;

    let priceCents = Math.round(exactPriceCents);
    if (priceCents < band.min || priceCents <= 0 || priceCents > band.max || priceCents > maxPriceCents) continue;

    let result = calculateMarketplace({ ...state, priceCents });
    if (result.marginBps < state.targetMarginBps) {
      priceCents += 1;
      if (priceCents > band.max || priceCents > maxPriceCents) continue;
      result = calculateMarketplace({ ...state, priceCents });
    }
    return result;
  }

  return null;
}

export function solveIdealPrice(state: MarketplaceFormState, maxPriceCents = 100_000_000) {
  if (state.targetKind === "margin" && state.targetMarginBps >= 10_000) return null;
  if (canUseShopeeReferenceFormula(state)) {
    return solveShopeeReferencePrice(state, maxPriceCents);
  }
  const strategy = marketplaceStrategies[state.marketplace];
  const boundaries = strategy.thresholdsCents(state)
    .map((threshold) => listingPriceForEffectiveThreshold(state, threshold))
    .filter((threshold) => threshold > 1 && threshold <= maxPriceCents)
    .sort((a, b) => a - b);
  const segments: Array<[number, number]> = [];
  let start = 1;
  for (const boundary of boundaries) {
    segments.push([start, boundary - 1]);
    start = boundary;
  }
  segments.push([start, maxPriceCents]);

  let best: number | null = null;
  for (const [low, high] of segments) {
    const candidate = binarySearchSegment(state, low, high);
    if (candidate !== null && (best === null || candidate < best)) best = candidate;
  }
  if (best === null) return null;
  const result = calculateMarketplace({ ...state, priceCents: best });
  if (best > 1 && satisfiesTarget(state, best - 1)) return null;
  return result;
}
