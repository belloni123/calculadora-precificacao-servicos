import type { MarketplaceSlug } from "./types";

export type MarketplaceMetadata = {
  version: string;
  effectiveFrom: string;
  reviewedAt: string;
  status: "Revisada" | "Entrada manual" | "Revisão parcial";
  sourceName: string;
  sourceUrl: string;
  assumptions: string;
};

export const marketplaceMetadata: Record<MarketplaceSlug, MarketplaceMetadata> = {
  shopee: {
    version: "2026.03",
    effectiveFrom: "01/03/2026",
    reviewedAt: "26/08/2026",
    status: "Revisada",
    sourceName: "Shopee Seller Education Hub",
    sourceUrl: "https://seller.br.shopee.cn/edu/article/26839/Comissao-para-vendedores-CNPJ-e-CPF-em-2026",
    assumptions: "Tabela pública de 2026; campanhas e CPF são opcionais."
  },
  "tiktok-shop": {
    version: "2026.07",
    effectiveFrom: "15/07/2026",
    reviewedAt: "26/08/2026",
    status: "Revisada",
    sourceName: "TikTok Shop Seller University",
    sourceUrl: "https://seller-br.tiktok.com/university/essay?knowledge_id=24428156307201",
    assumptions: "Preço após desconto do seller; Programa de Frete ativo por padrão."
  },
  "mercado-livre": {
    version: "2026.08-manual",
    effectiveFrom: "Conforme Seller Center",
    reviewedAt: "26/08/2026",
    status: "Entrada manual",
    sourceName: "Ajuda oficial Mercado Livre",
    sourceUrl: "https://www.mercadolivre.com.br/ajuda/quanto-custa-vender-um-produto_1338",
    assumptions: "Categoria, conta e logística exigem os valores reais do Seller Center."
  },
  amazon: {
    version: "2026.08",
    effectiveFrom: "Tabela consultada em 26/08/2026",
    reviewedAt: "26/08/2026",
    status: "Revisada",
    sourceName: "Venda Amazon Brasil",
    sourceUrl: "https://venda.amazon.com.br/precos",
    assumptions: "Logística manual; promoção do plano profissional desligada."
  },
  magalu: {
    version: "2026.08",
    effectiveFrom: "Conforme contrato/programa",
    reviewedAt: "26/08/2026",
    status: "Revisão parcial",
    sourceName: "Universo Magalu",
    sourceUrl: "https://universo.magalu.com/",
    assumptions: "Contrato e PAS dependem de elegibilidade; valores padrão são manuais."
  },
  personalizado: {
    version: "1.0",
    effectiveFrom: "Definida pelo usuário",
    reviewedAt: "26/08/2026",
    status: "Entrada manual",
    sourceName: "Configuração do usuário",
    sourceUrl: "",
    assumptions: "Não representa taxa oficial de nenhum marketplace."
  }
};
