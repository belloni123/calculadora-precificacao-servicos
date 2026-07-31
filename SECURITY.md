# Security Policy

## Segredos

- Nunca faça commit de `.env`, bancos SQLite de produção, tokens da Kiwify, chaves de API, senhas SMTP ou `AUTH_SECRET`.
- Em produção, configure os segredos pelo Coolify.
- `AUTH_SECRET` precisa ter pelo menos 32 caracteres aleatórios.
- `SETTINGS_ENCRYPTION_KEY` é recomendado para criptografar segredos salvos no painel, como a senha SMTP. Se não for definido, o app usa `AUTH_SECRET`.

## Controles do app

- Cookies de sessão são `httpOnly`, `secure` em produção, `sameSite=strict` e expiram em 8 horas.
- Rotas administrativas exigem usuário `ADMIN`.
- Rotas de cliente exigem tenant ativo e acesso dentro da validade.
- Rotas mutáveis autenticadas passam por checagem de `Origin`/`Referer`.
- Login, recuperação, API pública, admin e webhooks possuem limite de requisições por IP.
- Senhas novas precisam ter ao menos 12 caracteres com letra maiúscula, minúscula, número e símbolo.
- API aberta usa token Bearer armazenado apenas como hash.
- O token da Kiwify é comparado em tempo constante.
- A senha SMTP salva pelo painel é criptografada no banco.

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
- Bloquear países/ASNs indesejados se o público for o Brasil.

## Coolify

Variáveis obrigatórias:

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
