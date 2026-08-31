"use client";

import { AlertTriangle, ArrowRight, BarChart3, CheckCircle2, Info, RotateCcw, Sparkles, Target } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { NumericInput } from "@/components/NumericInput";
import { calculateMarketplace, solveIdealPrice } from "@/lib/marketplace/calculator";
import { marketplaceMetadata } from "@/lib/marketplace/config";
import { defaultMarketplaceState } from "@/lib/marketplace/defaults";
import { marketplaceExample } from "@/lib/marketplace/examples";
import { centsToReais, reaisToCents } from "@/lib/marketplace/money";
import { amazonCategories, marketplaceStrategies } from "@/lib/marketplace/strategies";
import { marketplaceSlugs, type MarketplaceFormState, type MarketplaceSlug } from "@/lib/marketplace/types";

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const percent = (basisPoints: number) => `${(basisPoints / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

const marketplaceDescriptions: Record<MarketplaceSlug, string> = {
  shopee: "Faixas oficiais de comissão e tarifa fixa de 2026.",
  "tiktok-shop": "Comissão, item, frete e incentivo de novo seller.",
  "mercado-livre": "Comissão e logística informadas sem médias ocultas.",
  amazon: "Categoria, plano, mínimo e faixas progressivas.",
  magalu: "Contrato padrão, promoção e cenários PAS.",
  personalizado: "Monte as regras de qualquer outro canal."
};

function storageKey(marketplace: MarketplaceSlug) {
  return `b16-marketplace-calculator:${marketplace}`;
}

function readSavedState(marketplace: MarketplaceSlug) {
  try {
    const saved = sessionStorage.getItem(storageKey(marketplace));
    return saved ? ({ ...defaultMarketplaceState(marketplace), ...JSON.parse(saved), marketplace } as MarketplaceFormState) : defaultMarketplaceState(marketplace);
  } catch {
    return defaultMarketplaceState(marketplace);
  }
}

type NumberFieldProps = {
  label: string;
  value: number;
  onChange(value: number): void;
  prefix?: string;
  suffix?: string;
  step?: number;
  min?: number;
  help?: string;
};

function NumberField({ label, value, onChange, prefix, suffix, step = 0.01, min = 0, help }: NumberFieldProps) {
  return (
    <label className="marketplace-field">
      <span>{label}</span>
      <div className="marketplace-input-wrap">
        {prefix ? <span>{prefix}</span> : null}
        <NumericInput type="number" min={min} step={step} value={value} onValueChange={onChange} />
        {suffix ? <span>{suffix}</span> : null}
      </div>
      {help ? <small>{help}</small> : null}
    </label>
  );
}

function Toggle({ label, checked, onChange, help }: { label: string; checked: boolean; onChange(value: boolean): void; help?: string }) {
  return (
    <label className="marketplace-toggle">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span aria-hidden="true" />
      <div><strong>{label}</strong>{help ? <small>{help}</small> : null}</div>
    </label>
  );
}

export function MarketplaceCalculator({ initialMarketplace }: { initialMarketplace: MarketplaceSlug }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [state, setState] = useState(() => defaultMarketplaceState(initialMarketplace));
  const [hydratedMarketplace, setHydratedMarketplace] = useState<MarketplaceSlug | null>(null);

  useEffect(() => {
    const query = searchParams.get("canal") as MarketplaceSlug | null;
    const marketplace = query && marketplaceSlugs.includes(query) ? query : initialMarketplace;
    const timer = window.setTimeout(() => {
      setState(readSavedState(marketplace));
      setHydratedMarketplace(marketplace);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialMarketplace, searchParams]);

  useEffect(() => {
    if (hydratedMarketplace !== state.marketplace) return;
    sessionStorage.setItem(storageKey(state.marketplace), JSON.stringify(state));
  }, [hydratedMarketplace, state]);

  const update = (patch: Partial<MarketplaceFormState>) => setState((current) => ({ ...current, ...patch }));
  const selectMarketplace = (marketplace: MarketplaceSlug) => {
    setState(readSavedState(marketplace));
    setHydratedMarketplace(marketplace);
    router.push(`/marketplaces?canal=${marketplace}`, { scroll: false });
  };

  const result = useMemo(
    () => state.mode === "target" ? solveIdealPrice(state) : calculateMarketplace(state),
    [state]
  );
  const breakEven = useMemo(() => solveIdealPrice({ ...state, targetKind: "margin", targetMarginBps: 0 }), [state]);
  const setMoney = (key: keyof MarketplaceFormState, value: number) => update({ [key]: reaisToCents(value) });
  const setBps = (key: keyof MarketplaceFormState, value: number) => update({ [key]: Math.round(value * 100) });
  const loadExample = () => {
    if (!window.confirm("Carregar o exemplo substituirá os valores deste marketplace nesta sessão. Continuar?")) return;
    setState(marketplaceExample(state.marketplace));
  };
  const metadata = marketplaceMetadata[state.marketplace];
  const resultStatus = !result || result.profitCents < 0 ? "negative" : result.marginBps < 1_000 ? "attention" : "positive";

  return (
    <div className="marketplace-page animate-in">
      <section className="marketplace-hero">
        <div>
          <span className="eyebrow"><Sparkles size={14} /> Decisão baseada em margem</span>
          <h1>Calculadora de Marketplace</h1>
          <p>Descubra quanto realmente sobra em cada venda e qual preço cobrar para preservar sua margem.</p>
        </div>
        <div className="marketplace-memory"><CheckCircle2 size={20} /><div><strong>Memória por canal</strong><span>Os valores desta sessão ficam separados para cada marketplace.</span></div></div>
      </section>

      <nav className="marketplace-selector" aria-label="Escolha o marketplace">
        {marketplaceSlugs.map((marketplace) => (
          <button key={marketplace} type="button" className={state.marketplace === marketplace ? "active" : ""} onClick={() => selectMarketplace(marketplace)} aria-pressed={state.marketplace === marketplace}>
            <strong>{marketplaceStrategies[marketplace].label}</strong>
            <span>{marketplaceDescriptions[marketplace]}</span>
            <small>{marketplaceMetadata[marketplace].status} · revisão {marketplaceMetadata[marketplace].reviewedAt}</small>
            <em>Calcular <ArrowRight size={13} /></em>
          </button>
        ))}
      </nav>

      <div className="marketplace-mode" role="group" aria-label="Modo de cálculo">
        <button type="button" className={state.mode === "analyze" ? "active" : ""} onClick={() => update({ mode: "analyze" })}><BarChart3 size={18} />Analisar preço atual</button>
        <button type="button" className={state.mode === "target" ? "active" : ""} onClick={() => update({ mode: "target" })}><Target size={18} />Encontrar preço ideal</button>
      </div>

      <div className="marketplace-workspace">
        <section className="panel marketplace-form-panel">
          <div className="marketplace-panel-heading"><div><span>01</span><h2>Dados da venda</h2></div><div className="marketplace-form-actions"><button className="btn ghost" type="button" onClick={loadExample}><Sparkles size={16} />Carregar exemplo</button><button className="btn ghost" type="button" onClick={() => setState(defaultMarketplaceState(state.marketplace))}><RotateCcw size={16} />Limpar cálculo</button></div></div>
          <div className="marketplace-fields">
            {state.mode === "analyze" ? <NumberField label="Preço anunciado" prefix="R$" value={centsToReais(state.priceCents)} onChange={(value) => setMoney("priceCents", value)} /> : <label className="marketplace-field"><span>Meta do preço ideal</span><select value={state.targetKind} onChange={(event) => update({ targetKind: event.target.value as MarketplaceFormState["targetKind"] })}><option value="margin">Margem líquida</option><option value="profit">Lucro por unidade</option></select></label>}
            {state.mode === "target" && state.targetKind === "margin" ? <NumberField label="Margem líquida desejada" suffix="%" value={state.targetMarginBps / 100} onChange={(value) => setBps("targetMarginBps", value)} step={0.1} /> : null}
            {state.mode === "target" && state.targetKind === "profit" ? <NumberField label="Lucro desejado por unidade" prefix="R$" value={centsToReais(state.targetProfitCents)} onChange={(value) => setMoney("targetProfitCents", value)} /> : null}
            <NumberField label="Custo unitário do produto" prefix="R$" value={centsToReais(state.unitCostCents)} onChange={(value) => setMoney("unitCostCents", value)} />
            <NumberField label="Embalagem por item" prefix="R$" value={centsToReais(state.packagingCents)} onChange={(value) => setMoney("packagingCents", value)} />
            <NumberField label="Quantidade de itens" value={state.quantity} onChange={(value) => update({ quantity: Math.max(1, Math.round(value)) })} step={1} min={1} />
            <NumberField label="Impostos sobre a venda" suffix="%" value={state.taxesBps / 100} onChange={(value) => setBps("taxesBps", value)} step={0.1} />
            <NumberField label="Frete ou logística paga pelo vendedor" prefix="R$" value={centsToReais(state.logisticsCents)} onChange={(value) => setMoney("logisticsCents", value)} />
          </div>

          {result ? <div className={`marketplace-mobile-result ${resultStatus}`}><span>{state.mode === "target" ? "Preço sugerido" : "Lucro estimado"}</span><strong>{currency.format((state.mode === "target" ? result.unitPriceCents : result.profitCents) / 100)}</strong><small>{resultStatus === "negative" ? "Prejuízo" : resultStatus === "attention" ? "Atenção: margem baixa" : "Resultado positivo"} · margem {percent(result.marginBps)}</small></div> : null}

          <MarketplaceRules state={state} update={update} setMoney={setMoney} setBps={setBps} />

          <details className="marketplace-advanced">
            <summary>Custos avançados e reservas</summary>
            <div className="marketplace-fields">
              <NumberField label="Publicidade" suffix="%" value={state.adsBps / 100} onChange={(value) => setBps("adsBps", value)} step={0.1} />
              <NumberField label="Afiliados" suffix="%" value={state.affiliateBps / 100} onChange={(value) => setBps("affiliateBps", value)} step={0.1} />
              <NumberField label="Desconto do seller" suffix="%" value={state.sellerDiscountBps / 100} onChange={(value) => setBps("sellerDiscountBps", value)} step={0.1} />
              <NumberField label="Desconto fixo do seller por item" prefix="R$" value={centsToReais(state.sellerDiscountCents)} onChange={(value) => setMoney("sellerDiscountCents", value)} />
              <NumberField label="Desconto da plataforma (informativo)" prefix="R$" value={centsToReais(state.platformDiscountCents)} onChange={(value) => setMoney("platformDiscountCents", value)} />
              <NumberField label="Reserva para devoluções" suffix="%" value={state.refundReserveBps / 100} onChange={(value) => setBps("refundReserveBps", value)} step={0.1} />
              <NumberField label="Antecipação / custo financeiro" suffix="%" value={state.financingBps / 100} onChange={(value) => setBps("financingBps", value)} step={0.1} />
              <NumberField label="Mensalidade da plataforma" prefix="R$" value={centsToReais(state.monthlyPlatformCents)} onChange={(value) => setMoney("monthlyPlatformCents", value)} />
              <NumberField label="Volume mensal para rateio" value={state.monthlyVolume} onChange={(value) => update({ monthlyVolume: Math.max(1, Math.round(value)) })} step={1} min={1} />
              <NumberField label="Armazenagem" prefix="R$" value={centsToReais(state.storageCents)} onChange={(value) => setMoney("storageCents", value)} />
              <NumberField label="Coleta" prefix="R$" value={centsToReais(state.collectionCents)} onChange={(value) => setMoney("collectionCents", value)} />
              <NumberField label="Picking" prefix="R$" value={centsToReais(state.pickingCents)} onChange={(value) => setMoney("pickingCents", value)} />
              <NumberField label="Preparação" prefix="R$" value={centsToReais(state.preparationCents)} onChange={(value) => setMoney("preparationCents", value)} />
              <NumberField label="Outros custos fixos" prefix="R$" value={centsToReais(state.otherFixedCents)} onChange={(value) => setMoney("otherFixedCents", value)} />
              <NumberField label="Outras taxas" suffix="%" value={state.otherBps / 100} onChange={(value) => setBps("otherBps", value)} step={0.1} />
              <label className="marketplace-field marketplace-field-wide"><span>Observações</span><textarea className="marketplace-notes" value={state.notes} onChange={(event) => update({ notes: event.target.value.slice(0, 500) })} placeholder="Premissas desta simulação" /></label>
            </div>
          </details>
        </section>

        <aside className="marketplace-results" aria-live="polite">
          {result ? (
            <>
              <section className={`marketplace-result-hero ${resultStatus}`}>
                <span>{state.mode === "target" ? "Preço ideal encontrado" : "Lucro líquido estimado"}</span>
                <strong>{currency.format((state.mode === "target" ? result.unitPriceCents : result.profitCents) / 100)}</strong>
                <div><span>{resultStatus === "negative" ? "Prejuízo" : resultStatus === "attention" ? "Atenção: margem baixa" : "Resultado positivo"}</span><span>Margem {percent(result.marginBps)}</span><span>Faixa: {result.bandLabel}</span></div>
              </section>
              <section className="marketplace-result-cards" aria-label="Indicadores principais">
                <div><span>Preço</span><strong>{currency.format(result.unitPriceCents / 100)}</strong></div>
                <div><span>Seller recebe</span><strong>{currency.format(result.sellerReceivedCents / 100)}</strong></div>
                <div><span>Lucro</span><strong>{currency.format(result.profitCents / 100)}</strong></div>
                <div><span>Pago ao marketplace</span><strong>{currency.format(result.marketplaceFeesCents / 100)}</strong></div>
              </section>
              <section className="panel marketplace-summary">
                <h2>Memória de cálculo</h2>
                <div className="marketplace-summary-row"><span>Receita bruta</span><strong>{currency.format(result.grossRevenueCents / 100)}</strong></div>
                <div className="marketplace-summary-row"><span>Desconto bancado pelo seller</span><strong>− {currency.format(result.sellerDiscountCents / 100)}</strong></div>
                <div className="marketplace-summary-row total"><span>Receita efetiva</span><strong>{currency.format(result.revenueCents / 100)}</strong></div>
                <div className="marketplace-summary-row"><span>Base de comissão</span><strong>{currency.format(result.commissionBaseCents / 100)}</strong></div>
                {result.fees.filter((line) => line.cents > 0).map((line) => <div className="marketplace-summary-row" key={line.key}><span>{line.label}</span><strong>− {currency.format(line.cents / 100)}</strong></div>)}
                <div className="marketplace-summary-row total"><span>Total de deduções</span><strong>− {currency.format(result.totalFeesCents / 100)}</strong></div>
                <div className="marketplace-summary-row"><span>Valor líquido após marketplace</span><strong>{currency.format(result.sellerReceivedCents / 100)}</strong></div>
                <div className="marketplace-summary-row profit"><span>Resultado líquido</span><strong>{currency.format(result.profitCents / 100)}</strong></div>
                <div className="marketplace-summary-metrics"><span>Margem <strong>{percent(result.marginBps)}</strong></span><span>Markup sobre custos <strong>{percent(result.markupBps)}</strong></span><span>Marketplace consumiu <strong>{percent(result.effectiveMarketplaceBps)}</strong></span></div>
              </section>
              {result.warnings.length ? <section className="marketplace-notices warning"><h3><AlertTriangle size={18} />Revise antes de decidir</h3>{result.warnings.map((message) => <p key={message}>{message}</p>)}</section> : null}
              <section className="marketplace-notices"><h3><Info size={18} />Leituras estratégicas</h3>{result.insights.map((message) => <p key={message}>{message}</p>)}{breakEven ? <p>Preço mínimo aproximado para empatar: <strong>{currency.format(breakEven.unitPriceCents / 100)}</strong>.</p> : null}<p>A margem é calculada sobre a receita efetiva, antes de descontar taxas, e o markup compara o lucro com todas as deduções.</p></section>
            </>
          ) : <section className="marketplace-result-empty"><Target size={30} /><h2>Não foi possível encontrar um preço válido.</h2><p>Revise as taxas informadas ou reduza a margem desejada.</p></section>}
        </aside>
      </div>
      <p className="marketplace-disclaimer">Estimativa gerencial. Confirme taxas, campanhas, elegibilidade e logística no painel oficial do canal antes de publicar preços.</p>
    </div>
  );
}

type RulesProps = {
  state: MarketplaceFormState;
  update(patch: Partial<MarketplaceFormState>): void;
  setMoney(key: keyof MarketplaceFormState, value: number): void;
  setBps(key: keyof MarketplaceFormState, value: number): void;
};

function MarketplaceRules({ state, update, setMoney, setBps }: RulesProps) {
  const metadata = marketplaceMetadata[state.marketplace];
  return (
    <div className="marketplace-rules">
      <div className="marketplace-rule-title"><span>02</span><div><h2>Regras de {marketplaceStrategies[state.marketplace].label}</h2><p>{metadata.status} · vigência {metadata.effectiveFrom} · revisão {metadata.reviewedAt}</p>{metadata.sourceUrl ? <a href={metadata.sourceUrl} target="_blank" rel="noopener noreferrer">Fonte: {metadata.sourceName}</a> : <small>{metadata.assumptions}</small>}</div></div>
      {state.marketplace === "shopee" ? <div className="marketplace-fields"><label className="marketplace-field"><span>Tipo de vendedor</span><select value={state.shopeeSellerType} onChange={(event) => update({ shopeeSellerType: event.target.value as MarketplaceFormState["shopeeSellerType"], shopeeCpfSeller: false })}><option value="cnpj">CNPJ</option><option value="cpf">CPF</option></select></label><NumberField label="Taxa de campanha opcional" suffix="%" value={state.campaignBps / 100} onChange={(value) => setBps("campaignBps", value)} step={0.1} />{state.shopeeSellerType === "cpf" ? <Toggle label="Adicional de R$ 3 por item aplicável" checked={state.shopeeCpfSeller} onChange={(value) => update({ shopeeCpfSeller: value })} help="Confirme a elegibilidade e o volume da conta antes de ativar." /> : null}</div> : null}
      {state.marketplace === "tiktok-shop" ? <div className="marketplace-fields"><Toggle label="Programa de Frete" checked={state.tiktokShippingProgram} onChange={(value) => update({ tiktokShippingProgram: value })} help="Ativo por padrão: 6%, limitado a R$ 50 por produto." /><Toggle label="Incentivo de novo seller" checked={state.tiktokNewSeller} onChange={(value) => update({ tiktokNewSeller: value })} help="0% de comissão por até 60 dias; demais taxas permanecem." />{state.tiktokNewSeller ? <NumberField label="Saldo restante do incentivo" prefix="R$" value={centsToReais(state.tiktokRemainingWaiverCents)} onChange={(value) => setMoney("tiktokRemainingWaiverCents", value)} /> : null}</div> : null}
      {state.marketplace === "mercado-livre" ? <><div className="marketplace-fields"><label className="marketplace-field"><span>Tipo de anúncio</span><select value={state.mercadoLivreListing} onChange={(event) => update({ mercadoLivreListing: event.target.value as MarketplaceFormState["mercadoLivreListing"] })}><option value="classic">Clássico (faixa usual 10%–14%)</option><option value="premium">Premium (faixa usual 15%–19%)</option></select></label><label className="marketplace-field"><span>Modalidade logística</span><select value={state.mercadoLivreLogisticsMode} onChange={(event) => update({ mercadoLivreLogisticsMode: event.target.value as MarketplaceFormState["mercadoLivreLogisticsMode"] })}><option value="mercado-envios">Mercado Envios</option><option value="flex">Flex</option><option value="full">Full</option><option value="own">Logística própria</option><option value="other">Outro</option></select></label><NumberField label="Comissão exata da categoria" suffix="%" value={state.commissionBps / 100} onChange={(value) => setBps("commissionBps", value)} step={0.1} /><NumberField label="Custo fixo por item" prefix="R$" value={centsToReais(state.fixedFeeCents)} onChange={(value) => setMoney("fixedFeeCents", value)} /><NumberField label="Custo operacional" prefix="R$" value={centsToReais(state.operationalFeeCents)} onChange={(value) => setMoney("operationalFeeCents", value)} /><NumberField label="Logística informada" prefix="R$" value={centsToReais(state.manualShippingCents)} onChange={(value) => setMoney("manualShippingCents", value)} /></div><div className="marketplace-dimensions"><NumberField label="Peso real" suffix="kg" value={state.weightKg} onChange={(value) => update({ weightKg: value })} /><NumberField label="Comprimento" suffix="cm" value={state.lengthCm} onChange={(value) => update({ lengthCm: value })} /><NumberField label="Largura" suffix="cm" value={state.widthCm} onChange={(value) => update({ widthCm: value })} /><NumberField label="Altura" suffix="cm" value={state.heightCm} onChange={(value) => update({ heightCm: value })} /></div></> : null}
      {state.marketplace === "amazon" ? <div className="marketplace-fields"><label className="marketplace-field marketplace-field-wide"><span>Categoria Amazon</span><select value={state.amazonCategory} onChange={(event) => update({ amazonCategory: event.target.value })}>{amazonCategories.map((category) => <option value={category.key} key={category.key}>{category.label}</option>)}</select></label><label className="marketplace-field"><span>Plano de venda</span><select value={state.amazonPlan} onChange={(event) => update({ amazonPlan: event.target.value as MarketplaceFormState["amazonPlan"] })}><option value="individual">Individual — R$ 2/item</option><option value="professional">Profissional — R$ 19/mês</option></select></label>{state.amazonPlan === "professional" ? <><NumberField label="Vendas mensais para rateio" value={state.amazonMonthlyVolume} onChange={(value) => update({ amazonMonthlyVolume: Math.max(1, Math.round(value)) })} step={1} min={1} /><Toggle label="Promoção de mensalidade vigente" checked={state.amazonProfessionalPromo} onChange={(value) => update({ amazonProfessionalPromo: value })} help="Desativada por padrão; depende de elegibilidade." /></> : null}<Toggle label="Parcelamento sem juros" checked={state.amazonInterestFree} onChange={(value) => update({ amazonInterestFree: value })} help="1,5% em produtos a partir de R$ 40." /><label className="marketplace-field"><span>Modalidade logística</span><select value={state.amazonLogisticsMode} onChange={(event) => update({ amazonLogisticsMode: event.target.value as MarketplaceFormState["amazonLogisticsMode"] })}><option value="own">Envio próprio</option><option value="dba">DBA</option><option value="fba">FBA</option><option value="fba-onsite">FBA Onsite</option></select></label><NumberField label="Custo logístico informado" prefix="R$" value={centsToReais(state.manualShippingCents)} onChange={(value) => setMoney("manualShippingCents", value)} /></div> : null}
      {state.marketplace === "magalu" ? <div className="marketplace-fields"><Toggle label="Promoção de novo seller (9,9%)" checked={state.magaluNewSeller} onChange={(value) => update({ magaluNewSeller: value, magaluPas: value ? "none" : state.magaluPas })} help="3 meses ou R$ 100 mil em vendas." />{state.magaluNewSeller ? <><Toggle label="Elegibilidade da promoção confirmada" checked={state.magaluNewSellerEligible} onChange={(value) => update({ magaluNewSellerEligible: value })} /><label className="marketplace-field"><span>Data de início da promoção</span><input type="date" value={state.magaluPromotionStart} onChange={(event) => update({ magaluPromotionStart: event.target.value })} /></label><NumberField label="Faturamento já consumido" prefix="R$" value={centsToReais(state.magaluPromotionRevenueCents)} onChange={(value) => setMoney("magaluPromotionRevenueCents", value)} /></> : null}<label className="marketplace-field"><span>Cenário PAS</span><select value={state.magaluPas} onChange={(event) => { const value = event.target.value as MarketplaceFormState["magaluPas"]; update({ magaluPas: value, magaluNewSeller: value === "none" ? state.magaluNewSeller : false }); }}><option value="none">Não utilizar PAS</option><option value="anticipated">Repasse antecipado — 13%</option><option value="installments">Repasse parcelado — 11%</option></select></label>{state.magaluPas === "none" ? <NumberField label="Comissão padrão do contrato (fallback)" suffix="%" value={state.commissionBps / 100} onChange={(value) => setBps("commissionBps", value)} step={0.1} /> : null}{state.magaluPas !== "none" ? <Toggle label="Elegibilidade PAS confirmada" checked={state.magaluPasEligible} onChange={(value) => update({ magaluPasEligible: value })} /> : null}<NumberField label="Custo fixo por pedido" prefix="R$" value={centsToReais(state.fixedFeeCents)} onChange={(value) => setMoney("fixedFeeCents", value)} /><label className="marketplace-field"><span>Modalidade logística</span><select value={state.magaluLogisticsMode} onChange={(event) => update({ magaluLogisticsMode: event.target.value as MarketplaceFormState["magaluLogisticsMode"] })}><option value="magalu-entregas">Magalu Entregas</option><option value="own">Logística própria</option><option value="fulfillment">Fulfillment</option></select></label><NumberField label="Custo logístico informado" prefix="R$" value={centsToReais(state.manualShippingCents)} onChange={(value) => setMoney("manualShippingCents", value)} /></div> : null}
      {state.marketplace === "personalizado" ? <div className="marketplace-fields"><label className="marketplace-field marketplace-field-wide"><span>Nome do canal</span><input type="text" value={state.customName} onChange={(event) => update({ customName: event.target.value.slice(0, 80) })} /></label><NumberField label="Comissão do canal" suffix="%" value={state.commissionBps / 100} onChange={(value) => setBps("commissionBps", value)} step={0.1} /><NumberField label="Comissão mínima" prefix="R$" value={centsToReais(state.commissionMinimumCents)} onChange={(value) => setMoney("commissionMinimumCents", value)} /><NumberField label="Teto da comissão" prefix="R$" value={centsToReais(state.commissionCapCents)} onChange={(value) => setMoney("commissionCapCents", value)} /><NumberField label="Tarifa fixa por item" prefix="R$" value={centsToReais(state.fixedFeeCents)} onChange={(value) => setMoney("fixedFeeCents", value)} /><NumberField label="Tarifa fixa por pedido" prefix="R$" value={centsToReais(state.fixedOrderFeeCents)} onChange={(value) => setMoney("fixedOrderFeeCents", value)} /><NumberField label="Tarifa percentual adicional" suffix="%" value={state.additionalFeeBps / 100} onChange={(value) => setBps("additionalFeeBps", value)} step={0.1} /><NumberField label="Custo operacional" prefix="R$" value={centsToReais(state.operationalFeeCents)} onChange={(value) => setMoney("operationalFeeCents", value)} /><NumberField label="Logística informada" prefix="R$" value={centsToReais(state.manualShippingCents)} onChange={(value) => setMoney("manualShippingCents", value)} /><Toggle label="Usar faixa personalizada" checked={state.customTierEnabled} onChange={(value) => update({ customTierEnabled: value })} help="A faixa substitui a comissão e a tarifa por item acima." />{state.customTierEnabled ? <><NumberField label="Ponto de mudança da faixa" prefix="R$" value={centsToReais(state.customTierThresholdCents)} onChange={(value) => setMoney("customTierThresholdCents", value)} /><NumberField label="Comissão abaixo da faixa" suffix="%" value={state.customTierBelowBps / 100} onChange={(value) => setBps("customTierBelowBps", value)} step={0.1} /><NumberField label="Tarifa por item abaixo" prefix="R$" value={centsToReais(state.customTierBelowFixedCents)} onChange={(value) => setMoney("customTierBelowFixedCents", value)} /><NumberField label="Comissão na faixa ou acima" suffix="%" value={state.customTierAboveBps / 100} onChange={(value) => setBps("customTierAboveBps", value)} step={0.1} /><NumberField label="Tarifa por item na faixa ou acima" prefix="R$" value={centsToReais(state.customTierAboveFixedCents)} onChange={(value) => setMoney("customTierAboveFixedCents", value)} /></> : null}</div> : null}
      <div className="marketplace-rule-footer"><Info size={16} /><span>Os cálculos usam centavos inteiros e arredondamento comercial meio para cima.</span><ArrowRight size={16} /></div>
    </div>
  );
}
