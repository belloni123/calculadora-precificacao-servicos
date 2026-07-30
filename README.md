# Calculadora de Precificacao de Servicos

SaaS multi-tenant para precificacao de servicos da Agencia B16, com login por cliente, painel administrativo, almoxarifado, temas claro/escuro, SMTP configuravel e sincronizacao de acesso via webhook da Kiwify.

## Stack

- Next.js
- Prisma Client
- SQLite persistido em volume no Coolify
- Nodemailer para SMTP Google Workspace
- Cookies JWT com `jose`
- Icones com `lucide-react` e `react-icons`

## Identidade visual

- Logo horizontal: `public/logo.svg`
- Icone/fav icon: `public/icon.svg`
- Cores principais: branco, chumbo `#2B2B2B` e amarelo ouro `#D6A11E`
- Verde e vermelho ficam reservados para situacoes positivas, alertas e erros.

## Rodar localmente

```bash
npm install
DATABASE_URL='file:./dev.db' npm run db:init
DATABASE_URL='file:./dev.db' AUTH_SECRET='local-dev-secret-local-dev-secret-local-dev-secret' CREATE_DEMO_USER='true' npm run seed
DATABASE_URL='file:./dev.db' AUTH_SECRET='local-dev-secret-local-dev-secret-local-dev-secret' NEXT_PUBLIC_APP_URL='http://localhost:3000' npm run dev
```

Acesso administrativo:

- Admin: `felipe@agenciab16.com.br`
- A senha deve ser definida em `ADMIN_PASSWORD` no Coolify. O banco local desta pasta ja foi atualizado com a senha informada na conversa.
- Cliente demo, quando `CREATE_DEMO_USER=true`: `cliente@exemplo.com` / `Cliente@123456`

## Deploy no Coolify

1. Suba este repositorio no GitHub.
2. Crie um recurso no Coolify usando o Dockerfile do repositorio.
3. Configure o dominio `calculadora.agenciab16.com.br`.
4. Configure as variaveis:

```bash
DATABASE_URL=file:/app/data/prod.db
AUTH_SECRET=gere-com-openssl-rand-hex-32
SETTINGS_ENCRYPTION_KEY=gere-outro-valor-com-openssl-rand-hex-32
NEXT_PUBLIC_APP_URL=https://calculadora.agenciab16.com.br
ADMIN_EMAIL=felipe@agenciab16.com.br
ADMIN_PASSWORD=defina-como-secret-no-coolify
CREATE_DEMO_USER=false
```

O `docker-compose.yml` ja declara o volume `calculadora_data` em `/app/data`.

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

O endpoint aceita o token no payload (`token`) ou em header (`x-kiwify-token`, `x-webhook-token` ou `Authorization: Bearer ...`).

## API aberta

No painel admin, abra `API aberta` e crie uma chave. Ela deve ser usada no header:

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

## SMTP

O painel `Configuracoes` permite cadastrar SMTP no estilo de um painel operacional:

- Host
- Porta
- Segurança: SSL, TLS/STARTTLS ou sem segurança
- Usuario
- Senha
- Nome do remetente
- E-mail remetente
- Botao de teste SMTP

## Observacoes

- A Kiwify e a fonte de pagamento/assinatura. O app precisa do proprio banco para usuarios, senhas, tenants, almoxarifado, configuracoes SMTP e historico de webhooks.
- O acesso padrao criado por compra aprovada dura 1 ano quando o payload nao traz data de termino.
- SMTP pode ser configurado pelo painel admin em `Configuracoes`.
- A senha SMTP salva pelo painel e criptografada no banco com `SETTINGS_ENCRYPTION_KEY` ou, na ausencia dela, com `AUTH_SECRET`.
- A revisao de seguranca e checklist de producao ficam em `SECURITY.md` e `docs/SECURITY_REVIEW.md`.
