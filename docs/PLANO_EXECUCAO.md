# Plano de execução

## Stack definida

- Next.js full-stack com App Router.
- Prisma Client + SQLite persistido em volume no Coolify.
- Cookies JWT com `jose`.
- Senhas com `bcryptjs`.
- E-mails transacionais com `nodemailer` e SMTP configurável no painel admin.
- Ícones com `lucide-react` e `react-icons` apenas para a marca do WhatsApp.

## Escopo do MVP

- Login, logout, recuperação e redefinição de senha.
- Tema claro/escuro por usuário no navegador.
- Calculadora responsiva baseada no HTML original.
- Almoxarifado por tenant salvo no banco.
- Admin global para usuários, status de acesso, troca de senha e configurações.
- Webhook da Kiwify configurável no admin para criar, reativar e bloquear acessos.
- API aberta com chaves Bearer para integrações nativas.
- Botão fixo de suporte via WhatsApp.

## Fluxo Kiwify

1. A Kiwify envia JSON para `https://calculadora.agenciab16.com.br/api/webhooks/kiwify`.
2. Eventos `compra_aprovada` e `subscription_renewed` criam ou reativam a conta e o usuário.
3. O acesso é liberado por 1 ano quando o payload não trouxer uma data de fim.
4. Eventos `subscription_canceled`, `subscription_late`, `compra_reembolsada` e `chargeback` bloqueiam a conta.
5. Um e-mail de boas-vindas com senha temporária é enviado para novos usuários.

## Observação sobre o banco

A Kiwify é a fonte de verdade de pagamento/assinatura, mas ela não substitui um banco da aplicação para login, senha, contas, almoxarifado e configurações. Para evitar ferramentas externas, o MVP usa SQLite hospedado no próprio Coolify.
