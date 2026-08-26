# Calculadora Marketplace — regras, fontes e limites

## Objetivo

A rota autenticada `/marketplaces` estima a margem líquida de uma venda ou encontra o menor preço, em centavos, capaz de atingir uma margem desejada. O recurso não grava dados no banco: cada canal mantém sua memória apenas no `sessionStorage` do navegador.

Parâmetros de URL aceitos:

```text
/marketplaces?canal=shopee
/marketplaces?canal=tiktok-shop
/marketplaces?canal=mercado-livre
/marketplaces?canal=amazon
/marketplaces?canal=magalu
/marketplaces?canal=personalizado
```

## Critérios matemáticos

- Valores monetários são convertidos para centavos inteiros antes do cálculo.
- Percentuais são representados em pontos-base: `1% = 100 bps`.
- Divisões usam arredondamento comercial meio para cima.
- O preço ideal é procurado por busca binária separada em cada trecho entre mudanças de tarifa. Isso evita atravessar silenciosamente uma faixa descontínua.
- Desconto financiado pelo vendedor reduz a receita e a base percentual.
- Subsídios pagos pela plataforma não são tratados como receita do vendedor.
- Logística sem tabela pública e específica da conta é sempre informada manualmente.
- A margem é `lucro de contribuição ÷ receita efetiva`.
- O markup exibido é `lucro de contribuição ÷ total de deduções`.
- “Seller recebe” desconta as tarifas do marketplace da receita efetiva; custos internos aparecem separadamente na memória.

## Arquitetura real

- `src/lib/marketplace/config.ts`: versão, vigência, revisão, status e fonte de cada regra.
- `src/lib/marketplace/strategies.ts`: motores puros dos seis canais.
- `src/lib/marketplace/calculator.ts`: receita efetiva, custos, indicadores e solver segmentado.
- `src/lib/marketplace/defaults.ts`: estado inicial neutro.
- `src/lib/marketplace/examples.ts`: exemplos didáticos separados da interface.
- `src/components/MarketplaceCalculator.tsx`: formulário compartilhado, navegação e memória de sessão.
- `tests/marketplace-calculator.test.ts`: regressão matemática e das estratégias.

Os exemplos nunca são recomendação financeira e pedem confirmação antes de substituir os valores da sessão.

## Shopee

