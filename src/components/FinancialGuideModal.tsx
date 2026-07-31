"use client";

import { BookOpen, ExternalLink, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { ModalShell } from "@/components/ModalShell";

type GuideCategory = "Todos" | "Preço" | "Custos" | "Percentuais" | "Almoxarifado";

type GuideEntry = {
  term: string;
  category: Exclude<GuideCategory, "Todos">;
  definition: string;
  example: string;
};

const categories: GuideCategory[] = ["Todos", "Preço", "Custos", "Percentuais", "Almoxarifado"];

const entries: GuideEntry[] = [
  {
    term: "Precificação",
    category: "Preço",
    definition:
      "Processo de formar um preço que cubra os gastos do serviço, reserve os percentuais da venda e gere o lucro pretendido.",
    example: "O preço calculado é uma referência financeira e deve ser comparado com mercado, posicionamento e valor percebido."
  },
  {
    term: "Preço sugerido",
    category: "Preço",
    definition:
      "Valor calculado para que os custos diretos ocupem apenas o espaço que sobra depois das variáveis e da margem desejada.",
    example: "Com R$ 1.000 de custos e 40% reservados, o preço sugerido é R$ 1.666,67."
  },
  {
    term: "Preço-alvo",
    category: "Preço",
    definition:
      "Valor que você pretende cobrar ou já negociou. Ele serve para testar se esse preço comporta os custos e percentuais informados.",
    example: "Se o preço-alvo for menor que o necessário, o saldo ou a margem real podem ficar negativos."
  },
  {
    term: "Margem de lucro desejada",
    category: "Percentuais",
    definition:
      "Percentual do preço de venda que você deseja preservar como lucro, depois de cobrir custos e variáveis.",
    example: "Margem de 20% em uma venda de R$ 1.000 representa R$ 200 de lucro previsto."
  },
  {
    term: "Margem real",
    category: "Percentuais",
    definition:
      "Percentual que efetivamente sobra no preço-alvo depois de descontar custos diretos e variáveis.",
    example: "Ela mostra se o valor negociado alcança, supera ou fica abaixo da margem desejada."
  },
  {
    term: "Markup",
    category: "Percentuais",
    definition:
      "Índice aplicado ao custo para chegar ao preço de venda. Não é a mesma coisa que margem, pois o markup parte do custo e a margem parte do preço.",
    example: "Markup 2 sobre custo de R$ 100 gera preço de R$ 200; nesse caso, a margem sobre o preço é 50%."
  },
  {
    term: "Variáveis sobre o preço",
    category: "Percentuais",
    definition:
      "Percentuais que nascem ou aumentam quando a venda acontece, como impostos, taxas de pagamento e comissões.",
    example: "Uma taxa de 4% em uma venda de R$ 1.000 consome R$ 40."
  },
  {
    term: "Impostos",
    category: "Percentuais",
    definition:
      "Tributos incidentes sobre a receita ou sobre a operação. A alíquota depende do regime tributário e da atividade.",
    example: "Use a alíquota efetiva orientada pela contabilidade, não uma porcentagem genérica."
  },
  {
    term: "Taxa de pagamento",
    category: "Percentuais",
    definition:
      "Custo cobrado por cartão, gateway, marketplace ou plataforma para processar e receber uma venda.",
    example: "Inclua a taxa correspondente ao meio de pagamento que será usado pelo cliente."
  },
  {
    term: "Comissão de vendas",
    category: "Percentuais",
    definition:
      "Percentual ou valor pago a quem participou comercialmente da venda.",
    example: "Se não houver comissão nessa proposta, mantenha o campo em zero."
  },
  {
    term: "Espaço disponível",
    category: "Percentuais",
    definition:
      "Parte do preço que resta para pagar os custos diretos depois de reservar variáveis e margem.",
    example: "Com 10% de variáveis e 25% de margem, restam 65% do preço para cobrir custos."
  },
  {
    term: "Custo direto",
    category: "Custos",
    definition:
      "Gasto identificável naquele serviço específico, como horas trabalhadas, freelancer, material e deslocamento.",
    example: "Se o serviço não fosse executado, esse gasto não existiria ou seria diferente."
  },
  {
    term: "Mão de obra própria",
    category: "Custos",
    definition:
      "Valor do tempo de quem executa o serviço dentro da empresa, inclusive do proprietário.",
    example: "Multiplique as horas previstas pelo valor da hora profissional."
  },
  {
    term: "Mão de obra terceirizada",
    category: "Custos",
    definition:
      "Valor pago a freelancer, parceiro ou fornecedor contratado especificamente para a entrega.",
    example: "Considere o orçamento completo do terceiro e possíveis encargos da contratação."
  },
  {
    term: "Ferramenta ou software",
    category: "Custos",
    definition:
      "Licença, assinatura ou recurso digital usado para produzir o serviço.",
    example: "Quando a assinatura atende vários projetos, lance apenas a parcela correspondente a este serviço."
  },
  {
    term: "Deslocamento",
    category: "Custos",
    definition:
      "Gastos necessários para ir até o cliente ou local da execução, como combustível, pedágio, estacionamento e transporte.",
    example: "Some ida, volta e visitas previstas durante o projeto."
  },
  {
    term: "Rateio de custos fixos",
    category: "Custos",
    definition:
      "Parcela de gastos recorrentes da empresa atribuída ao serviço, como aluguel, internet, administração e contador.",
    example: "Distribua o custo mensal por horas produtivas, projetos ou outro critério consistente."
  },
  {
    term: "Almoxarifado",
    category: "Almoxarifado",
    definition:
      "Cadastro de materiais comprados em embalagens ou quantidades maiores, usados parcialmente nos serviços.",
    example: "Cadastre uma lata de 3 L e informe no serviço apenas os mililitros consumidos."
  },
  {
    term: "Unidade de compra",
    category: "Almoxarifado",
    definition:
      "Medida em que o material é adquirido, como litro, quilo, metro ou unidade.",
    example: "A unidade correta permite converter o pacote para ml, g, cm ou unidade."
  },
  {
    term: "Quantidade na embalagem",
    category: "Almoxarifado",
    definition:
      "Volume, peso, comprimento ou número de unidades contido no pacote comprado.",
    example: "Para uma caixa com 100 unidades, informe 100 e selecione a unidade 'un'."
  },
  {
    term: "Custo unitário",
    category: "Almoxarifado",
    definition:
      "Preço da embalagem dividido pela quantidade total convertida para a unidade-base.",
    example: "Uma embalagem de 1 L por R$ 20 custa R$ 0,02 por ml."
  },
  {
    term: "Saldo",
    category: "Preço",
    definition:
      "Valor que sobra ou falta no preço-alvo após reservar as variáveis e pagar os custos diretos.",
    example: "Saldo negativo indica que o preço-alvo não cobre a estrutura informada."
  }
];

function normalized(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

type FinancialGuideModalProps = {
  open: boolean;
  onClose: () => void;
};

export function FinancialGuideModal({ open, onClose }: FinancialGuideModalProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<GuideCategory>("Todos");
  const visibleEntries = useMemo(() => {
    const query = normalized(search.trim());
    return entries.filter((entry) => {
      const matchesCategory = category === "Todos" || entry.category === category;
      const matchesSearch = !query || normalized(`${entry.term} ${entry.definition} ${entry.example}`).includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [category, search]);

  return (
    <ModalShell open={open} onClose={onClose} titleId="financial-guide-title" size="wide">
      <div className="modal-heading">
        <BookOpen size={22} />
        <div>
          <h2 id="financial-guide-title">Guia Financeiro</h2>
          <p>Conceitos da calculadora explicados em linguagem direta.</p>
        </div>
      </div>

      <div className="guide-toolbar">
        <label className="search-box">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Pesquisar um termo"
          />
        </label>
        <div className="guide-categories" aria-label="Categorias do guia">
          {categories.map((item) => (
            <button
              className={category === item ? "active" : ""}
              type="button"
              key={item}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="guide-list">
        {visibleEntries.map((entry) => (
          <article className="guide-entry" key={entry.term}>
            <div>
              <span>{entry.category}</span>
              <h3>{entry.term}</h3>
            </div>
            <p>{entry.definition}</p>
            <small>{entry.example}</small>
          </article>
        ))}
        {!visibleEntries.length ? <div className="empty-state">Nenhum termo encontrado.</div> : null}
      </div>

      <footer className="guide-footer">
        <p>Use o preço sugerido como referência e valide impostos e decisões contábeis com um profissional.</p>
        <div>
          <a
            href="https://meuatendimento.sebrae.com.br/sites/PortalSebrae/artigos/como-definir-o-preco-de-venda-de-um-produto-ou-servico%2Ccc9836627a963410VgnVCM1000003b74010aRCRD"
            target="_blank"
            rel="noreferrer"
          >
            Formação de preço no Sebrae <ExternalLink size={14} />
          </a>
          <a href="https://blog.rn.sebrae.com.br/markup/" target="_blank" rel="noreferrer">
            Markup no Sebrae <ExternalLink size={14} />
          </a>
        </div>
      </footer>
    </ModalShell>
  );
}
