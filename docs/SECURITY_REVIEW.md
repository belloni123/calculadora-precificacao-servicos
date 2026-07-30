# Revisao de seguranca

## Escopo

Revisao manual do SaaS Next.js, incluindo autenticacao, painel admin, API publica, webhook Kiwify, SMTP, Docker/Coolify e configuracoes de borda recomendadas para Cloudflare.

## Ameacas principais

- Brute force contra login e recuperacao de senha.
- CSRF em rotas autenticadas por cookie.
- Uso indevido da API publica por chave vazada.
- Webhooks falsos criando ou bloqueando clientes.
- Exposicao de segredos no frontend, logs ou GitHub.
- Clickjacking, MIME sniffing, scripts externos e downgrade HTTP.

## Hardening aplicado

- Middleware global com headers de seguranca:
  - `Content-Security-Policy`
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy`
  - `Cross-Origin-Opener-Policy`
  - `Cross-Origin-Resource-Policy`
  - HSTS em producao
- Rate limit por IP para login, recuperacao, reset, admin API, API publica e webhooks.
- Rate limit adicional por e-mail/IP no login.
- Checagem de origem para mutacoes autenticadas.
- Content-Type JSON obrigatorio para chamadas API com corpo.
- Senha forte obrigatoria em reset, admin e API publica.
- `AUTH_SECRET` obrigatorio e forte em producao.
- Cookie de sessao endurecido com `httpOnly`, `secure`, `sameSite=strict`, `priority=high`.
- Token Kiwify comparado em tempo constante.
- API keys armazenadas apenas como hash.
- Senha SMTP nao e reenviada ao navegador depois de salva.
- Senha SMTP salva no painel e criptografada no banco com `SETTINGS_ENCRYPTION_KEY` ou `AUTH_SECRET`.
- Senha temporaria so volta na resposta quando e-mail estiver desativado ou falhar.
- Healthcheck em `/api/health`.

## Riscos residuais

- O rate limit do app e em memoria. Para multiplos containers, aplicar rate limit tambem no Cloudflare.
- CSP ainda permite inline script/style porque Next.js injeta scripts de hidratacao. A borda continua bloqueando scripts remotos.
- SQLite e adequado para MVP em single-container. Para alto volume, migrar para Postgres gerenciado pelo proprio Coolify.
- Webhook Kiwify depende do token configurado no painel. Troque o token se ele for compartilhado fora do admin.

## Checklist antes de producao

- Configurar `AUTH_SECRET` com `openssl rand -hex 32`.
- Configurar `SETTINGS_ENCRYPTION_KEY` com `openssl rand -hex 32`.
- Configurar `ADMIN_PASSWORD` no Coolify, nao no GitHub.
- Configurar dominio `https://calculadora.agenciab16.com.br`.
- Gerar token do webhook no admin e cadastrar na Kiwify.
- Gerar API key apenas para integracoes confiaveis.
- Configurar SMTP e enviar teste.
- Ativar WAF/rate limits no Cloudflare para rotas sensiveis.