Fonte oficial indicada: [Comissão para vendedores CNPJ e CPF em 2026](https://seller.br.shopee.cn/edu/article/26839/Comissao-para-vendedores-CNPJ-e-CPF-em-2026).

Vigência considerada: 1º de março de 2026.

| Preço efetivo do item | Comissão | Tarifa por item |
| --- | ---: | ---: |
| Abaixo de R$ 8 | 20% | limitada a 50% do preço |
| R$ 8 a R$ 79,99 | 20% | R$ 4 |
| R$ 80 a R$ 99,99 | 14% | R$ 16 |
| R$ 100 a R$ 199,99 | 14% | R$ 20 |
| R$ 200 ou mais | 14% | R$ 26 |

O tipo de vendedor começa como CNPJ. Ao selecionar CPF, o adicional de R$ 3 por item continua opcional e desligado até o usuário confirmar que se aplica à conta; a taxa de campanha também começa zerada. O subsídio Pix de 5% entre R$ 80 e R$ 499,99 e de 8% a partir de R$ 500 aparece apenas como informação.

Limitação da validação: em 26/08/2026, a página oficial respondeu, mas seu conteúdo estava encapsulado no portal e não pôde ser extraído pelo validador textual. A implementação segue a tabela de requisitos fornecida para a versão vigente.

## TikTok Shop

Fontes oficiais:

- [Platform Commission Fee](https://seller-br.tiktok.com/university/essay?knowledge_id=24428156307201)
- [Shipping Fee Program](https://seller-br.tiktok.com/university/essay?knowledge_id=5665577566734097)

Vigência considerada: 15 de julho de 2026.

| Preço após desconto do vendedor | Comissão | Tarifa por item |
| --- | ---: | ---: |
| Abaixo de R$ 50 | 10% | R$ 4 |
| R$ 50 ou mais | 6% | R$ 6 |

O Programa de Frete vem ligado por padrão e cobra 6%, limitado a R$ 50 por produto. O incentivo de novo seller zera apenas a comissão por até 60 dias, limitado ao saldo informado de economia (R$ 17 mil por padrão); tarifa por item, frete, afiliados e demais custos continuam.

## Mercado Livre

Fontes oficiais:

- [Quanto custa vender um produto](https://www.mercadolivre.com.br/ajuda/quanto-custa-vender-um-produto_1338)
- [Custos por vender — documentação para desenvolvedores](https://developers.mercadolivre.com.br/pt_br/comissao-por-vender)

As faixas usuais exibidas são 10%–14% para Clássico e 15%–19% para Premium. A categoria, a conta e o modelo logístico mudam o valor real; por isso a calculadora não escolhe uma média. Comissão, custo fixo, custo operacional e logística precisam ser informados pelo usuário.

O peso volumétrico `comprimento × largura × altura ÷ 6.000` é somente informativo e nunca gera tarifa automática.

## Amazon

Fonte oficial: [Quanto custa vender na Amazon](https://venda.amazon.com.br/precos), consultada em 26/08/2026.

- Plano Individual: R$ 2 por item.
- Plano Profissional: R$ 19 por mês após o 13º mês, rateado pelo volume mensal informado.
- A gratuidade promocional do plano vem desligada e exige confirmação de elegibilidade.
- Parcelamento sem juros: 1,5% para produtos a partir de R$ 40, quando habilitado.
- A comissão mínima é R$ 1 nas seis categorias iniciais indicadas pela fonte e R$ 2 nas demais.
- Acessórios eletrônicos/PC: 15% nos primeiros R$ 100 e 10% no excedente.
- Móveis: 15% nos primeiros R$ 200 e 10% no excedente.

As demais categorias e percentuais estão declarados em `src/lib/marketplace/strategies.ts`, reproduzindo a tabela oficial completa. A modalidade pode ser envio próprio, DBA, FBA ou FBA Onsite, mas o custo logístico é sempre informado manualmente.

## Magalu

Fontes oficiais:

- [Universo Magalu](https://universo.magalu.com/)
- [Comissão para novos vendedores](https://universo.magalu.com/blog/artigo/comissaonovosvendedores)

A promoção de novo seller usa 9,9% por 3 meses ou até R$ 100 mil em vendas. Fora dela, a comissão padrão e o custo fixo são manuais.

Os cenários PAS são mutuamente exclusivos: 13% para repasse antecipado ou 11% para repasse parcelado. Como a confirmação pública detalhada do PAS não foi localizada durante a auditoria, a interface exige confirmação de elegibilidade e exibe um aviso explícito. A modalidade pode ser Magalu Entregas, logística própria ou fulfillment; o custo é manual.

## Canal personalizado

Permite informar comissão, tarifa por item, custo operacional e logística para qualquer marketplace não coberto. Não há valor padrão implícito.

Também aceita comissão mínima, teto de comissão, tarifa por pedido, percentual adicional e uma faixa opcional com ponto de mudança, comissão e tarifa por item próprias antes/depois do limite. O solver recebe esse limite dinamicamente. A mensalidade e o volume mensal ficam nos custos avançados compartilhados.

## Feature flags

As flags centralizadas ficam em `src/lib/feature-flags.ts`:

```ts
{
  showTutorialButton: false,
  showMarketplaceCalculator: true
}
```

Para restaurar o Tutorial sem recuperar código antigo, altere somente `showTutorialButton` para `true`. Para ocultar temporariamente a Calculadora Marketplace, altere `showMarketplaceCalculator` para `false`. A rota continua protegida pela autenticação; a flag controla a navegação visível.

## Adicionar outro marketplace

1. Inclua o identificador em `marketplaceSlugs` e os campos estritamente necessários em `types.ts`.
2. Crie a estratégia pura com tarifas, avisos e pontos de mudança.
3. Registre fonte, versão e revisão em `config.ts`.
4. Adicione um exemplo didático em `examples.ts`.
5. Renderize apenas os campos específicos na função `MarketplaceRules`.
6. Cubra mínimos, tetos, faixas, quantidade, arredondamento e solver nos testes.
7. Atualize este documento sem remover o histórico das regras anteriores.

## Manutenção e testes

As regras puras estão em `src/lib/marketplace/`. Ao alterar uma tarifa:

1. Confirme a fonte oficial e a data de vigência.
2. Atualize a estratégia e seus limites em centavos/pontos-base.
3. Adicione casos imediatamente antes, no ponto e imediatamente depois de cada mudança.
4. Execute `npm run lint`, `npm run typecheck`, `npm test` e `npm run build`.
5. Atualize este documento.

Esta ferramenta é uma estimativa gerencial. O Seller Center/Portal de cada marketplace permanece como fonte final para tarifas contratuais, campanhas e elegibilidade.

Antes de um redeploy, confirme também login, redirect para Precificação, botão no cabeçalho, query string, voltar/avançar, memória por canal, tema claro/escuro e os breakpoints móveis. Nenhuma migração é esperada para esta feature.
