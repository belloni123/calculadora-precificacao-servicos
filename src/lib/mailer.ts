import nodemailer from "nodemailer";
import { getSettings } from "@/lib/settings";

type MailResult = {
  sent: boolean;
  reason?: string;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function buildTransport() {
  const settings = await getSettings();
  const host = String(settings["smtp.host"] || process.env.SMTP_HOST || "");
  const port = Number(settings["smtp.port"] || process.env.SMTP_PORT || 465);
  const security = String(settings["smtp.security"] || (Boolean(settings["smtp.secure"]) ? "ssl" : "tls"));
  const secure = security === "ssl";
  const user = String(settings["smtp.user"] || process.env.SMTP_USER || "");
  const pass = String(settings["smtp.pass"] || process.env.SMTP_PASS || "");
  const fromEmail = String(settings["smtp.fromEmail"] || process.env.SMTP_FROM_EMAIL || user);
  const fromName = String(settings["smtp.fromName"] || process.env.SMTP_FROM_NAME || "Calculadora de Precificacao");

  if (!host || !fromEmail) {
    return { ready: false as const, reason: "SMTP sem host ou remetente configurado." };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: security === "tls",
    auth: user && pass ? { user, pass } : undefined
  });

  return {
    ready: true as const,
    transporter,
    from: `"${fromName.replaceAll('"', "'")}" <${fromEmail}>`
  };
}

async function appUrl(path = "") {
  const settings = await getSettings();
  const base = String(settings["app.domain"] || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

export async function sendWelcomeEmail(input: {
  to: string;
  name: string;
  password: string;
}): Promise<MailResult> {
  const transport = await buildTransport();
  if (!transport.ready) return { sent: false, reason: transport.reason };

  const loginUrl = await appUrl("/login");
  const safeName = escapeHtml(input.name || "cliente");
  const safePassword = escapeHtml(input.password);

  await transport.transporter.sendMail({
    to: input.to,
    from: transport.from,
    subject: "Seu acesso a Calculadora de Precificacao de Servicos",
    text: `Ola, ${input.name}.\n\nSeu acesso foi liberado.\n\nLogin: ${input.to}\nSenha temporaria: ${input.password}\n\nAcesse: ${loginUrl}`,
    html: `
      <div style="font-family:Arial,sans-serif;color:#111827;line-height:1.6">
        <h1 style="font-size:22px;margin:0 0 12px">Seu acesso foi liberado</h1>
        <p>Ola, ${safeName}.</p>
        <p>Use os dados abaixo para acessar a Calculadora de Precificacao de Servicos.</p>
        <p><strong>Login:</strong> ${escapeHtml(input.to)}<br><strong>Senha temporaria:</strong> ${safePassword}</p>
        <p><a href="${loginUrl}" style="color:#0f766e;font-weight:bold">Acessar calculadora</a></p>
      </div>
    `
  });

  return { sent: true };
}

export async function sendPasswordResetEmail(input: {
  to: string;
  name: string;
  token: string;
}): Promise<MailResult> {
  const transport = await buildTransport();
  if (!transport.ready) return { sent: false, reason: transport.reason };

  const resetUrl = await appUrl(`/reset-password?token=${encodeURIComponent(input.token)}`);

  await transport.transporter.sendMail({
    to: input.to,
    from: transport.from,
    subject: "Redefinicao de senha",
    text: `Ola, ${input.name}.\n\nRedefina sua senha aqui: ${resetUrl}\n\nEste link expira em 1 hora.`,
    html: `
      <div style="font-family:Arial,sans-serif;color:#111827;line-height:1.6">
        <h1 style="font-size:22px;margin:0 0 12px">Redefina sua senha</h1>
        <p>Ola, ${escapeHtml(input.name || "cliente")}.</p>
        <p>O link abaixo expira em 1 hora.</p>
        <p><a href="${resetUrl}" style="color:#0f766e;font-weight:bold">Criar nova senha</a></p>
      </div>
    `
  });

  return { sent: true };
}

export async function sendSmtpTestEmail(to?: string): Promise<MailResult> {
  const transport = await buildTransport();
  if (!transport.ready) return { sent: false, reason: transport.reason };

  const settings = await getSettings();
  const target = to || String(settings["smtp.fromEmail"] || settings["smtp.user"] || "");
  if (!target) return { sent: false, reason: "Informe um e-mail de destino para teste." };

  await transport.transporter.sendMail({
    to: target,
    from: transport.from,
    subject: "Teste SMTP - Calculadora de Precificacao",
    text: "Se voce recebeu este e-mail, o SMTP da Calculadora de Precificacao de Servicos esta funcionando.",
    html: `
      <div style="font-family:Arial,sans-serif;color:#2b2b2b;line-height:1.6">
        <h1 style="font-size:22px;margin:0 0 12px">SMTP funcionando</h1>
        <p>Este e-mail confirma que a configuracao SMTP da Calculadora de Precificacao de Servicos esta ativa.</p>
      </div>
    `
  });

  return { sent: true };
}
