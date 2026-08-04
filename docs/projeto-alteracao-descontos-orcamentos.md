# Projeto de alteração: descontos em orçamentos de serviços

## Nome do projeto

Evolução do Gerador de Orçamentos: Preço Bruto, Desconto e Valor Final

## Objetivo

Evoluir a Calculadora de Precificação de Serviços para permitir a aplicação controlada de descontos percentuais ou fixos e registrar uma cotação completa, identificável e consultável posteriormente.

## Problema atual

A calculadora determina o preço sugerido e salva o orçamento, mas não permite registrar uma negociação com desconto. Quando o valor final negociado é diferente do preço sugerido, faltam rastreabilidade, clareza para o usuário e dados para avaliar o impacto real sobre o lucro.

## Alteração proposta

Adicionar uma etapa de desconto ao resultado da precificação. O usuário poderá optar por desconto percentual ou fixo, visualizar imediatamente o preço bruto, o desconto efetivo e o valor final, e salvar todos esses dados junto ao orçamento.

O lucro e a margem real serão recalculados sobre o valor final cobrado. Assim, o sistema não apresentará como lucro uma quantia que foi cedida ao cliente no desconto.

## Escopo funcional

- Manter a identificação por cliente, data e título.
- Manter custos diretos, variáveis sobre o preço, margem desejada e preço-alvo.
- Permitir desconto percentual ou fixo.
- Exibir preço bruto, desconto efetivo e valor final antes do salvamento.
- Exibir alerta quando o desconto consumir parte relevante ou toda a margem.
- Salvar tipo e valor informado do desconto, desconto em reais, preço bruto e valor final.
- Exibir os dados do desconto no histórico e na visualização detalhada.
- Permitir reabrir e editar um orçamento mantendo o desconto original.
- Preservar orçamentos já existentes, tratando-os como orçamentos sem desconto.

## Campos necessários

### Identificação

- Nome do cliente: obrigatório, entre 2 e 120 caracteres.
- Título do orçamento: obrigatório, entre 2 e 140 caracteres.
- Descrição do orçamento: opcional, até 1.000 caracteres, para escopo, observações ou entregáveis.
- Data da cotação: obrigatória.
- Imagem de referência: opcional, JPG, PNG ou WebP, até 900 KB.

### Desconto

- Tipo de desconto: `Nenhum`, `Percentual` ou `Valor fixo`.
- Valor informado: percentual ou valor monetário, conforme o tipo.
- Valor efetivo do desconto: calculado em reais pelo sistema.
- Preço bruto: preço sugerido antes do desconto.
- Valor final: preço bruto menos o desconto efetivo.

## Regras de cálculo

1. `Percentual de variáveis = soma dos percentuais configurados`.
2. `Preço bruto = custos diretos / (1 - margem desejada - percentual de variáveis)`.
3. No desconto percentual: `desconto efetivo = preço bruto × percentual / 100`.
4. No desconto fixo: `desconto efetivo = valor fixo informado`.
5. `Valor final = preço bruto - desconto efetivo`.
6. `Despesas variáveis finais = valor final × percentual de variáveis`.
7. `Lucro real = valor final - custos diretos - despesas variáveis finais`.
8. `Margem real = lucro real / valor final × 100`, quando o valor final for maior que zero.
9. A soma da margem desejada e das variáveis deve ser menor que 100%.
10. O desconto percentual deve ficar entre 0% e 100%.
11. O desconto fixo não pode superar o preço bruto.
12. Valores monetários são arredondados para duas casas decimais no servidor.

## Fluxo do usuário

1. O usuário informa cliente, título, descrição, data e imagem opcional.
2. Configura margem, variáveis e custos do serviço.
3. O sistema calcula e apresenta o preço bruto sugerido.
4. O usuário escolhe desconto percentual ou fixo e informa o valor.
5. O sistema atualiza desconto efetivo, valor final, lucro real e margem real.
6. O usuário clica em **Gerar orçamento**.
7. O servidor valida e recalcula todos os valores.
8. O orçamento é salvo e aparece no histórico da conta.
9. O usuário pode visualizar, pesquisar, editar ou excluir o orçamento.

## Critérios de aceite

- Um desconto de 10% sobre R$ 5.000,00 gera R$ 500,00 de desconto e R$ 4.500,00 de valor final.
- Um desconto fixo de R$ 500,00 sobre R$ 5.000,00 gera R$ 4.500,00 de valor final.
- O sistema bloqueia desconto fixo superior ao preço bruto.
- O valor salvo é recalculado no servidor e não confia no total enviado pelo navegador.
- O orçamento persiste preço bruto, tipo de desconto, valor informado, desconto efetivo e valor final.
- Orçamentos anteriores continuam acessíveis e aparecem sem desconto.
- Cada usuário acessa somente os próprios orçamentos.
- O fluxo funciona em tema claro e escuro, desktop e celular.
- Mensagens de sucesso são verdes e mensagens de erro são vermelhas.

## Pontos de atenção

- Descontos reduzem o lucro e podem gerar margem real negativa; isso deve ser indicado visualmente.
- Percentuais de impostos e taxas são recalculados sobre o valor final cobrado.
- A imagem permanece armazenada no banco e deve respeitar o limite para evitar crescimento excessivo.
- O banco SQLite precisa receber as novas colunas sem recriar a tabela nem apagar dados existentes.
- Linhas do almoxarifado são salvas como fotografia do custo no momento da cotação.

## Próximos passos de implementação

1. Adicionar os campos de desconto e preço bruto ao modelo de orçamento.
2. Criar atualização idempotente da estrutura do SQLite para instalações existentes.
3. Atualizar validação e cálculo no servidor.
4. Criar controle de desconto na calculadora.
5. Atualizar histórico e visualização detalhada.
6. Executar testes unitários de cálculo e testes integrados da API.
7. Verificar responsividade, temas e ausência de erros no navegador.
8. Publicar via GitHub e Coolify e validar o fluxo em produção.
