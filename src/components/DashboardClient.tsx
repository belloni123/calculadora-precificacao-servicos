"use client";

import {
  Calculator,
  ClipboardList,
  LogOut,
  Package,
  Plus,
  Save,
  Search,
  Target,
  Trash2,
  UserCog,
  WalletCards
} from "lucide-react";
import { useMemo, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { SupportButton } from "@/components/SupportButton";
import { ThemeToggle } from "@/components/ThemeToggle";

type StockItem = {
  id: string;
  sku: string | null;
  name: string;
  purchaseUnit: Unit;
  packageQuantity: number;
  packagePrice: number;
};

type Unit = "L" | "ml" | "kg" | "g" | "m" | "cm" | "un";

type VariableLine = {
  id: string;
  label: string;
  pct: number;
};

type CostCategory =
  | "mao_obra_propria"
  | "mao_obra_terceirizada"
  | "almoxarifado"
  | "material"
  | "ferramenta"
  | "deslocamento"
  | "fixo_rateado"
  | "outro";

type CostLine = {
  id: string;
  category: CostCategory;
  description: string;
  mode: "valor" | "horas";
  hours: number;
  hourlyRate: number;
  value: number;
  stockItemId?: string;
  quantityUsed?: number;
};

type DashboardClientProps = {
  user: {
    name: string;
    email: string;
    tenantName: string;
    accessEndsAt: string | null;
    isAdmin?: boolean;
  };
  initialStock: StockItem[];
  supportWhatsapp?: string;
  canManageStock?: boolean;
};

const unitMap: Record<Unit, { base: Unit; factor: number; label: string }> = {
  L: { base: "ml", factor: 1000, label: "L" },
  ml: { base: "ml", factor: 1, label: "ml" },
  kg: { base: "g", factor: 1000, label: "kg" },
  g: { base: "g", factor: 1, label: "g" },
  m: { base: "cm", factor: 100, label: "m" },
  cm: { base: "cm", factor: 1, label: "cm" },
  un: { base: "un", factor: 1, label: "un" }
};

const categories: { value: CostCategory; label: string }[] = [
  { value: "mao_obra_propria", label: "Mão de obra própria" },
  { value: "mao_obra_terceirizada", label: "Mão de obra terceirizada" },
  { value: "almoxarifado", label: "Material do almoxarifado" },
  { value: "material", label: "Material avulso" },
  { value: "ferramenta", label: "Ferramenta/software" },
  { value: "deslocamento", label: "Deslocamento" },
  { value: "fixo_rateado", label: "Rateio de fixos" },
  { value: "outro", label: "Outro" }
];

const uid = () => Math.random().toString(36).slice(2, 10);

const currency = (value: number) =>
  (Number.isFinite(value) ? value : 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const pct = (value: number) => `${(Math.round(value * 10) / 10).toLocaleString("pt-BR")}%`;

function stockUnitCost(item: StockItem) {
  const unit = unitMap[item.purchaseUnit] || unitMap.un;
  const baseQuantity = Number(item.packageQuantity || 0) * unit.factor;
  if (!baseQuantity) return 0;
  return Number(item.packagePrice || 0) / baseQuantity;
}

function stockBaseUnit(item: StockItem) {
  return (unitMap[item.purchaseUnit] || unitMap.un).base;
}

function costLineValue(line: CostLine, stock: StockItem[]) {
  if (line.category === "almoxarifado") {
    const item = stock.find((stockItem) => stockItem.id === line.stockItemId);
    if (!item) return 0;
    return Number(line.quantityUsed || 0) * stockUnitCost(item);
  }
  return line.mode === "horas" ? Number(line.hours || 0) * Number(line.hourlyRate || 0) : Number(line.value || 0);
}

export function DashboardClient({ user, initialStock, supportWhatsapp, canManageStock = true }: DashboardClientProps) {
  const [tab, setTab] = useState<"calc" | "stock">("calc");
  const [margin, setMargin] = useState(30);
  const [targetOpen, setTargetOpen] = useState(false);
  const [targetPrice, setTargetPrice] = useState(0);
  const [stock, setStock] = useState<StockItem[]>(initialStock);
  const [stockSearch, setStockSearch] = useState("");
  const [savingStockId, setSavingStockId] = useState<string | null>(null);
  const [variables, setVariables] = useState<VariableLine[]>([
    { id: uid(), label: "Impostos (Simples/ISS)", pct: 8 },
    { id: uid(), label: "Taxa de gateway/cartão", pct: 3.5 },
    { id: uid(), label: "Comissão de vendas", pct: 0 }
  ]);
  const [costs, setCosts] = useState<CostLine[]>([
    {
      id: uid(),
      category: "mao_obra_propria",
      description: "Gestão e execução",
      mode: "horas",
      hours: 20,
      hourlyRate: 80,
      value: 1600
    },
    {
      id: uid(),
      category: "mao_obra_terceirizada",
      description: "Auxiliar ou freelancer",
      mode: "valor",
      hours: 0,
      hourlyRate: 0,
      value: 600
    },
    {
      id: uid(),
      category: "ferramenta",
      description: "Softwares e assinaturas",
      mode: "valor",
      hours: 0,
      hourlyRate: 0,
      value: 150
    }
  ]);

  const math = useMemo(() => {
    const variablePct = variables.reduce((sum, variable) => sum + Number(variable.pct || 0), 0);
    const totalCost = costs.reduce((sum, cost) => sum + costLineValue(cost, stock), 0);
    const denominator = 1 - (margin + variablePct) / 100;
    const invalid = denominator <= 0;
    const price = invalid ? 0 : totalCost / denominator;
    const profit = price * (margin / 100);
    const variableAmount = price * (variablePct / 100);
    const costPct = price ? (totalCost / price) * 100 : 0;
    const targetBudget = targetPrice * (1 - variablePct / 100);
    const targetBalance = targetBudget - totalCost;
    const realMargin = targetPrice > 0 ? (1 - variablePct / 100 - totalCost / targetPrice) * 100 : 0;

    return {
      variablePct,
      totalCost,
      denominator,
      invalid,
      price,
      profit,
      variableAmount,
      costPct,
      targetBudget,
      targetBalance,
      realMargin
    };
  }, [costs, margin, stock, targetPrice, variables]);

  const visibleStock = stock.filter((item) => {
    const term = stockSearch.trim().toLowerCase();
    if (!term) return true;
    return `${item.sku || ""} ${item.name}`.toLowerCase().includes(term);
  });

  function updateVariable(id: string, patch: Partial<VariableLine>) {
    setVariables((current) => current.map((variable) => (variable.id === id ? { ...variable, ...patch } : variable)));
  }

  function updateCost(id: string, patch: Partial<CostLine>) {
    setCosts((current) =>
      current.map((cost) => {
        if (cost.id !== id) return cost;
        const next = { ...cost, ...patch };
        if (patch.category === "almoxarifado" && !next.stockItemId && stock[0]) {
          next.stockItemId = stock[0].id;
          next.quantityUsed = 0;
        }
        return next;
      })
    );
  }

  function updateStockDraft(id: string, patch: Partial<StockItem>) {
    setStock((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function saveStock(item: StockItem) {
    if (!canManageStock) return;
    setSavingStockId(item.id);
    const isNew = item.id.startsWith("tmp-");
    const response = await fetch(isNew ? "/api/stock" : `/api/stock/${item.id}`, {
      method: isNew ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sku: item.sku || "",
        name: item.name || "Material",
        purchaseUnit: item.purchaseUnit,
        packageQuantity: Number(item.packageQuantity || 1),
        packagePrice: Number(item.packagePrice || 0)
      })
    });
    const data = await response.json().catch(() => ({}));
    setSavingStockId(null);
    if (!response.ok || !data.item) return;
    setStock((current) => current.map((currentItem) => (currentItem.id === item.id ? data.item : currentItem)));
  }

  async function deleteStock(item: StockItem) {
    if (!canManageStock) return;
    if (item.id.startsWith("tmp-")) {
      setStock((current) => current.filter((currentItem) => currentItem.id !== item.id));
      return;
    }
    await fetch(`/api/stock/${item.id}`, { method: "DELETE" });
    setStock((current) => current.filter((currentItem) => currentItem.id !== item.id));
    setCosts((current) => current.filter((cost) => cost.stockItemId !== item.id));
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="header-brand">
          <BrandLogo />
          <span className="subtle-text">
            {user.tenantName} {user.accessEndsAt ? `· acesso até ${new Date(user.accessEndsAt).toLocaleDateString("pt-BR")}` : ""}
          </span>
        </div>
        <div className="header-actions">
          {user.isAdmin ? (
            <a className="btn ghost" href="/admin">
              <UserCog size={17} />
              Admin
            </a>
          ) : null}
          <ThemeToggle />
          <button className="icon-btn" type="button" onClick={logout} aria-label="Sair">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="Navegação principal">
        <button className={tab === "calc" ? "active" : ""} onClick={() => setTab("calc")} type="button">
          <Calculator size={18} />
          Precificação
        </button>
        <button className={tab === "stock" ? "active" : ""} onClick={() => setTab("stock")} type="button">
          <Package size={18} />
          Almoxarifado
          <span>{stock.length}</span>
        </button>
      </nav>

      {tab === "calc" ? (
        <section className="workspace-grid animate-in">
          <div className="stack">
            <section className="panel">
              <PanelTitle icon={<Target size={18} />} step="1" title="Margem de lucro desejada" />
              <div className="range-row">
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={1}
                  value={margin}
                  onChange={(event) => setMargin(Number(event.target.value))}
                />
                <strong>{pct(margin)}</strong>
              </div>
            </section>

            <section className="panel">
              <PanelTitle icon={<WalletCards size={18} />} step="2" title="Variáveis sobre o preço" />
              <div className="line-stack">
                {variables.map((variable) => (
                  <div className="variable-row" key={variable.id}>
                    <input value={variable.label} onChange={(event) => updateVariable(variable.id, { label: event.target.value })} />
                    <div className="percent-input">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={variable.pct}
                        onChange={(event) => updateVariable(variable.id, { pct: Number(event.target.value) })}
                      />
                      <span>%</span>
                    </div>
                    <button
                      className="icon-btn subtle"
                      type="button"
                      aria-label="Remover variável"
                      onClick={() => setVariables((current) => current.filter((item) => item.id !== variable.id))}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="panel-footer">
                <button className="btn ghost" type="button" onClick={() => setVariables((current) => [...current, { id: uid(), label: "Nova variável", pct: 0 }])}>
                  <Plus size={17} />
                  Adicionar variável
                </button>
                <span>Margem + variáveis: {pct(margin + math.variablePct)}</span>
              </div>
            </section>

            <section className="panel">
              <PanelTitle icon={<ClipboardList size={18} />} step="3" title="Custos diretos do serviço" />
              <div className="cost-table">
                {costs.map((cost) => {
                  const item = stock.find((stockItem) => stockItem.id === cost.stockItemId);
                  return (
                    <div className="cost-row" key={cost.id}>
                      <select value={cost.category} onChange={(event) => updateCost(cost.id, { category: event.target.value as CostCategory })}>
                        {categories.map((category) => (
                          <option key={category.value} value={category.value}>
                            {category.label}
                          </option>
                        ))}
                      </select>

                      {cost.category === "almoxarifado" ? (
                        <select
                          value={cost.stockItemId || stock[0]?.id || ""}
                          onChange={(event) => updateCost(cost.id, { stockItemId: event.target.value })}
                        >
                          {stock.length ? (
                            stock.map((stockItem) => (
                              <option key={stockItem.id} value={stockItem.id}>
                                {stockItem.name}
                              </option>
                            ))
                          ) : (
                            <option value="">Cadastre um material</option>
                          )}
                        </select>
                      ) : (
                        <input
                          value={cost.description}
                          placeholder="Descrição"
                          onChange={(event) => updateCost(cost.id, { description: event.target.value })}
                        />
                      )}

                      {cost.category === "almoxarifado" ? (
                        <div className="unit-input">
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={cost.quantityUsed || 0}
                            onChange={(event) => updateCost(cost.id, { quantityUsed: Number(event.target.value) })}
                          />
                          <span>{item ? stockBaseUnit(item) : "un"}</span>
                        </div>
                      ) : (
                        <div className="mode-switch">
                          <button className={cost.mode === "valor" ? "active" : ""} type="button" onClick={() => updateCost(cost.id, { mode: "valor" })}>
                            R$
                          </button>
                          <button className={cost.mode === "horas" ? "active" : ""} type="button" onClick={() => updateCost(cost.id, { mode: "horas" })}>
                            h x R$
                          </button>
                        </div>
                      )}

                      {cost.category === "almoxarifado" ? (
                        <strong className="money-cell">{currency(costLineValue(cost, stock))}</strong>
                      ) : cost.mode === "valor" ? (
                        <input
                          className="money-input"
                          type="number"
                          min={0}
                          step={1}
                          value={cost.value}
                          onChange={(event) => updateCost(cost.id, { value: Number(event.target.value) })}
                        />
                      ) : (
                        <div className="hours-inputs">
                          <input type="number" min={0} step={0.5} value={cost.hours} onChange={(event) => updateCost(cost.id, { hours: Number(event.target.value) })} />
                          <span>x</span>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={cost.hourlyRate}
                            onChange={(event) => updateCost(cost.id, { hourlyRate: Number(event.target.value) })}
                          />
                        </div>
                      )}

                      <button
                        className="icon-btn subtle"
                        type="button"
                        aria-label="Remover custo"
                        onClick={() => setCosts((current) => current.filter((itemCost) => itemCost.id !== cost.id))}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="panel-footer start">
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() =>
                    setCosts((current) => [
                      ...current,
                      { id: uid(), category: "outro", description: "", mode: "valor", hours: 0, hourlyRate: 0, value: 0 }
                    ])
                  }
                >
                  <Plus size={17} />
                  Adicionar custo
                </button>
                <button
                  className="btn ghost accent"
                  type="button"
                  onClick={() => {
                    if (!stock.length) {
                      setTab("stock");
                      return;
                    }
                    setCosts((current) => [
                      ...current,
                      {
                        id: uid(),
                        category: "almoxarifado",
                        description: "",
                        mode: "valor",
                        hours: 0,
                        hourlyRate: 0,
                        value: 0,
                        stockItemId: stock[0].id,
                        quantityUsed: 0
                      }
                    ]);
                  }}
                >
                  <Package size={17} />
                  Adicionar material
                </button>
              </div>
            </section>
          </div>

          <aside className="result-rail">
            {math.invalid ? (
              <div className="alert danger">Margem + variáveis somam {pct(margin + math.variablePct)}. Reduza algum percentual para calcular.</div>
            ) : null}

            <section className="result-card">
              <span>Preço sugerido</span>
              <strong>{math.invalid ? "--" : currency(math.price)}</strong>
              <p>
                Custo direto {currency(math.totalCost)} dividido por {pct(Math.max(math.denominator * 100, 0))} de espaço disponível.
              </p>
              <div className="bar">
                <i style={{ width: `${Math.min(math.costPct, 100)}%` }} />
                <b style={{ width: `${Math.min(math.variablePct, 100)}%` }} />
                <em style={{ width: `${Math.min(margin, 100)}%` }} />
              </div>
              <dl className="breakdown">
                <div>
                  <dt>Custos</dt>
                  <dd>{currency(math.totalCost)}</dd>
                </div>
                <div>
                  <dt>Variáveis</dt>
                  <dd>
                    {currency(math.variableAmount)} · {pct(math.variablePct)}
                  </dd>
                </div>
                <div>
                  <dt>Lucro</dt>
                  <dd>
                    {currency(math.profit)} · {pct(margin)}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="panel compact">
              <button className="target-toggle" type="button" onClick={() => setTargetOpen((value) => !value)}>
                <span>Preço-alvo</span>
                <Target size={18} />
              </button>
              {targetOpen ? (
                <div className="target-body">
                  <input
                    className="large-input"
                    type="number"
                    min={0}
                    placeholder="Valor negociado"
                    value={targetPrice || ""}
                    onChange={(event) => setTargetPrice(Number(event.target.value))}
                  />
                  <dl className="breakdown">
                    <div>
                      <dt>Disponível para custos</dt>
                      <dd>{currency(math.targetBudget)}</dd>
                    </div>
                    <div>
                      <dt>Saldo</dt>
                      <dd className={math.targetBalance >= 0 ? "positive" : "negative"}>{currency(math.targetBalance)}</dd>
                    </div>
                    <div>
                      <dt>Margem real</dt>
                      <dd className={math.realMargin >= margin ? "positive" : "negative"}>{pct(math.realMargin)}</dd>
                    </div>
                  </dl>
                </div>
              ) : null}
            </section>
          </aside>
        </section>
      ) : (
        <section className="panel animate-in">
          <div className="stock-headline">
            <PanelTitle icon={<Package size={18} />} title="Almoxarifado" />
            <div className="search-box">
              <Search size={17} />
              <input value={stockSearch} onChange={(event) => setStockSearch(event.target.value)} placeholder="Buscar por nome ou código" />
            </div>
          </div>
          <div className="stock-grid">
            {canManageStock
              ? visibleStock.map((item) => {
                  const unitCost = stockUnitCost(item);
                  return (
                    <div className="stock-row" key={item.id}>
                      <input value={item.sku || ""} placeholder="Código" onChange={(event) => updateStockDraft(item.id, { sku: event.target.value })} />
                      <input value={item.name} placeholder="Descrição" onChange={(event) => updateStockDraft(item.id, { name: event.target.value })} />
                      <select value={item.purchaseUnit} onChange={(event) => updateStockDraft(item.id, { purchaseUnit: event.target.value as Unit })}>
                        {(Object.keys(unitMap) as Unit[]).map((unit) => (
                          <option key={unit} value={unit}>
                            {unitMap[unit].label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        value={item.packageQuantity}
                        onChange={(event) => updateStockDraft(item.id, { packageQuantity: Number(event.target.value) })}
                      />
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        value={item.packagePrice}
                        onChange={(event) => updateStockDraft(item.id, { packagePrice: Number(event.target.value) })}
                      />
                      <strong>
                        {currency(unitCost)}/{stockBaseUnit(item)}
                      </strong>
                      <button className="icon-btn" type="button" onClick={() => saveStock(item)} aria-label="Salvar material">
                        {savingStockId === item.id ? <span className="mini-loader" /> : <Save size={16} />}
                      </button>
                      <button className="icon-btn subtle" type="button" onClick={() => deleteStock(item)} aria-label="Excluir material">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })
              : null}
          </div>
          {!canManageStock ? <div className="empty-state">Almoxarifado disponível para contas de clientes.</div> : null}
          {canManageStock && !visibleStock.length ? <div className="empty-state">Nenhum material encontrado.</div> : null}
          <div className="panel-footer start">
            <button
              className="btn primary"
              type="button"
              disabled={!canManageStock}
              onClick={() =>
                setStock((current) => [
                  ...current,
                  { id: `tmp-${uid()}`, sku: "", name: "", purchaseUnit: "un", packageQuantity: 1, packagePrice: 0 }
                ])
              }
            >
              <Plus size={17} />
              Cadastrar material
            </button>
          </div>
        </section>
      )}

      <SupportButton phone={supportWhatsapp} />
    </main>
  );
}

function PanelTitle({ icon, step, title }: { icon: React.ReactNode; step?: string; title: string }) {
  return (
    <div className="panel-title">
      {step ? <span>{step}</span> : icon}
      <h2>{title}</h2>
    </div>
  );
}
