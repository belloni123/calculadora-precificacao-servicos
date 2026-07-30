# Plano de execucao

## Stack definida

- Next.js full-stack com App Router.
- Prisma Client + SQLite persistido em volume no Coolify.
- Cookies JWT com `jose`.
- Senhas com `bcryptjs`.
- E-mails transacionais com `nodemailer` e SMTP configuravel no painel admin.
- Icones com `lucide-react` e `react-icons` apenas para a marca WhatsApp.

## Escopo do MVP

- Login, logout, recuperacao e redefinicao de senha.
- Tema claro/escuro por usuario no navegador.
- Calculadora responsiva baseada no HTML original.
- Almoxarifado por tenant salvo no banco.
- Admin global para usuarios, status de acesso, troca de senha e configuracoes.
- Webhook Kiwify configuravel no admin para criar/reativar/bloquear acessos.
- API aberta com chaves Bearer para integracoes nativas.
- Botao fixo de suporte via WhatsApp.

## Fluxo Kiwify

1. A Kiwify envia JSON para `https://calculadora.agenciab16.com.br/api/webhooks/kiwify`.
2. Eventos `compra_aprovada` e `subscription_renewed` criam ou reativam tenant e usuario.
3. O acesso e liberado por 1 ano quando o payload nao trouxer uma data de fim.
4. Eventos `subscription_canceled`, `subscription_late`, `compra_reembolsada` e `chargeback` bloqueiam o tenant.
5. Um e-mail de boas-vindas com senha temporaria e enviado para novos usuarios.

## Observacao sobre banco

A Kiwify e a fonte de verdade de pagamento/assinatura, mas ela nao substitui um banco da aplicacao para login, senha, tenants, almoxarifado e configuracoes. Para evitar ferramentas externas, o MVP usa SQLite self-hosted no proprio Coolify.
