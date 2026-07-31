"use client";

import {
  AlertCircle,
  BookOpen,
  Calculator,
  CheckCircle2,
  CirclePlay,
  ClipboardList,
  FileSpreadsheet,
  LogOut,
  Package,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Target,
  Trash2,
  Upload,
  UserCog,
  WalletCards,
  X
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { FinancialGuideModal } from "@/components/FinancialGuideModal";
import { SupportButton } from "@/components/SupportButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TutorialModal, TutorialPromptModal } from "@/components/TutorialModal";
import { formatStoredDate } from "@/lib/date-format";
import { youtubeVideoId } from "@/lib/youtube";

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

type ImportField = "sku" | "name" | "unit" | "quantity" | "price";

type ImportMapping = Record<ImportField, string>;

type SpreadsheetCell = string | number | boolean | Date | null;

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
  tutorialUrl?: string;
  tutorialPromptSeenAt?: string | null;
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

const blankVariables = (): VariableLine[] => [
  { id: uid(), label: "Impostos", pct: 0 },
  { id: uid(), label: "Taxas de pagamento", pct: 0 },
  { id: uid(), label: "Comissão de vendas", pct: 0 }
];

const blankCosts = (): CostLine[] => [
  {
    id: uid(),
    category: "mao_obra_propria",
    description: "Gestão e execução",
    mode: "horas",
    hours: 0,
    hourlyRate: 0,
    value: 0
  },
  {
    id: uid(),
    category: "mao_obra_terceirizada",
    description: "Auxiliar ou freelancer",
    mode: "valor",
    hours: 0,
    hourlyRate: 0,
    value: 0
  },
  {
    id: uid(),
    category: "ferramenta",
    description: "Softwares e assinaturas",
    mode: "valor",
    hours: 0,
    hourlyRate: 0,
    value: 0
  }
];

const exampleVariables = (): VariableLine[] => [
  { id: uid(), label: "Impostos (exemplo)", pct: 8 },
  { id: uid(), label: "Taxa de pagamento (exemplo)", pct: 3.5 },
  { id: uid(), label: "Comissão de vendas", pct: 0 }
];

const exampleCosts = (): CostLine[] => [
  {
    id: uid(),
    category: "mao_obra_propria",
    description: "Gestão e execução",
    mode: "horas",
    hours: 20,
    hourlyRate: 80,
    value: 0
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
];

const emptyImportMapping = (): ImportMapping => ({
  sku: "",
  name: "",
  unit: "",
  quantity: "",
  price: ""
});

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

function normalizeHeader(value: SpreadsheetCell) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function suggestImportMapping(headers: SpreadsheetCell[]): ImportMapping {
  const aliases: Record<ImportField, string[]> = {
    sku: ["sku", "codigo", "cod", "referencia"],
    name: ["nome", "produto", "descricao", "material", "item"],
    unit: ["unidade", "unidade de compra", "medida", "unit"],
    quantity: ["quantidade", "qtd", "quantidade pacote", "conteudo", "embalagem"],
    price: ["preco", "preco de compra", "valor", "valor pago", "custo", "preco pacote"]
  };
  const normalized = headers.map(normalizeHeader);
  const mapping = emptyImportMapping();

  (Object.keys(aliases) as ImportField[]).forEach((field) => {
    const exact = normalized.findIndex((header) => aliases[field].includes(header));
    const partial = normalized.findIndex((header) => aliases[field].some((alias) => header.includes(alias)));
    const index = exact >= 0 ? exact : partial;
    if (index >= 0) mapping[field] = String(index);
  });

  return mapping;
}

function parseSpreadsheetNumber(value: SpreadsheetCell) {
  if (typeof value === "number") return value;
  const text = String(value ?? "")
    .trim()
    .replace(/\s/g, "")
    .replace(/^R\$/i, "");
  if (!text) return Number.NaN;

  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");
  const normalized =
    lastComma > lastDot ? text.replace(/\./g, "").replace(",", ".") : lastDot > lastComma ? text.replace(/,/g, "") : text;
  return Number(normalized);
}

function parseSpreadsheetUnit(value: SpreadsheetCell): Unit | null {
  const unit = normalizeHeader(value);
  const aliases: Record<Unit, string[]> = {
    L: ["l", "litro", "litros"],
    ml: ["ml", "mililitro", "mililitros"],
    kg: ["kg", "quilo", "quilos", "quilograma", "quilogramas"],
    g: ["g", "grama", "gramas"],
    m: ["m", "metro", "metros"],
    cm: ["cm", "centimetro", "centimetros"],
    un: ["un", "und", "unidade", "unidades", "unitario"]
  };

  return (Object.keys(aliases) as Unit[]).find((candidate) => aliases[candidate].includes(unit)) || null;
}

export function DashboardClient({
  user,
  initialStock,
  supportWhatsapp,
  tutorialUrl = "",
  tutorialPromptSeenAt,
  canManageStock = true
}: DashboardClientProps) {
  const [tab, setTab] = useState<"calc" | "stock">("calc");
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const hasTutorial = Boolean(youtubeVideoId(tutorialUrl));
  const [tutorialPromptOpen, setTutorialPromptOpen] = useState(hasTutorial && !tutorialPromptSeenAt);
  const [margin, setMargin] = useState(0);
  const [targetOpen, setTargetOpen] = useState(false);
  const [targetPrice, setTargetPrice] = useState(0);
  const [exampleActive, setExampleActive] = useState(false);
  const [stock, setStock] = useState<StockItem[]>(initialStock);
  const [stockSearch, setStockSearch] = useState("");
  const [savingStockId, setSavingStockId] = useState<string | null>(null);
  const [variables, setVariables] = useState<VariableLine[]>(blankVariables);
  const [costs, setCosts] = useState<CostLine[]>(blankCosts);
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importHeaders, setImportHeaders] = useState<SpreadsheetCell[]>([]);
  const [importRows, setImportRows] = useState<SpreadsheetCell[][]>([]);
  const [importMapping, setImportMapping] = useState<ImportMapping>(emptyImportMapping);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<{ text: string; tone: "success" | "danger" } | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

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
  const hasPricingData = math.totalCost > 0;

  const importPreview = useMemo(() => {
    const existingSkus = new Set(stock.map((item) => item.sku?.trim().toLowerCase()).filter(Boolean));
    const fileSkus = new Set<string>();

    return importRows.map((row, index) => {
      const cell = (field: ImportField) => (importMapping[field] === "" ? null : row[Number(importMapping[field])] ?? null);
      const name = String(cell("name") ?? "").trim();
      const unit = parseSpreadsheetUnit(cell("unit"));
      const quantity = parseSpreadsheetNumber(cell("quantity"));
      const price = parseSpreadsheetNumber(cell("price"));
      const sku = String(cell("sku") ?? "").trim();
      const errors: string[] = [];

      if (!name) errors.push("nome");
      if (!unit) errors.push("unidade");
      if (!Number.isFinite(quantity) || quantity <= 0) errors.push("quantidade");
      if (!Number.isFinite(price) || price < 0) errors.push("preço");
      if (sku) {
        const normalizedSku = sku.toLowerCase();
        if (existingSkus.has(normalizedSku)) errors.push("código já cadastrado");
        if (fileSkus.has(normalizedSku)) errors.push("código repetido");
        fileSkus.add(normalizedSku);
      }

      return {
        rowNumber: index + 2,
        sku,
        name,
        purchaseUnit: unit,
        packageQuantity: quantity,
        packagePrice: price,
        errors
      };
    });
  }, [importMapping, importRows, stock]);
  const validImportItems = importPreview.filter(
    (item): item is typeof item & { purchaseUnit: Unit } => item.errors.length === 0 && Boolean(item.purchaseUnit)
  );
  const invalidImportCount = importPreview.length - validImportItems.length;

  const visibleStock = stock.filter((item) => {
    const term = stockSearch.trim().toLowerCase();
    if (!term) return true;
    return `${item.sku || ""} ${item.name}`.toLowerCase().includes(term);
  });

  function updateVariable(id: string, patch: Partial<VariableLine>) {
    setExampleActive(false);
    setVariables((current) => current.map((variable) => (variable.id === id ? { ...variable, ...patch } : variable)));
  }

  function updateCost(id: string, patch: Partial<CostLine>) {
    setExampleActive(false);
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

  function resetCalculator() {
    setMargin(0);
    setVariables(blankVariables());
    setCosts(blankCosts());
    setTargetPrice(0);
    setTargetOpen(false);
    setExampleActive(false);
  }

  function loadExample() {
    setMargin(30);
    setVariables(exampleVariables());
    setCosts(exampleCosts());
    setTargetPrice(0);
    setTargetOpen(false);
    setExampleActive(true);
  }

  function resetImporter() {
    setImportFileName("");
    setImportHeaders([]);
    setImportRows([]);
    setImportMapping(emptyImportMapping());
    setImportMessage(null);
    if (importInputRef.current) importInputRef.current.value = "";
  }

  async function readSpreadsheet(file: File) {
    resetImporter();
    setImportOpen(true);

    if (file.size > 5 * 1024 * 1024) {
      setImportMessage({ text: "O arquivo deve ter no máximo 5 MB.", tone: "danger" });
      return;
    }

    try {
      let rows: SpreadsheetCell[][];
      const extension = file.name.split(".").pop()?.toLowerCase();

      if (extension === "csv") {
        const { default: Papa } = await import("papaparse");
        const parsed = Papa.parse<SpreadsheetCell[]>(await file.text(), { skipEmptyLines: "greedy" });
        if (parsed.errors.length) throw new Error(parsed.errors[0]?.message || "CSV inválido");
        rows = parsed.data;
      } else if (extension === "xlsx") {
        const { default: readXlsxFile } = await import("read-excel-file/browser");
        rows = (await readXlsxFile(file)) as unknown as SpreadsheetCell[][];
      } else {
        throw new Error("Formato não suportado");
      }

      const populatedRows = rows.filter((row) => row.some((cell) => String(cell ?? "").trim()));
      if (populatedRows.length < 2) throw new Error("A planilha precisa ter cabeçalho e pelo menos um produto");
      if (populatedRows.length > 501) throw new Error("Importe no máximo 500 produtos por arquivo");

      const headers = populatedRows[0].map((header, index) => String(header ?? "").trim() || `Coluna ${index + 1}`);
      setImportFileName(file.name);
      setImportHeaders(headers);
      setImportRows(populatedRows.slice(1));
      setImportMapping(suggestImportMapping(headers));
    } catch (error) {
      setImportMessage({
        text: error instanceof Error ? error.message : "Não foi possível ler a planilha.",
        tone: "danger"
      });
    }
  }

  async function importStockItems() {
    if (!validImportItems.length || importing) return;
    setImporting(true);
    setImportMessage(null);

    const response = await fetch("/api/stock/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: validImportItems.map((item) => ({
          sku: item.sku,
          name: item.name,
          purchaseUnit: item.purchaseUnit,
          packageQuantity: item.packageQuantity,
          packagePrice: item.packagePrice
        }))
      })
    });
    const data = await response.json().catch(() => ({}));
    setImporting(false);

    if (!response.ok || !Array.isArray(data.items)) {
      setImportMessage({ text: data.error || "Não foi possível importar os produtos.", tone: "danger" });
      return;
    }

    setStock((current) => [...current.filter((item) => !item.id.startsWith("tmp-")), ...data.items]);
    setImportMessage({
      text: `${data.items.length} ${data.items.length === 1 ? "produto importado" : "produtos importados"} com sucesso.`,
      tone: "success"
    });
    setImportFileName("");
    setImportHeaders([]);
    setImportRows([]);
    setImportMapping(emptyImportMapping());
    if (importInputRef.current) importInputRef.current.value = "";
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

  async function answerTutorialPrompt(watch: boolean) {
    setTutorialPromptOpen(false);
    await fetch("/api/user/tutorial-prompt", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seen: true })
    }).catch(() => null);
    if (watch) setTutorialOpen(true);
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="header-brand">
          <BrandLogo />
          <span className="subtle-text">
            {user.tenantName} {user.accessEndsAt ? `· acesso até ${formatStoredDate(user.accessEndsAt)}` : ""}
          </span>
        </div>
        <div className="header-actions">
          <button className="btn ghost resource-btn" type="button" onClick={() => setGuideOpen(true)}>
            <BookOpen size={17} />
            Guia Financeiro
          </button>
          {hasTutorial ? (
            <button className="btn ghost resource-btn" type="button" onClick={() => setTutorialOpen(true)}>
              <CirclePlay size={17} />
              Assista ao Tutorial
            </button>
          ) : null}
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
        <div className="calculator-view animate-in">
          <div className="calculator-toolbar">
            <div>
              <strong>{exampleActive ? "Exemplo demonstrativo ativo" : "Novo cálculo"}</strong>
              <span>{exampleActive ? "Substitua todos os valores pelos dados do seu negócio." : "Os campos começam zerados para não influenciar sua precificação."}</span>
            </div>
            <div className="calculator-toolbar-actions">
              <button className="btn ghost" type="button" onClick={loadExample}>
                <Sparkles size={17} />
                Carregar exemplo
              </button>
              <button className="btn ghost" type="button" onClick={resetCalculator}>
                <RotateCcw size={17} />
                Limpar cálculo
              </button>
            </div>
          </div>

          <section className="workspace-grid">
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
                  onChange={(event) => {
                    setExampleActive(false);
                    setMargin(Number(event.target.value));
                  }}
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
                      onClick={() => {
                        setExampleActive(false);
                        setVariables((current) => current.filter((item) => item.id !== variable.id));
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="panel-footer">
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() => {
                    setExampleActive(false);
                    setVariables((current) => [...current, { id: uid(), label: "Nova variável", pct: 0 }]);
                  }}
                >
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
                        onClick={() => {
                          setExampleActive(false);
                          setCosts((current) => current.filter((itemCost) => itemCost.id !== cost.id));
                        }}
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
                  onClick={() => {
                    setExampleActive(false);
                    setCosts((current) => [
                      ...current,
                      { id: uid(), category: "outro", description: "", mode: "valor", hours: 0, hourlyRate: 0, value: 0 }
                    ]);
                  }}
                >
                  <Plus size={17} />
                  Adicionar custo
                </button>
                <button
                  className="btn ghost accent"
                  type="button"
                  onClick={() => {
                    setExampleActive(false);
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
              <strong>{math.invalid || !hasPricingData ? "--" : currency(math.price)}</strong>
              <p>
                {hasPricingData
                  ? `Custo direto ${currency(math.totalCost)} dividido por ${pct(Math.max(math.denominator * 100, 0))} de espaço disponível.`
                  : "Preencha os custos do serviço para ver uma sugestão de preço."}
              </p>
              {hasPricingData ? (
                <>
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
                </>
              ) : null}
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
        </div>
      ) : (
        <section className="panel animate-in">
          <div className="stock-headline">
            <PanelTitle icon={<Package size={18} />} title="Almoxarifado" />
            <div className="stock-headline-actions">
              <div className="search-box">
                <Search size={17} />
                <input value={stockSearch} onChange={(event) => setStockSearch(event.target.value)} placeholder="Buscar por nome ou código" />
              </div>
              <button className="btn ghost" type="button" disabled={!canManageStock} onClick={() => setImportOpen((current) => !current)}>
                <FileSpreadsheet size={17} />
                Importar planilha
              </button>
            </div>
          </div>

          {importOpen ? (
            <section className="stock-importer" aria-label="Importação de planilha">
              <div className="stock-importer-header">
                <div>
                  <strong>Importar produtos em lote</strong>
                  <span>Use um arquivo XLSX ou CSV de até 5 MB e 500 produtos.</span>
                </div>
                <button
                  className="icon-btn subtle"
                  type="button"
                  aria-label="Fechar importação"
                  onClick={() => {
                    setImportOpen(false);
                    resetImporter();
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="import-upload">
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void readSpreadsheet(file);
                  }}
                />
                <button className="btn primary" type="button" onClick={() => importInputRef.current?.click()}>
                  <Upload size={17} />
                  Selecionar planilha
                </button>
                <span>{importFileName || "Nenhum arquivo selecionado"}</span>
              </div>

              {importMessage ? (
                <div className={`form-message ${importMessage.tone}`}>
                  {importMessage.tone === "success" ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
                  {importMessage.text}
                </div>
              ) : null}

              {importHeaders.length ? (
                <>
                  <div className="import-mapping">
                    {(
                      [
                        ["sku", "Código / SKU", false],
                        ["name", "Nome do produto", true],
                        ["unit", "Unidade de compra", true],
                        ["quantity", "Quantidade na embalagem", true],
                        ["price", "Preço da embalagem", true]
                      ] as [ImportField, string, boolean][]
                    ).map(([field, label, required]) => (
                      <label key={field}>
                        <span>
                          {label}
                          {required ? " *" : ""}
                        </span>
                        <select
                          value={importMapping[field]}
                          onChange={(event) =>
                            setImportMapping((current) => ({ ...current, [field]: event.target.value }))
                          }
                        >
                          <option value="">{field === "sku" ? "Não importar" : "Selecione uma coluna"}</option>
                          {importHeaders.map((header, index) => (
                            <option key={`${String(header)}-${index}`} value={index}>
                              {String(header)}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>

                  <div className="import-summary">
                    <span className="status-pill active">{validImportItems.length} válidos</span>
                    {invalidImportCount ? <span className="status-pill blocked">{invalidImportCount} com erro</span> : null}
                    <span>Confira a associação das colunas antes de importar.</span>
                  </div>

                  <div className="import-preview">
                    <table>
                      <thead>
                        <tr>
                          <th>Linha</th>
                          <th>Código</th>
                          <th>Produto</th>
                          <th>Unidade</th>
                          <th>Quantidade</th>
                          <th>Preço</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.slice(0, 8).map((item) => (
                          <tr key={item.rowNumber}>
                            <td>{item.rowNumber}</td>
                            <td>{item.sku || "—"}</td>
                            <td>{item.name || "—"}</td>
                            <td>{item.purchaseUnit || "—"}</td>
                            <td>{Number.isFinite(item.packageQuantity) ? item.packageQuantity : "—"}</td>
                            <td>{Number.isFinite(item.packagePrice) ? currency(item.packagePrice) : "—"}</td>
                            <td className={item.errors.length ? "negative" : "positive"}>
                              {item.errors.length ? `Revisar ${item.errors.join(", ")}` : "Pronto"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="panel-footer start">
                    <button
                      className="btn primary"
                      type="button"
                      disabled={!validImportItems.length || importing}
                      onClick={importStockItems}
                    >
                      {importing ? <span className="mini-loader" /> : <Upload size={17} />}
                      Importar {validImportItems.length || ""} produtos
                    </button>
                    {invalidImportCount ? <span>Linhas com erro serão ignoradas.</span> : null}
                  </div>
                </>
              ) : null}
            </section>
          ) : null}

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

      <FinancialGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      <TutorialModal open={tutorialOpen} url={tutorialUrl} onClose={() => setTutorialOpen(false)} />
      <TutorialPromptModal
        open={tutorialPromptOpen}
        onAccept={() => void answerTutorialPrompt(true)}
        onDecline={() => void answerTutorialPrompt(false)}
      />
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
