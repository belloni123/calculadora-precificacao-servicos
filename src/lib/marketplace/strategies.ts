import { divideHalfUp, percentOf } from "./money";
import type { FeeLine, MarketplaceFormState, MarketplaceSlug, MarketplaceStrategy, StrategyResult } from "./types";

const fee = (key: string, label: string, cents: number, kind: FeeLine["kind"] = "marketplace"): FeeLine => ({
  key,
  label,
  cents: Math.max(0, Math.round(cents)),
  kind
});

function shopee(state: MarketplaceFormState, unitPrice: number): StrategyResult {
  const quantity = state.quantity;
  const percentageBps = unitPrice <= 7_999 ? 2_000 : 1_400;
  const fixedPerItem =
    unitPrice < 800
      ? divideHalfUp(unitPrice, 2)
      : unitPrice <= 7_999
        ? 400
        : unitPrice <= 9_999
          ? 1_600
          : unitPrice <= 19_999
            ? 2_000
            : 2_600;
  const revenue = unitPrice * quantity;

  return {
    fees: [
      fee("shopee-commission", `Comissão Shopee (${percentageBps / 100}%)`, percentOf(revenue, percentageBps)),
      fee("shopee-fixed", unitPrice < 800 ? "Tarifa fixa limitada a 50% do item" : "Tarifa fixa Shopee", fixedPerItem * quantity),
      fee("shopee-campaign", "Campanha opcional", percentOf(revenue, state.campaignBps), "marketing"),
      fee("shopee-cpf", "Adicional de vendedor CPF", state.shopeeSellerType === "cpf" && state.shopeeCpfSeller ? 300 * quantity : 0)
    ],
    bandLabel: unitPrice < 800 ? "Abaixo de R$ 8" : unitPrice <= 7_999 ? "R$ 8 a R$ 79,99" : unitPrice <= 9_999 ? "R$ 80 a R$ 99,99" : unitPrice <= 19_999 ? "R$ 100 a R$ 199,99" : "R$ 200 ou mais",
    insights: [
      unitPrice >= 50_000
        ? "Subsídio Pix informado pela Shopee: 8% para itens a partir de R$ 500 (não tratado como receita)."
        : unitPrice >= 8_000
          ? "Subsídio Pix informado pela Shopee: 5% entre R$ 80 e R$ 499,99 (não tratado como receita)."
          : "O subsídio Pix é apenas informativo e não reduz as taxas desta simulação."
    ],
    warnings: []
  };
}

function tiktok(state: MarketplaceFormState, unitPrice: number): StrategyResult {
  const quantity = state.quantity;
  const revenue = unitPrice * quantity;
  const commissionBps = unitPrice < 5_000 ? 1_000 : 600;
  const regularCommission = percentOf(revenue, commissionBps);
  const waived = state.tiktokNewSeller ? Math.min(regularCommission, state.tiktokRemainingWaiverCents) : 0;
  const perItem = unitPrice < 5_000 ? 400 : 600;
  const shippingProgramPerItem = state.tiktokShippingProgram ? Math.min(percentOf(unitPrice, 600), 5_000) : 0;

  return {
    fees: [
      fee("tiktok-commission", `Comissão TikTok Shop (${state.tiktokNewSeller ? "incentivo aplicado" : `${commissionBps / 100}%`})`, regularCommission - waived),
      fee("tiktok-fixed", "Tarifa por item vendido", perItem * quantity),
      fee("tiktok-shipping", "Programa de Frete (6%, limite R$ 50/item)", shippingProgramPerItem * quantity, "logistics")
    ],
    bandLabel: unitPrice < 5_000 ? "Abaixo de R$ 50" : "R$ 50 ou mais",
    insights: state.tiktokNewSeller
      ? [`Economia estimada pelo incentivo de novo seller: R$ ${(waived / 100).toFixed(2).replace(".", ",")}. As demais tarifas continuam.`]
      : ["O Programa de Frete vem ativado por padrão e pode ser desligado se a loja tiver saído do programa."],
    warnings:
      state.tiktokNewSeller && state.tiktokRemainingWaiverCents <= 0
        ? ["O limite informado do incentivo de novo seller já foi consumido."]
        : []
  };
}

