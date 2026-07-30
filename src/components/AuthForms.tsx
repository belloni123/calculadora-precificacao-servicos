"use client";

import { ArrowLeft, Loader2, LockKeyhole, Mail } from "lucide-react";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { PasswordInput } from "@/components/PasswordInput";

type Mode = "login" | "forgot" | "reset";

function AuthMessage({ message, tone }: { message: string | null; tone?: "success" | "danger" }) {
  if (!message) return null;
  return <div className={`form-message ${tone === "success" ? "success" : "danger"}`}>{message}</div>;
}

export function LoginForm() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: String(form.get("email") || ""),
        password: String(form.get("password") || "")
      })
    });

    const data = await response.json().catch(() => ({}));
    setLoading(false);

    if (!response.ok) {
      setMessage(data.error || "Nao foi possivel entrar.");
      return;
    }

    window.location.href = data.redirectTo || "/dashboard";
  }

  return (
    <AuthPanel mode="login">
      <form onSubmit={submit} className="auth-form">
        <label className="field">
          <span>E-mail</span>
          <div className="input-wrap">
            <Mail size={17} />
            <input name="email" type="email" autoComplete="email" required placeholder="voce@empresa.com.br" />
          </div>
        </label>
        <PasswordInput label="Senha" name="password" autoComplete="current-password" required placeholder="Sua senha" />
        <AuthMessage message={message} />
        <button className="btn primary full" disabled={loading}>
          {loading ? <Loader2 className="spin" size={18} /> : <LockKeyhole size={18} />}
          Entrar
        </button>
        <Link className="auth-link" href="/forgot-password">
          Esqueci minha senha
        </Link>
      </form>
    </AuthPanel>
  );
}

export function ForgotPasswordForm() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const form = new FormData(event.currentTarget);
    await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: String(form.get("email") || "") })
    });
    setLoading(false);
    setMessage("Se o e-mail existir, enviaremos um link de redefinicao.");
  }

  return (
    <AuthPanel mode="forgot">
      <form onSubmit={submit} className="auth-form">
        <label className="field">
          <span>E-mail</span>
          <div className="input-wrap">
            <Mail size={17} />
            <input name="email" type="email" autoComplete="email" required placeholder="voce@empresa.com.br" />
          </div>
        </label>
        <AuthMessage message={message} tone="success" />
        <button className="btn primary full" disabled={loading}>
          {loading ? <Loader2 className="spin" size={18} /> : <Mail size={18} />}
          Enviar link
        </button>
        <Link className="auth-link inline" href="/login">
          <ArrowLeft size={16} />
          Voltar ao login
        </Link>
      </form>
    </AuthPanel>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") || "");
    const confirm = String(form.get("confirm") || "");

    if (password !== confirm) {
      setLoading(false);
      setMessage("As senhas nao conferem.");
      return;
    }

    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password })
    });
    const data = await response.json().catch(() => ({}));
    setLoading(false);

    if (!response.ok) {
      setMessage(data.error || "Nao foi possivel redefinir.");
      return;
    }

    setSuccess(true);
    setMessage("Senha atualizada com sucesso.");
  }

  return (
    <AuthPanel mode="reset">
      <form onSubmit={submit} className="auth-form">
        <PasswordInput label="Nova senha" name="password" autoComplete="new-password" minLength={8} required />
        <PasswordInput label="Confirmar senha" name="confirm" autoComplete="new-password" minLength={8} required />
        <AuthMessage message={message} tone={success ? "success" : "danger"} />
        <button className="btn primary full" disabled={loading || success}>
          {loading ? <Loader2 className="spin" size={18} /> : <LockKeyhole size={18} />}
          Atualizar senha
        </button>
        {success ? (
          <Link className="auth-link" href="/login">
            Entrar com a nova senha
          </Link>
        ) : null}
      </form>
    </AuthPanel>
  );
}

function AuthPanel({ children, mode }: { children: React.ReactNode; mode: Mode }) {
  const title =
    mode === "login" ? "Acesse sua calculadora" : mode === "forgot" ? "Recuperar senha" : "Criar nova senha";
  const subtitle =
    mode === "login"
      ? "Calculadora de Precificacao de Servicos"
      : mode === "forgot"
        ? "Informe o e-mail usado na compra"
        : "Defina uma senha segura para continuar";

  return (
    <section className="auth-panel animate-in">
      <BrandLogo />
      <div className="auth-title">
        <h1>{title}</h1>
        <span>{subtitle}</span>
      </div>
      {children}
    </section>
  );
}
