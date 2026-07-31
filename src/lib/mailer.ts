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
  const fromName = String(settings["smtp.fromName"] || process.env.SMTP_FROM_NAME || "Calculadora de Precificação");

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
  const safeEmail = escapeHtml(input.to);
  const safePassword = escapeHtml(input.password);
  const safeLoginUrl = escapeHtml(loginUrl);

  await transport.transporter.sendMail({
    to: input.to,
    from: transport.from,
    subject: "Parabéns! Seu acesso à CPS está pronto",
    text: `Olá, ${input.name}.\n\nParabéns pela sua aquisição! É um prazer receber você na Calculadora de Precificação de Serviços (CPS).\n\nSeu acesso já está disponível:\n\nLink de login: ${loginUrl}\nE-mail: ${input.to}\nSenha temporária: ${input.password}\n\nPor segurança, recomendamos que você altere a senha após o primeiro acesso.\n\nEsperamos que a CPS ajude você a precificar seus serviços com mais clareza e segurança.\n\nAtenciosamente,\nEquipe CPS`,
    html: `
      <div style="margin:0;background:#f4f5f7;padding:32px 16px;font-family:Arial,sans-serif;color:#2b2b2b;line-height:1.6">
        <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e1e3e6;border-radius:8px;overflow:hidden">
          <div style="background:#2b2b2b;padding:20px 28px;color:#ffffff">
            <strong style="font-size:22px;color:#f7c515">CPS</strong>
            <span style="display:block;margin-top:3px;font-size:13px;color:#d1d1d1">Calculadora de Precificação de Serviços</span>
          </div>
          <div style="padding:28px">
            <h1 style="font-size:24px;line-height:1.25;margin:0 0 16px;color:#2b2b2b">Parabéns! Seu acesso está pronto.</h1>
            <p>Olá, ${safeName}.</p>
            <p>É um prazer receber você na CPS. Sua conta foi criada e a plataforma já está disponível.</p>
            <div style="margin:22px 0;padding:18px;background:#f7f7f7;border-left:4px solid #f7c515;border-radius:6px">
              <p style="margin:0 0 8px"><strong>Link de login:</strong><br><a href="${safeLoginUrl}" style="color:#2b2b2b">${safeLoginUrl}</a></p>
              <p style="margin:0 0 8px"><strong>E-mail:</strong><br>${safeEmail}</p>
              <p style="margin:0"><strong>Senha temporária:</strong><br><span style="font-family:monospace;font-size:16px">${safePassword}</span></p>
            </div>
            <p style="margin:22px 0"><a href="${safeLoginUrl}" style="display:inline-block;background:#f7c515;color:#2b2b2b;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:6px">Acessar a plataforma</a></p>
            <p style="font-size:13px;color:#62656a">Por segurança, recomendamos que você altere a senha após o primeiro acesso.</p>
            <p>Esperamos que a CPS ajude você a precificar seus serviços com mais clareza e segurança.</p>
            <p style="margin-bottom:0">Atenciosamente,<br><strong>Equipe CPS</strong></p>
          </div>
        </div>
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
    subject: "Redefinição de senha",
    text: `Olá, ${input.name}.\n\nRedefina sua senha aqui: ${resetUrl}\n\nEste link expira em 1 hora.`,
    html: `
      <div style="font-family:Arial,sans-serif;color:#111827;line-height:1.6">
        <h1 style="font-size:22px;margin:0 0 12px">Redefina sua senha</h1>
        <p>Olá, ${escapeHtml(input.name || "cliente")}.</p>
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
    subject: "Teste SMTP - Calculadora de Precificação",
    text: "Se você recebeu este e-mail, o SMTP da Calculadora de Precificação de Serviços está funcionando.",
    html: `
      <div style="font-family:Arial,sans-serif;color:#2b2b2b;line-height:1.6">
        <h1 style="font-size:22px;margin:0 0 12px">SMTP funcionando</h1>
        <p>Este e-mail confirma que a configuração SMTP da Calculadora de Precificação de Serviços está ativa.</p>
      </div>
    `
  });

  return { sent: true };
}