function mercadoLivre(state: MarketplaceFormState, unitPrice: number): StrategyResult {
  const revenue = unitPrice * state.quantity;
  const expected = state.mercadoLivreListing === "classic" ? [1_000, 1_400] : [1_500, 1_900];
  const volumetricWeight = (state.lengthCm * state.widthCm * state.heightCm) / 6_000;
  const chargeWeight = Math.max(state.weightKg, volumetricWeight);
  const warnings: string[] = [];
  if (!state.commissionBps) warnings.push("Informe a comissão exata da categoria; nenhum valor médio foi presumido.");
  if (state.commissionBps && (state.commissionBps < expected[0] || state.commissionBps > expected[1])) {
    warnings.push(`A comissão está fora da faixa usual do anúncio ${state.mercadoLivreListing === "classic" ? "Clássico (10%–14%)" : "Premium (15%–19%)"}.`);
  }

  return {
    fees: [
      fee("meli-commission", "Comissão informada", percentOf(revenue, state.commissionBps)),
      fee("meli-fixed", "Custo fixo por item informado", state.fixedFeeCents * state.quantity),
      fee("meli-operational", "Custo operacional informado", state.operationalFeeCents),
      fee("meli-shipping", "Logística informada", state.manualShippingCents, "logistics")
    ],
    bandLabel: state.mercadoLivreListing === "classic" ? "Anúncio Clássico — entrada manual" : "Anúncio Premium — entrada manual",
    insights: volumetricWeight > 0 || state.weightKg > 0 ? [`Peso de cobrança de referência: ${chargeWeight.toFixed(2).replace(".", ",")} kg (maior entre ${state.weightKg.toFixed(2).replace(".", ",")} kg real e ${volumetricWeight.toFixed(2).replace(".", ",")} kg cubado). A tarifa não é presumida.`] : [],
    warnings
  };
}

export type AmazonCategory = {
  key: string;
  label: string;
  rateBps: number;
  minimumCents: number;
  tier?: { thresholdCents: number; excessRateBps: number };
};

