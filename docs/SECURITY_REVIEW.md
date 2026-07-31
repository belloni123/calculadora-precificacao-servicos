# Revisão de segurança

## Escopo

Revisão manual do SaaS Next.js, incluindo autenticação, painel admin, API pública, webhook da Kiwify, SMTP, Docker/Coolify e configurações de borda recomendadas para o Cloudflare.

## Ameaças principais

- Ataques de força bruta contra login e recuperação de senha.
- CSRF em rotas autenticadas por cookie.
- Uso indevido da API pública por chave vazada.
- Webhooks falsos criando ou bloqueando clientes.
- Exposição de segredos no frontend, logs ou GitHub.
- Clickjacking, MIME sniffing, scripts externos e downgrade HTTP.

## Hardening aplicado

- Middleware global com cabeçalhos de segurança:
  - `Content-Security-Policy`
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy`
  - `Cross-Origin-Opener-Policy`
  - `Cross-Origin-Resource-Policy`
  - HSTS em produção
- Limite de requisições por IP para login, recuperação, redefinição de senha, API admin, API pública e webhooks.
- Limite de requisições adicional por e-mail/IP no login.
- Checagem de origem para mutações autenticadas.
- `Content-Type` JSON obrigatório para chamadas de API com corpo.
- Senha forte obrigatória em redefinições, no admin e na API pública.
- `AUTH_SECRET` obrigatório e forte em produção.
- Cookie de sessão endurecido com `httpOnly`, `secure`, `sameSite=strict`, `priority=high`.
- Token Kiwify comparado em tempo constante.
- API keys armazenadas apenas como hash.
- A senha SMTP não é reenviada ao navegador depois de salva.
- A senha SMTP salva no painel é criptografada no banco com `SETTINGS_ENCRYPTION_KEY` ou `AUTH_SECRET`.
- A senha temporária só volta na resposta quando o e-mail estiver desativado ou falhar.
- Healthcheck em `/api/health`.

## Riscos residuais

- O limite de requisições do app é mantido em memória. Para múltiplos containers, aplique esse limite também no Cloudflare.
- CSP ainda permite inline script/style porque Next.js injeta scripts de hidratacao. A borda continua bloqueando scripts remotos.
- SQLite é adequado para um MVP com um único container. Para alto volume, migre para Postgres gerenciado pelo próprio Coolify.
- Webhook Kiwify depende do token configurado no painel. Troque o token se ele for compartilhado fora do admin.

## Checklist antes da produção

- Configurar `AUTH_SECRET` com `openssl rand -hex 32`.
- Configurar `SETTINGS_ENCRYPTION_KEY` com `openssl rand -hex 32`.
- Configurar `ADMIN_PASSWORD` no Coolify, não no GitHub.
- Configurar o domínio `https://calculadora.agenciab16.com.br`.
- Gerar token do webhook no admin e cadastrar na Kiwify.
- Gerar uma chave de API apenas para integrações confiáveis.
- Configurar SMTP e enviar teste.
- Ativar WAF e limites de requisições no Cloudflare para rotas sensíveis.
