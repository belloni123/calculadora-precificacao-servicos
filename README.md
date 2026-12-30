# Calculadora de Precificação de Serviços

SaaS multi-tenant para precificação de serviços da Agência B16, com login por cliente, painel administrativo, almoxarifado, temas claro/escuro, SMTP configurável e sincronização de acesso via webhook da Kiwify.

Também inclui uma Calculadora Marketplace autenticada para Shopee, TikTok Shop, Mercado Livre, Amazon, Magalu e canais personalizados, com análise do preço atual e solução do preço ideal por margem.

## Stack

- Next.js
- Prisma Client
- SQLite persistido em volume no Coolify
- Nodemailer para SMTP Google Workspace
- Cookies JWT com `jose`
- Ícones com `lucide-react` e `react-icons`

## Identidade visual

- Logo horizontal: `public/logo.svg`
- Ícone/favicon: `public/icon.svg`
- Cores principais: branco, chumbo `#2B2B2B` e amarelo ouro `#D6A11E`
- Verde e vermelho ficam reservados para situações positivas, alertas e erros.

## Rodar localmente

Antes do primeiro seed, defina `ADMIN_EMAIL` e `ADMIN_PASSWORD` no ambiente do terminal. Use uma senha individual de pelo menos 14 caracteres e até 72 bytes.

```bash
npm install
DATABASE_URL='file:./dev.db' npm run db:init
DATABASE_URL='file:./dev.db' AUTH_SECRET='local-dev-secret-local-dev-secret-local-dev-secret' npm run seed
DATABASE_URL='file:./dev.db' AUTH_SECRET='local-dev-secret-local-dev-secret-local-dev-secret' NEXT_PUBLIC_APP_URL='http://localhost:3000' npm run dev
```

Validações antes de publicar:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Calculadora Marketplace

- Rota: `/marketplaces?canal=shopee`
- Acesso: somente usuários autenticados e ativos.
- Persistência: apenas na sessão do navegador, separada por marketplace.
- Feature flags: `src/lib/feature-flags.ts`.
- Regras, fontes e manutenção: [`docs/marketplace-fees.md`](docs/marketplace-fees.md).
- Nenhuma tabela ou migração de banco é necessária.

Acesso administrativo:

- Defina `ADMIN_EMAIL` e `ADMIN_PASSWORD` no ambiente antes do primeiro seed. A senha deve ter ao menos 14 caracteres e até 72 bytes.
- O seed preserva a senha e o estado de contas existentes. Para trocar uma senha existente, use a recuperação de acesso.
- A conta de demonstração só pode ser criada fora de produção, com `CREATE_DEMO_USER=true` e `DEMO_PASSWORD` individual.

## Deploy no Coolify

1. Suba este repositório no GitHub.
2. Crie um recurso no Coolify usando o Dockerfile do repositório.
3. Configure o domínio `calculadora.agenciab16.com.br`.
4. Configure as variáveis:

```bash
DATABASE_URL=file:/app/data/prod.db
AUTH_SECRET=gere-com-openssl-rand-hex-32
SETTINGS_ENCRYPTION_KEY=gere-outro-valor-com-openssl-rand-hex-32
NEXT_PUBLIC_APP_URL=https://calculadora.agenciab16.com.br
ADMIN_EMAIL=felipe@agenciab16.com.br
ADMIN_PASSWORD=
CREATE_DEMO_USER=false
```

O `docker-compose.yml` já declara o volume `calculadora_data` em `/app/data`.

Healthcheck:

```text
/api/health
```

## Webhook Kiwify

Endpoint:

```text
https://calculadora.agenciab16.com.br/api/webhooks/kiwify
```

Eventos usados:

- `compra_aprovada`
- `subscription_renewed`
- `subscription_canceled`
- `subscription_late`
- `compra_reembolsada`
- `chargeback`

No painel admin, abra `Webhook` e clique em `Criar webhook`. O sistema gera:

- URL do endpoint para cadastrar na Kiwify.
- Token secreto para validar as chamadas.
- Lista de eventos recomendados.

O endpoint aceita o token no payload (`token`) ou no cabeçalho (`x-kiwify-token`, `x-webhook-token` ou `Authorization: Bearer ...`).

## API aberta

No painel admin, abra `API aberta` e crie uma chave. Ela deve ser usada no cabeçalho:

```http
Authorization: Bearer SUA_CHAVE_API
```

Endpoints iniciais:

```http
GET /api/public/v1/customers
GET /api/public/v1/customers?email=cliente@email.com
POST /api/public/v1/customers
GET /api/public/v1/customers/{id}
PATCH /api/public/v1/customers/{id}
```

Exemplo para criar/liberar um cliente:

```bash
curl -X POST https://calculadora.agenciab16.com.br/api/public/v1/customers \
  -H 'Authorization: Bearer SUA_CHAVE_API' \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Cliente Exemplo",
    "email": "cliente@email.com",
    "cpf": "00000000000",
    "phone": "5599999999999",
    "sendEmail": true
  }'
```

## Cadastro do Vai e Faz

`POST /api/public/v1/vai-faz/customers` aceita `email`, `name` e `accessEndsAt` em ISO 8601, com uma chave da API aberta com escopo `customers:write`. O endpoint cria a conta e seu espaço de trabalho na mesma transação e usa o SMTP para entregar a senha temporária. Se o e-mail já estiver cadastrado, retorna `existing` sem atualizar a conta. A resposta `welcome_uncertain` indica que a conta foi criada e o e-mail precisa de conferência.

## SMTP

O painel `Configurações` permite cadastrar SMTP no estilo de um painel operacional:

- Host
- Porta
- Segurança: SSL, TLS/STARTTLS ou sem segurança
- Usuário
- Senha
- Nome do remetente
- E-mail do remetente
- Botão de teste SMTP

## Observações

- A Kiwify é a fonte de pagamento/assinatura. O app precisa do próprio banco para usuários, senhas, contas, almoxarifado, configurações SMTP e histórico de webhooks.
- O acesso padrão criado por compra aprovada dura 1 ano quando o payload não traz data de término.
- O SMTP pode ser configurado pelo painel admin em `Configurações`.
- A senha SMTP salva pelo painel é criptografada no banco com `SETTINGS_ENCRYPTION_KEY` ou, na ausência dela, com `AUTH_SECRET`.
- A revisão de segurança e o checklist de produção ficam em `SECURITY.md` e `docs/SECURITY_REVIEW.md`.