export const amazonCategories: AmazonCategory[] = [
  { key: "food", label: "Comidas e bebidas", rateBps: 1_000, minimumCents: 100 },
  { key: "white-goods", label: "Eletrodomésticos de linha branca", rateBps: 1_100, minimumCents: 100 },
  { key: "health", label: "Saúde e cuidados pessoais", rateBps: 1_200, minimumCents: 100 },
  { key: "alcohol", label: "Bebidas alcoólicas", rateBps: 1_100, minimumCents: 100 },
  { key: "tires", label: "Pneus e rodas", rateBps: 1_000, minimumCents: 100 },
  { key: "industry", label: "Indústria e Ciência", rateBps: 1_200, minimumCents: 100 },
  { key: "baby", label: "Produtos para bebês", rateBps: 1_200, minimumCents: 200 },
  { key: "pets", label: "Produtos para animais", rateBps: 1_200, minimumCents: 200 },
  { key: "personal-appliances", label: "Eletroportáteis de cuidado pessoal", rateBps: 1_200, minimumCents: 200 },
  { key: "kitchen", label: "Cozinha", rateBps: 1_200, minimumCents: 200 },
  { key: "garden", label: "Jardim e Piscina", rateBps: 1_200, minimumCents: 200 },
  { key: "toys", label: "Brinquedos e jogos", rateBps: 1_200, minimumCents: 200 },
  { key: "tv-audio", label: "TV, áudio e cinema em casa", rateBps: 1_000, minimumCents: 200 },
  { key: "pc", label: "PC", rateBps: 1_200, minimumCents: 200 },
  { key: "portable-electronics", label: "Eletrônicos portáteis", rateBps: 1_300, minimumCents: 200 },
  { key: "auto", label: "Peças e acessórios automotivos", rateBps: 1_200, minimumCents: 200 },
  { key: "home", label: "Casa", rateBps: 1_200, minimumCents: 200 },
  { key: "beauty", label: "Beleza", rateBps: 1_300, minimumCents: 200 },
  { key: "luxury-beauty", label: "Beleza de luxo", rateBps: 1_400, minimumCents: 200 },
  { key: "phones", label: "Celulares", rateBps: 1_100, minimumCents: 200 },
  { key: "camera", label: "Câmera e fotografia", rateBps: 1_100, minimumCents: 200 },
  { key: "games", label: "Videogames e consoles", rateBps: 1_100, minimumCents: 200 },
  { key: "sports", label: "Esportes, aventura e lazer", rateBps: 1_200, minimumCents: 200 },
  { key: "tools", label: "Ferramentas e Construção", rateBps: 1_100, minimumCents: 200 },
  { key: "office", label: "Papelaria e Escritório", rateBps: 1_300, minimumCents: 200 },
  { key: "luggage", label: "Bagagem e viagem", rateBps: 1_400, minimumCents: 200 },
  { key: "clothing", label: "Roupas e acessórios", rateBps: 1_400, minimumCents: 200 },
  { key: "shoes", label: "Calçados, bolsas e óculos", rateBps: 1_400, minimumCents: 200 },
  { key: "watches", label: "Relógios", rateBps: 1_300, minimumCents: 200 },
  { key: "jewelry", label: "Joias", rateBps: 1_400, minimumCents: 200 },
  { key: "books", label: "Livros", rateBps: 1_500, minimumCents: 200 },
  { key: "electronics-accessories", label: "Acessórios eletrônicos e para PC", rateBps: 1_500, minimumCents: 200, tier: { thresholdCents: 10_000, excessRateBps: 1_000 } },
  { key: "furniture", label: "Móveis", rateBps: 1_500, minimumCents: 200, tier: { thresholdCents: 20_000, excessRateBps: 1_000 } },
  { key: "video", label: "Vídeo e DVD", rateBps: 1_500, minimumCents: 200 },
  { key: "music", label: "Música", rateBps: 1_500, minimumCents: 200 },
  { key: "instruments", label: "Instrumentos musicais e acessórios", rateBps: 1_200, minimumCents: 200 },
  { key: "other", label: "Demais categorias", rateBps: 1_500, minimumCents: 200 }
];

function amazonCommissionPerItem(unitPrice: number, category: AmazonCategory) {
  const calculated = category.tier
    ? percentOf(Math.min(unitPrice, category.tier.thresholdCents), category.rateBps) +
      percentOf(Math.max(0, unitPrice - category.tier.thresholdCents), category.tier.excessRateBps)
    : percentOf(unitPrice, category.rateBps);
  return Math.max(category.minimumCents, calculated);
}

