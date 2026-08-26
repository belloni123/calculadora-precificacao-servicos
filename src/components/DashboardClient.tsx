"use client";

import {
  AlertCircle,
  BadgePercent,
  BookOpen,
  CalendarDays,
  Calculator,
  CheckCircle2,
  CirclePlay,
  ClipboardList,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Loader2,
  LogOut,
  Package,
  Pencil,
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
import { MarketplaceLink } from "@/components/MarketplaceLink";
import { ModalShell } from "@/components/ModalShell";
import { SupportButton } from "@/components/SupportButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TutorialModal, TutorialPromptModal } from "@/components/TutorialModal";
import { formatStoredDate } from "@/lib/date-format";
import { featureFlags } from "@/lib/feature-flags";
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

type DiscountType = "NONE" | "PERCENTAGE" | "FIXED";

type QuoteSummary = {
  id: string;
  clientName: string;
  title: string;
  quoteDate: string;
  grossPrice: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  finalPrice: number;
  totalCost: number;
  margin: number;
  updatedAt: string;
  hasImage: boolean;
};

type QuoteDetail = QuoteSummary & {
  description: string;
  imageData: string | null;
  variablePct: number;
  variableAmount: number;
  profit: number;
  targetPrice: number | null;
  variables: VariableLine[];
  costs: (CostLine & {
    stockItemName?: string;
    stockBaseUnit?: string;
    calculatedValue: number;
  })[];
  createdAt: string;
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
  initialQuotes: QuoteSummary[];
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

const todayInputDate = () => {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
};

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
  initialQuotes,
  supportWhatsapp,
  tutorialUrl = "",
  tutorialPromptSeenAt,
  canManageStock = true
}: DashboardClientProps) {
  const [tab, setTab] = useState<"calc" | "quotes" | "stock">("calc");
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const hasTutorial = featureFlags.showTutorialButton && Boolean(youtubeVideoId(tutorialUrl));
  const [tutorialPromptOpen, setTutorialPromptOpen] = useState(hasTutorial && !tutorialPromptSeenAt);
  const [margin, setMargin] = useState(0);
  const [discountType, setDiscountType] = useState<Exclude<DiscountType, "NONE">>("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState(0);
  const [targetOpen, setTargetOpen] = useState(false);
  const [targetPrice, setTargetPrice] = useState(0);
  const [exampleActive, setExampleActive] = useState(false);
  const [stock, setStock] = useState<StockItem[]>(initialStock);
  const [stockSearch, setStockSearch] = useState("");
  const [savingStockId, setSavingStockId] = useState<string | null>(null);
  const [variables, setVariables] = useState<VariableLine[]>(blankVariables);
  const [costs, setCosts] = useState<CostLine[]>(blankCosts);
  const [quotes, setQuotes] = useState<QuoteSummary[]>(initialQuotes);
  const [quoteSearch, setQuoteSearch] = useState("");
  const [currentQuoteId, setCurrentQuoteId] = useState<string | null>(null);
  const [quoteClientName, setQuoteClientName] = useState("");
  const [quoteTitle, setQuoteTitle] = useState("");
  const [quoteDescription, setQuoteDescription] = useState("");
  const [quoteDate, setQuoteDate] = useState(todayInputDate);
  const [quoteImage, setQuoteImage] = useState<string | null>(null);
  const [quoteImageName, setQuoteImageName] = useState("");
  const [savingQuote, setSavingQuote] = useState(false);
  const [loadingQuoteId, setLoadingQuoteId] = useState<string | null>(null);
  const [viewQuote, setViewQuote] = useState<QuoteDetail | null>(null);
  const [quoteMessage, setQuoteMessage] = useState<{ text: string; tone: "success" | "danger" } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importHeaders, setImportHeaders] = useState<SpreadsheetCell[]>([]);
  const [importRows, setImportRows] = useState<SpreadsheetCell[][]>([]);
  const [importMapping, setImportMapping] = useState<ImportMapping>(emptyImportMapping);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<{ text: string; tone: "success" | "danger" } | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const quoteImageInputRef = useRef<HTMLInputElement>(null);

  const math = useMemo(() => {
    const variablePct = variables.reduce((sum, variable) => sum + Number(variable.pct || 0), 0);
    const totalCost = costs.reduce((sum, cost) => sum + costLineValue(cost, stock), 0);
    const denominator = 1 - (margin + variablePct) / 100;
    const invalid = denominator <= 0;
    const price = invalid ? 0 : totalCost / denominator;
    const discountInvalid =
      discountValue < 0 ||
      (discountType === "PERCENTAGE" && discountValue > 100) ||
      (discountType === "FIXED" && discountValue > price);
    const discountAmount = discountInvalid
      ? 0
      : discountType === "PERCENTAGE"
        ? price * (discountValue / 100)
        : discountValue;
    const finalPrice = Math.max(price - discountAmount, 0);
    const variableAmount = finalPrice * (variablePct / 100);
    const profit = finalPrice - totalCost - variableAmount;
    const effectiveMargin = finalPrice > 0 ? (profit / finalPrice) * 100 : 0;
    const costPct = finalPrice ? (totalCost / finalPrice) * 100 : 0;
    const targetBudget = targetPrice * (1 - variablePct / 100);
    const targetBalance = targetBudget - totalCost;
    const realMargin = targetPrice > 0 ? (1 - variablePct / 100 - totalCost / targetPrice) * 100 : 0;

    return {
      variablePct,
      totalCost,
      denominator,
      invalid,
      discountInvalid,
      price,
      discountAmount,
      finalPrice,
      profit,
      effectiveMargin,
      variableAmount,
      costPct,
      targetBudget,
      targetBalance,
      realMargin
    };
  }, [costs, discountType, discountValue, margin, stock, targetPrice, variables]);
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
  const visibleQuotes = quotes.filter((quote) => {
    const term = quoteSearch.trim().toLocaleLowerCase("pt-BR");
    if (!term) return true;
    return `${quote.clientName} ${quote.title}`.toLocaleLowerCase("pt-BR").includes(term);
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

  function resetQuoteIdentity() {
    setCurrentQuoteId(null);
    setQuoteClientName("");
    setQuoteTitle("");
    setQuoteDescription("");
    setQuoteDate(todayInputDate());
    setQuoteImage(null);
    setQuoteImageName("");
    setQuoteMessage(null);
    if (quoteImageInputRef.current) quoteImageInputRef.current.value = "";
  }

  function resetCalculator() {
    setMargin(0);
    setDiscountType("PERCENTAGE");
    setDiscountValue(0);
    setVariables(blankVariables());
    setCosts(blankCosts());
    setTargetPrice(0);
    setTargetOpen(false);
    setExampleActive(false);
    resetQuoteIdentity();
  }

  function loadExample() {
    setMargin(30);
    setDiscountType("PERCENTAGE");
    setDiscountValue(0);
    setVariables(exampleVariables());
    setCosts(exampleCosts());
    setTargetPrice(0);
    setTargetOpen(false);
    setExampleActive(true);
    setCurrentQuoteId(null);
    setQuoteMessage(null);
  }

  function readQuoteImage(file: File) {
    setQuoteMessage(null);
    if (!(["image/jpeg", "image/png", "image/webp"] as string[]).includes(file.type)) {
      setQuoteMessage({ text: "Use uma imagem JPG, PNG ou WebP.", tone: "danger" });
      return;
    }
    if (file.size > 900 * 1024) {
      setQuoteMessage({ text: "A imagem deve ter no máximo 900 KB.", tone: "danger" });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      setQuoteImage(reader.result);
      setQuoteImageName(file.name);
    };
    reader.onerror = () => setQuoteMessage({ text: "Não foi possível ler a imagem.", tone: "danger" });
    reader.readAsDataURL(file);
  }

  function quotePayload() {
    return {
      clientName: quoteClientName,
      title: quoteTitle,
      description: quoteDescription,
      quoteDate,
      imageData: quoteImage,
      margin,
      variables,
      costs,
      discountType: discountValue > 0 ? discountType : "NONE",
      discountValue,
      targetPrice: targetPrice || null
    };
  }

  function summaryFromDetail(quote: QuoteDetail): QuoteSummary {
    return {
      id: quote.id,
      clientName: quote.clientName,
      title: quote.title,
      quoteDate: quote.quoteDate,
      grossPrice: quote.grossPrice,
      discountType: quote.discountType,
      discountValue: quote.discountValue,
      discountAmount: quote.discountAmount,
      finalPrice: quote.finalPrice,
      totalCost: quote.totalCost,
      margin: quote.margin,
      updatedAt: quote.updatedAt,
      hasImage: Boolean(quote.imageData)
    };
  }

  async function saveQuote() {
    if (savingQuote) return;
    if (!quoteClientName.trim() || !quoteTitle.trim() || !quoteDate) {
      setQuoteMessage({ text: "Informe o cliente, o título e a data do orçamento.", tone: "danger" });
      return;
    }
    if (!hasPricingData || math.invalid) {
      setQuoteMessage({ text: "Preencha os custos antes de gerar o orçamento.", tone: "danger" });
      return;
    }
    if (math.discountInvalid) {
      setQuoteMessage({
        text: discountType === "FIXED" ? "O desconto não pode superar o preço bruto." : "O desconto percentual não pode superar 100%.",
        tone: "danger"
      });
      return;
    }

    setSavingQuote(true);
    setQuoteMessage(null);
    const response = await fetch(currentQuoteId ? `/api/quotes/${currentQuoteId}` : "/api/quotes", {
      method: currentQuoteId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(quotePayload())
    });
    const data = await response.json().catch(() => ({}));
    setSavingQuote(false);

    if (!response.ok || !data.quote) {
      setQuoteMessage({ text: data.error || "Não foi possível salvar o orçamento.", tone: "danger" });
      return;
    }

    const saved = data.quote as QuoteDetail;
    const summary = summaryFromDetail(saved);
    setCurrentQuoteId(saved.id);
    setQuotes((current) => [summary, ...current.filter((quote) => quote.id !== saved.id)]);
    setQuoteMessage({ text: currentQuoteId ? "Orçamento atualizado com sucesso." : "Orçamento gerado e salvo com sucesso.", tone: "success" });
  }

  async function fetchQuote(id: string) {
    setLoadingQuoteId(id);
    const response = await fetch(`/api/quotes/${id}`);
    const data = await response.json().catch(() => ({}));
    setLoadingQuoteId(null);
    if (!response.ok || !data.quote) {
      setQuoteMessage({ text: data.error || "Não foi possível abrir o orçamento.", tone: "danger" });
      return null;
    }
    return data.quote as QuoteDetail;
  }

  async function previewQuote(id: string) {
    const quote = await fetchQuote(id);
    if (quote) setViewQuote(quote);
  }

  async function editQuote(id: string) {
    const quote = await fetchQuote(id);
    if (!quote) return;

    setCurrentQuoteId(quote.id);
    setQuoteClientName(quote.clientName);
    setQuoteTitle(quote.title);
    setQuoteDescription(quote.description || "");
    setQuoteDate(quote.quoteDate.slice(0, 10));
    setQuoteImage(quote.imageData);
    setQuoteImageName(quote.imageData ? "Imagem salva" : "");
    setMargin(quote.margin);
    setDiscountType(quote.discountType === "FIXED" ? "FIXED" : "PERCENTAGE");
    setDiscountValue(quote.discountValue || 0);
    setVariables(quote.variables.length ? quote.variables : blankVariables());
    setCosts(
      quote.costs.length
        ? quote.costs.map((cost) =>
            cost.category === "almoxarifado"
              ? {
                  id: cost.id,
                  category: "material" as const,
                  description: cost.stockItemName || cost.description,
                  mode: "valor" as const,
                  hours: 0,
                  hourlyRate: 0,
                  value: cost.calculatedValue
                }
              : {
                  id: cost.id,
                  category: cost.category,
                  description: cost.description,
                  mode: cost.mode,
                  hours: cost.hours,
                  hourlyRate: cost.hourlyRate,
                  value: cost.value
                }
          )
        : blankCosts()
    );
    setTargetPrice(quote.targetPrice || 0);
    setTargetOpen(Boolean(quote.targetPrice));
    setExampleActive(false);
    setViewQuote(null);
    setQuoteMessage({ text: "Orçamento aberto para edição.", tone: "success" });
    setTab("calc");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteQuote(id: string) {
    if (!window.confirm("Excluir este orçamento permanentemente?")) return;
    const response = await fetch(`/api/quotes/${id}`, { method: "DELETE" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setQuoteMessage({ text: data.error || "Não foi possível excluir o orçamento.", tone: "danger" });
      return;
    }
    setQuotes((current) => current.filter((quote) => quote.id !== id));
    if (currentQuoteId === id) resetCalculator();
    if (viewQuote?.id === id) setViewQuote(null);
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
          <div className="header-brand-row">
            <BrandLogo />
            <MarketplaceLink />
          </div>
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
        <button className={tab === "quotes" ? "active" : ""} onClick={() => setTab("quotes")} type="button">
          <FileText size={18} />
          Orçamentos
          <span>{quotes.length}</span>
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

          <section className="quote-identity" aria-labelledby="quote-identity-title">
            <div className="quote-identity-heading">
              <div>
                <FileText size={19} />
                <div>
                  <strong id="quote-identity-title">Identificação do orçamento</strong>
                  <span>{currentQuoteId ? "Editando um orçamento salvo" : "Esses dados facilitam a busca no histórico"}</span>
                </div>
              </div>
              {currentQuoteId ? (
                <button className="btn ghost" type="button" onClick={resetCalculator}>
                  <Plus size={17} />
                  Novo orçamento
                </button>
              ) : null}
            </div>
            <div className="quote-fields">
              <label>
                <span>Cliente</span>
                <input
                  value={quoteClientName}
                  maxLength={120}
                  placeholder="Nome do cliente"
                  onChange={(event) => setQuoteClientName(event.target.value)}
                />
              </label>
              <label>
                <span>Título do orçamento</span>
                <input
                  value={quoteTitle}
                  maxLength={140}
                  placeholder="Ex.: Identidade visual completa"
                  onChange={(event) => setQuoteTitle(event.target.value)}
                />
              </label>
              <label>
                <span>Data</span>
                <div className="date-input-wrap">
                  <CalendarDays size={17} />
                  <input type="date" value={quoteDate} onChange={(event) => setQuoteDate(event.target.value)} />
                </div>
              </label>
              <div className="quote-image-field">
                <span>Imagem de referência</span>
                <input
                  ref={quoteImageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) readQuoteImage(file);
                  }}
                />
                <div className="quote-image-control">
                  {quoteImage ? <img src={quoteImage} alt="Prévia do orçamento" /> : <FileImage size={20} />}
                  <button className="btn ghost" type="button" onClick={() => quoteImageInputRef.current?.click()}>
                    <ImagePlus size={16} />
                    {quoteImage ? "Trocar" : "Adicionar"}
                  </button>
                  {quoteImage ? (
                    <button
                      className="icon-btn subtle"
                      type="button"
                      aria-label="Remover imagem"
                      onClick={() => {
                        setQuoteImage(null);
                        setQuoteImageName("");
                        if (quoteImageInputRef.current) quoteImageInputRef.current.value = "";
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  ) : null}
                  <small>{quoteImageName || "Opcional · até 900 KB"}</small>
                </div>
              </div>
            </div>
            <label className="quote-description-field">
              <span>Descrição do orçamento</span>
              <textarea
                value={quoteDescription}
                maxLength={1000}
                rows={3}
                placeholder="Descreva o escopo, entregáveis ou observações importantes desta cotação."
                onChange={(event) => setQuoteDescription(event.target.value)}
              />
              <small>{quoteDescription.length}/1.000 caracteres</small>
            </label>
            {quoteMessage && tab === "calc" ? (
              <div className={`form-message ${quoteMessage.tone}`}>
                {quoteMessage.tone === "success" ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
                {quoteMessage.text}
              </div>
            ) : null}
          </section>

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

            <section className="panel compact discount-panel">
              <div className="discount-heading">
                <div>
                  <BadgePercent size={18} />
                  <strong>Desconto</strong>
                </div>
                <span>Opcional</span>
              </div>
              <div className="discount-type-switch" role="group" aria-label="Tipo de desconto">
                <button
                  className={discountType === "PERCENTAGE" ? "active" : ""}
                  type="button"
                  onClick={() => setDiscountType("PERCENTAGE")}
                >
                  Percentual
                </button>
                <button
                  className={discountType === "FIXED" ? "active" : ""}
                  type="button"
                  onClick={() => setDiscountType("FIXED")}
                >
                  Valor fixo
                </button>
              </div>
              <label className="discount-input">
                <span>{discountType === "PERCENTAGE" ? "%" : "R$"}</span>
                <input
                  type="number"
                  min={0}
                  max={discountType === "PERCENTAGE" ? 100 : undefined}
                  step={discountType === "PERCENTAGE" ? 0.5 : 1}
                  value={discountValue || ""}
                  placeholder="0"
                  onChange={(event) => setDiscountValue(Number(event.target.value))}
                />
              </label>
              {hasPricingData && discountValue > 0 ? (
                <div className="discount-summary">
                  <span>Preço bruto {currency(math.price)}</span>
                  <strong>- {currency(math.discountAmount)}</strong>
                </div>
              ) : null}
              {math.discountInvalid ? (
                <div className="inline-error">
                  <AlertCircle size={15} />
                  {discountType === "FIXED" ? "O desconto supera o preço bruto." : "O limite é 100%."}
                </div>
              ) : null}
            </section>

            <section className="result-card">
              <span>{discountValue > 0 ? "Valor final do orçamento" : "Preço sugerido"}</span>
              <strong>{math.invalid || math.discountInvalid || !hasPricingData ? "--" : currency(math.finalPrice)}</strong>
              <p>
                {hasPricingData && discountValue > 0 && !math.discountInvalid
                  ? `Preço bruto de ${currency(math.price)} com desconto de ${currency(math.discountAmount)}.`
                  : hasPricingData
                    ? `Custo direto ${currency(math.totalCost)} dividido por ${pct(Math.max(math.denominator * 100, 0))} de espaço disponível.`
                  : "Preencha os custos do serviço para ver uma sugestão de preço."}
              </p>
              {hasPricingData && !math.discountInvalid ? (
                <>
                  <div className="bar">
                    <i style={{ width: `${Math.min(math.costPct, 100)}%` }} />
                    <b style={{ width: `${Math.min(math.variablePct, 100)}%` }} />
                    <em style={{ width: `${Math.min(Math.max(math.effectiveMargin, 0), 100)}%` }} />
                  </div>
                  <dl className="breakdown">
                    {discountValue > 0 ? (
                      <>
                        <div>
                          <dt>Preço bruto</dt>
                          <dd>{currency(math.price)}</dd>
                        </div>
                        <div>
                          <dt>Desconto</dt>
                          <dd>- {currency(math.discountAmount)}</dd>
                        </div>
                      </>
                    ) : null}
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
                      <dt>Lucro real</dt>
                      <dd className={math.profit >= 0 ? "" : "negative"}>
                        {currency(math.profit)} · {pct(math.effectiveMargin)}
                      </dd>
                    </div>
                  </dl>
                </>
              ) : null}
            </section>

            <section className="quote-save-panel">
              <button className="btn primary quote-save-btn" type="button" disabled={savingQuote || !hasPricingData || math.invalid || math.discountInvalid} onClick={saveQuote}>
                {savingQuote ? <Loader2 className="spin" size={18} /> : currentQuoteId ? <Save size={18} /> : <FileText size={18} />}
                {savingQuote ? "Salvando..." : currentQuoteId ? "Atualizar orçamento" : "Gerar orçamento"}
              </button>
              <span>{currentQuoteId ? "As alterações substituirão a versão salva." : "O cálculo completo ficará disponível no histórico."}</span>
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
      ) : tab === "quotes" ? (
        <section className="quotes-view animate-in">
          <div className="quotes-headline">
            <div>
              <PanelTitle icon={<FileText size={18} />} title="Orçamentos salvos" />
              <p>Consulte ou retome qualquer cálculo sem perder os valores originais.</p>
            </div>
            <div className="quotes-headline-actions">
              <div className="search-box">
                <Search size={17} />
                <input
                  value={quoteSearch}
                  onChange={(event) => setQuoteSearch(event.target.value)}
                  placeholder="Buscar por cliente ou título"
                />
              </div>
              <button
                className="btn primary"
                type="button"
                onClick={() => {
                  resetCalculator();
                  setTab("calc");
                }}
              >
                <Plus size={17} />
                Novo orçamento
              </button>
            </div>
          </div>

          {quoteMessage ? (
            <div className={`form-message ${quoteMessage.tone}`}>
              {quoteMessage.tone === "success" ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
              {quoteMessage.text}
            </div>
          ) : null}

          <div className="quote-list">
            {visibleQuotes.map((quote) => (
              <article className="quote-row" key={quote.id}>
                <div className="quote-row-icon" aria-hidden="true">
                  {quote.hasImage ? <FileImage size={20} /> : <FileText size={20} />}
                </div>
                <div className="quote-row-main">
                  <strong>{quote.title}</strong>
                  <span>{quote.clientName}</span>
                </div>
                <dl className="quote-row-metrics">
                  <div>
                    <dt>Data</dt>
                    <dd>{formatStoredDate(quote.quoteDate)}</dd>
                  </div>
                  <div>
                    <dt>Preço bruto</dt>
                    <dd>{currency(quote.grossPrice)}</dd>
                  </div>
                  <div>
                    <dt>Desconto</dt>
                    <dd>{quote.discountAmount > 0 ? `- ${currency(quote.discountAmount)}` : "Sem desconto"}</dd>
                  </div>
                  <div>
                    <dt>Valor final</dt>
                    <dd>{currency(quote.finalPrice)}</dd>
                  </div>
                </dl>
                <div className="quote-row-actions">
                  <button className="icon-btn" type="button" onClick={() => void previewQuote(quote.id)} aria-label="Visualizar orçamento" title="Visualizar">
                    {loadingQuoteId === quote.id ? <span className="mini-loader" /> : <Eye size={17} />}
                  </button>
                  <button className="icon-btn" type="button" onClick={() => void editQuote(quote.id)} aria-label="Editar orçamento" title="Editar">
                    <Pencil size={17} />
                  </button>
                  <button className="icon-btn subtle" type="button" onClick={() => void deleteQuote(quote.id)} aria-label="Excluir orçamento" title="Excluir">
                    <Trash2 size={17} />
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!visibleQuotes.length ? (
            <div className="empty-state">
              {quoteSearch ? "Nenhum orçamento corresponde à pesquisa." : "Você ainda não salvou nenhum orçamento."}
            </div>
          ) : null}
        </section>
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

      <ModalShell open={Boolean(viewQuote)} onClose={() => setViewQuote(null)} titleId="quote-preview-title" size="wide">
        {viewQuote ? (
          <div className="quote-preview">
            <header className="quote-preview-header">
              <div>
                <span>Orçamento · {formatStoredDate(viewQuote.quoteDate)}</span>
                <h2 id="quote-preview-title">{viewQuote.title}</h2>
                <p>{viewQuote.clientName}</p>
              </div>
              {viewQuote.imageData ? <img src={viewQuote.imageData} alt={`Referência de ${viewQuote.title}`} /> : null}
            </header>

            {viewQuote.description ? (
              <section className="quote-preview-description">
                <span>Descrição do orçamento</span>
                <p>{viewQuote.description}</p>
              </section>
            ) : null}

            <div className="quote-preview-summary">
              <div>
                <span>Preço bruto</span>
                <strong>{currency(viewQuote.grossPrice)}</strong>
              </div>
              <div>
                <span>
                  Desconto
                  {viewQuote.discountType === "PERCENTAGE" ? ` · ${pct(viewQuote.discountValue)}` : ""}
                </span>
                <strong>{viewQuote.discountAmount > 0 ? `- ${currency(viewQuote.discountAmount)}` : "Sem desconto"}</strong>
              </div>
              <div>
                <span>Custos diretos</span>
                <strong>{currency(viewQuote.totalCost)}</strong>
              </div>
              <div>
                <span>Variáveis</span>
                <strong>{currency(viewQuote.variableAmount)} · {pct(viewQuote.variablePct)}</strong>
              </div>
              <div>
                <span>Lucro real</span>
                <strong className={viewQuote.profit >= 0 ? "" : "negative"}>
                  {currency(viewQuote.profit)} · {pct(viewQuote.finalPrice > 0 ? (viewQuote.profit / viewQuote.finalPrice) * 100 : 0)}
                </strong>
              </div>
              <div className="quote-preview-total">
                <span>Valor final</span>
                <strong>{currency(viewQuote.finalPrice)}</strong>
              </div>
            </div>

            <section className="quote-preview-items">
              <h3>Itens do orçamento</h3>
              <div className="quote-preview-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Categoria</th>
                      <th>Descrição</th>
                      <th>Composição</th>
                      <th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewQuote.costs.map((cost) => (
                      <tr key={cost.id}>
                        <td>{categories.find((category) => category.value === cost.category)?.label || "Outro"}</td>
                        <td>{cost.stockItemName || cost.description || "Sem descrição"}</td>
                        <td>
                          {cost.category === "almoxarifado"
                            ? `${cost.quantityUsed || 0} ${cost.stockBaseUnit || "un"}`
                            : cost.mode === "horas"
                              ? `${cost.hours} h × ${currency(cost.hourlyRate)}`
                              : "Valor direto"}
                        </td>
                        <td>{currency(cost.calculatedValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <footer className="quote-preview-actions">
              <button className="btn ghost" type="button" onClick={() => setViewQuote(null)}>
                Fechar
              </button>
              <button className="btn primary" type="button" onClick={() => void editQuote(viewQuote.id)}>
                <Pencil size={17} />
                Abrir na calculadora
              </button>
            </footer>
          </div>
        ) : null}
      </ModalShell>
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
