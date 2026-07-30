# Security Policy

## Segredos

- Nunca commitar `.env`, bancos SQLite de producao, tokens da Kiwify, API keys, senhas SMTP ou `AUTH_SECRET`.
- Em producao, configure os segredos pelo Coolify.
- `AUTH_SECRET` precisa ter pelo menos 32 caracteres aleatorios.
- `SETTINGS_ENCRYPTION_KEY` e recomendado para criptografar segredos salvos no painel, como senha SMTP. Se nao for definido, o app usa `AUTH_SECRET`.

## Controles do app

- Cookies de sessao sao `httpOnly`, `secure` em producao, `sameSite=strict` e expiram em 8 horas.
- Rotas administrativas exigem usuario `ADMIN`.
- Rotas de cliente exigem tenant ativo e acesso dentro da validade.
- Rotas mutaveis autenticadas passam por checagem de `Origin`/`Referer`.
- Login, recuperacao, API publica, admin e webhooks possuem rate limit por IP.
- Senhas novas precisam ter ao menos 12 caracteres com maiuscula, minuscula, numero e simbolo.
- API aberta usa token Bearer armazenado apenas como hash.
- Token da Kiwify e comparado em tempo constante.
- Senha SMTP salva pelo painel e criptografada no banco.

## Cloudflare recomendado

- SSL/TLS em modo Full strict.
- Always Use HTTPS.
- Bot Fight Mode ou Turnstile/WAF Challenge para `/login`.
- Rate limit na borda para:
  - `POST /api/auth/login`
  - `POST /api/auth/forgot-password`
  - `POST /api/auth/reset-password`
  - `/api/public/*`
  - `/api/webhooks/kiwify`
- Bloquear paises/ASNs indesejados se o publico for Brasil.

## Coolify

Variaveis obrigatorias:

```bash
DATABASE_URL=file:/app/data/prod.db
AUTH_SECRET=<openssl rand -hex 32>
SETTINGS_ENCRYPTION_KEY=<openssl rand -hex 32>
NEXT_PUBLIC_APP_URL=https://calculadora.agenciab16.com.br
ADMIN_EMAIL=felipe@agenciab16.com.br
ADMIN_PASSWORD=<senha forte>
CREATE_DEMO_USER=false
```

## Relato de incidente

Se houver suspeita de vazamento de token, senha ou acesso indevido:

1. Revogue chaves em `API aberta`.
2. Gere novo token em `Webhook`.
3. Troque `AUTH_SECRET` e force novo deploy.
4. Troque credenciais SMTP e senha administrativa.
5. Verifique eventos em `WebhookEvent` e log do Coolify.