function amazon(state: MarketplaceFormState, unitPrice: number): StrategyResult {
  const category = amazonCategories.find((item) => item.key === state.amazonCategory) || amazonCategories.at(-1)!;
  const revenue = unitPrice * state.quantity;
  const planFee =
    state.amazonPlan === "individual"
      ? 200 * state.quantity
      : state.amazonProfessionalPromo
        ? 0
        : divideHalfUp(1_900, Math.max(1, state.amazonMonthlyVolume));
  const interestFee = state.amazonInterestFree && unitPrice >= 4_000 ? percentOf(revenue, 150) : 0;

  return {
    fees: [
      fee("amazon-commission", `Comissão Amazon — ${category.label}`, amazonCommissionPerItem(unitPrice, category) * state.quantity),
      fee("amazon-plan", state.amazonPlan === "individual" ? "Plano Individual (R$ 2/item)" : "Rateio do Plano Profissional", planFee),
      fee("amazon-interest", "Parcelamento sem juros (1,5%)", interestFee),
      fee("amazon-shipping", `Logística ${state.amazonLogisticsMode.toUpperCase()} informada`, state.manualShippingCents, "logistics")
    ],
    bandLabel: category.tier ? "Comissão progressiva por categoria" : `Comissão de ${category.rateBps / 100}% com mínimo`,
    insights: [
      category.tier
        ? `Categoria progressiva: ${category.rateBps / 100}% até R$ ${(category.tier.thresholdCents / 100).toFixed(2).replace(".", ",")} e ${category.tier.excessRateBps / 100}% no excedente.`
        : `Comissão mínima aplicada quando superar o percentual: R$ ${(category.minimumCents / 100).toFixed(2).replace(".", ",")}.`
    ],
    warnings:
      state.amazonProfessionalPromo
        ? ["A gratuidade do Plano Profissional depende de elegibilidade e vigência; confirme no Seller Central."]
        : []
  };
}

function magalu(state: MarketplaceFormState, unitPrice: number): StrategyResult {
  const revenue = unitPrice * state.quantity;
  const promotionEnd = state.magaluPromotionStart ? new Date(`${state.magaluPromotionStart}T00:00:00Z`) : null;
  if (promotionEnd && !Number.isNaN(promotionEnd.getTime())) promotionEnd.setUTCMonth(promotionEnd.getUTCMonth() + 3);
  const referenceDate = new Date(`${state.referenceDate}T00:00:00Z`);
  const promotionInTime = Boolean(promotionEnd && !Number.isNaN(referenceDate.getTime()) && referenceDate < promotionEnd);
  const promotionAvailable = state.magaluNewSeller && state.magaluNewSellerEligible && promotionInTime && state.magaluPromotionRevenueCents < 10_000_000;
  const selectedBps = promotionAvailable
    ? 990
    : state.magaluPas === "anticipated"
      ? 1_300
      : state.magaluPas === "installments"
        ? 1_100
        : state.commissionBps;
  const warnings: string[] = [];
  if (!promotionAvailable && state.magaluPas === "none" && !state.commissionBps) {
    warnings.push("Informe a comissão padrão do seu contrato Magalu.");
  }
  if (state.magaluPas !== "none" && !state.magaluPasEligible) {
    warnings.push("O PAS foi simulado sem confirmação de elegibilidade. Valide a condição no Portal Magalu.");
  }
  if (state.magaluNewSeller && state.magaluPas !== "none") {
    warnings.push("Promoção de novo seller e PAS são cenários alternativos; a taxa de 9,9% foi priorizada.");
  }
  if (state.magaluNewSeller && !state.magaluNewSellerEligible) {
    warnings.push("A promoção de novo seller não foi confirmada; a comissão contratual manual foi usada.");
  }
  if (state.magaluNewSeller && state.magaluNewSellerEligible && !promotionInTime) {
    warnings.push(state.magaluPromotionStart ? "A promoção completou três meses; a comissão contratual manual foi usada." : "Informe a data de início para validar os três meses da promoção; a comissão contratual manual foi usada.");
  }
  if (state.magaluNewSeller && state.magaluPromotionRevenueCents >= 10_000_000) {
    warnings.push("O faturamento informado atingiu R$ 100 mil; a comissão contratual manual foi usada.");
  }

  return {
    fees: [
      fee("magalu-commission", promotionAvailable ? "Comissão promocional de novo seller (9,9%)" : state.magaluPas === "anticipated" ? "PAS — repasse antecipado (13%)" : state.magaluPas === "installments" ? "PAS — repasse parcelado (11%)" : "Comissão Magalu informada", percentOf(revenue, selectedBps)),
      fee("magalu-fixed", "Custo fixo por pedido informado", state.fixedFeeCents),
      fee("magalu-shipping", `Logística ${state.magaluLogisticsMode === "own" ? "própria" : state.magaluLogisticsMode === "fulfillment" ? "fulfillment" : "Magalu Entregas"} informada`, state.manualShippingCents, "logistics")
    ],
    bandLabel: promotionAvailable ? "Promoção de novo seller" : state.magaluPas === "anticipated" ? "PAS antecipado" : state.magaluPas === "installments" ? "PAS parcelado" : "Contrato padrão informado",
    insights: promotionAvailable
      ? ["A promoção de 9,9% vale por 3 meses ou até R$ 100 mil em vendas, o que ocorrer primeiro."]
      : ["Não há média silenciosa: use a comissão vigente no seu contrato quando não estiver em uma condição promocional."],
    warnings
  };
}

function custom(state: MarketplaceFormState, unitPrice: number): StrategyResult {
  const revenue = unitPrice * state.quantity;
  const useBelowTier = state.customTierEnabled && state.customTierThresholdCents > 0 && unitPrice < state.customTierThresholdCents;
  const useAboveTier = state.customTierEnabled && state.customTierThresholdCents > 0 && !useBelowTier;
  const selectedCommissionBps = useBelowTier
    ? state.customTierBelowBps
    : useAboveTier
      ? state.customTierAboveBps
      : state.commissionBps;
  const selectedFixedFee = useBelowTier
    ? state.customTierBelowFixedCents
    : useAboveTier
      ? state.customTierAboveFixedCents
      : state.fixedFeeCents;
  const percentage = percentOf(revenue, selectedCommissionBps);
  const boundedCommission = Math.min(
    state.commissionCapCents || Number.MAX_SAFE_INTEGER,
    Math.max(state.commissionMinimumCents, percentage)
  );
  return {
    fees: [
      fee("custom-commission", `Comissão percentual (${selectedCommissionBps / 100}%)`, boundedCommission),
      fee("custom-fixed", "Tarifa fixa por item", selectedFixedFee * state.quantity),
      fee("custom-order", "Tarifa fixa por pedido", state.fixedOrderFeeCents),
      fee("custom-additional", "Tarifa percentual adicional", percentOf(revenue, state.additionalFeeBps)),
      fee("custom-operational", "Custo operacional", state.operationalFeeCents),
      fee("custom-shipping", "Logística informada", state.manualShippingCents, "logistics")
    ],
    bandLabel: useBelowTier ? "Faixa personalizada inferior" : useAboveTier ? "Faixa personalizada superior" : "Regra personalizada pelo usuário",
    insights: ["Cenário personalizado: todas as regras comerciais são definidas por você."],
    warnings: selectedCommissionBps || selectedFixedFee ? [] : ["Informe ao menos uma comissão ou tarifa do canal personalizado."]
  };
}

export const marketplaceStrategies: Record<MarketplaceSlug, MarketplaceStrategy> = {
  shopee: { slug: "shopee", label: "Shopee", thresholdsCents: () => [800, 8_000, 10_000, 20_000], calculate: shopee },
  "tiktok-shop": { slug: "tiktok-shop", label: "TikTok Shop", thresholdsCents: () => [5_000], calculate: tiktok },
  "mercado-livre": { slug: "mercado-livre", label: "Mercado Livre", thresholdsCents: () => [], calculate: mercadoLivre },
  amazon: { slug: "amazon", label: "Amazon", thresholdsCents: () => [4_000, 10_000, 20_000], calculate: amazon },
  magalu: { slug: "magalu", label: "Magalu", thresholdsCents: () => [], calculate: magalu },
  personalizado: {
    slug: "personalizado",
    label: "Personalizado",
    thresholdsCents: (state) => state.customTierEnabled && state.customTierThresholdCents > 0 ? [state.customTierThresholdCents] : [],
    calculate: custom
  }
};
