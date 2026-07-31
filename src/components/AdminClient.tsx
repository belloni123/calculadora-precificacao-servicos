"use client";

import {
  Calculator,
  Check,
  Clipboard,
  Copy,
  ExternalLink,
  Gift,
  KeyRound,
  Loader2,
  Plus,
  Save,
  Search,
  ServerCog,
  Shield,
  ShieldCheck,
  UserCog,
  Users,
  X
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { LogoutButton } from "@/components/LogoutButton";
import { ThemeToggle } from "@/components/ThemeToggle";

type UserStatus = "ACTIVE" | "BLOCKED" | "PENDING";
type TenantStatus = "ACTIVE" | "BLOCKED" | "EXPIRED" | "PENDING";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  cpf: string | null;
  phone: string | null;
  role: "ADMIN" | "USER";
  status: UserStatus;
  createdAt: string;
  lastLoginAt: string | null;
  tenant: {
    id: string;
    name: string;
    email: string;
    document: string | null;
    phone: string | null;
    status: TenantStatus;
    accessEndsAt: string | null;
    kiwifySubscriptionId: string | null;
  } | null;
};

type AdminStats = {
  users: number;
  activeTenants: number;
  blockedTenants: number;
  events: number;
};

type AdminSettings = Record<string, string | number | boolean>;
type ApiKey = {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  active: boolean;
  lastUsedAt: string | null;
  createdAt: string;
};
type UserDraftPatch = Omit<Partial<AdminUser>, "tenant"> & {
  tenant?: Partial<NonNullable<AdminUser["tenant"]>> | null;
};

type AdminClientProps = {
  initialUsers: AdminUser[];
  initialUsersTotal: number;
  initialStats: AdminStats;
  initialSettings: AdminSettings;
  initialApiKeys: ApiKey[];
};

type MessageTone = "success" | "danger";

function dateValue(date: string | null | undefined) {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

export function AdminClient({ initialUsers, initialUsersTotal, initialStats, initialSettings, initialApiKeys }: AdminClientProps) {
  const [tab, setTab] = useState<"users" | "settings" | "webhook" | "api">("users");
  const [users, setUsers] = useState(initialUsers);
  const [usersTotal, setUsersTotal] = useState(initialUsersTotal);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [createdPassword, setCreatedPassword] = useState<{ email: string; password: string } | null>(null);
  const [settings, setSettings] = useState(initialSettings);
  const [apiKeys, setApiKeys] = useState<ApiKey[]>(initialApiKeys);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newApiToken, setNewApiToken] = useState<string | null>(null);
  const [webhookBusy, setWebhookBusy] = useState(false);
  const [smtpTesting, setSmtpTesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<MessageTone>("success");

  const endpoint = useMemo(() => {
    const base = String(settings["app.domain"] || "https://calculadora.agenciab16.com.br").replace(/\/$/, "");
    return `${base}/api/webhooks/kiwify`;
  }, [settings]);
  const webhookToken = String(settings["kiwify.webhookToken"] || "");

  function showMessage(text: string, tone: MessageTone = "success") {
    setMessage(text);
    setMessageTone(tone);
  }

  async function refreshUsers(query = searchTerm, signal?: AbortSignal) {
    const params = new URLSearchParams();
    const trimmed = query.trim();
    if (trimmed) params.set("q", trimmed);
    const queryString = params.toString();

    setSearchingUsers(true);
    const response = await fetch(`/api/admin/users${queryString ? `?${queryString}` : ""}`, { signal });
    const data = await response.json().catch(() => ({}));
    if (response.ok) {
      setUsers(data.users || []);
      setUsersTotal(Number(data.total || 0));
    }
    setSearchingUsers(false);
    return response.ok;
  }

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      refreshUsers(searchTerm, controller.signal).catch((error) => {
        if (error?.name !== "AbortError") {
          setSearchingUsers(false);
          showMessage("Não foi possível pesquisar usuários.", "danger");
        }
      });
    }, 300);

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [searchTerm]);

  function updateUserDraft(id: string, patch: UserDraftPatch) {
    setUsers((current) =>
      current.map((user) =>
        user.id === id
          ? {
              ...user,
              ...patch,
              tenant: user.tenant && patch.tenant ? { ...user.tenant, ...patch.tenant } : user.tenant
            }
          : user
      )
    );
  }

  async function saveUser(user: AdminUser) {
    setSavingId(user.id);
    const password = (document.getElementById(`password-${user.id}`) as HTMLInputElement | null)?.value || "";
    const response = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: user.name,
        email: user.email,
        cpf: user.cpf || "",
        phone: user.phone || "",
        userStatus: user.status,
        tenantStatus: user.tenant?.status,
        accessEndsAt: user.tenant?.accessEndsAt ? dateValue(user.tenant.accessEndsAt) : null,
        password
      })
    });
    setSavingId(null);
    showMessage(response.ok ? "Usuário atualizado." : "Não foi possível salvar o usuário.", response.ok ? "success" : "danger");
    const input = document.getElementById(`password-${user.id}`) as HTMLInputElement | null;
    if (input) input.value = "";
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingSettings(true);
    const form = new FormData(event.currentTarget);
    const smtpSecurity = String(form.get("smtp.security") || "ssl");
    const payload = {
      "app.domain": String(form.get("app.domain") || ""),
      "support.whatsapp": String(form.get("support.whatsapp") || ""),
      "kiwify.webhookToken": String(form.get("kiwify.webhookToken") || ""),
      "smtp.host": String(form.get("smtp.host") || ""),
      "smtp.port": Number(form.get("smtp.port") || 465),
      "smtp.secure": smtpSecurity === "ssl",
      "smtp.security": smtpSecurity,
      "smtp.user": String(form.get("smtp.user") || ""),
      "smtp.pass": String(form.get("smtp.pass") || ""),
      "smtp.fromName": String(form.get("smtp.fromName") || ""),
      "smtp.fromEmail": String(form.get("smtp.fromEmail") || "")
    };
    const response = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.settings) setSettings(data.settings);
    setSavingSettings(false);
    showMessage(response.ok ? "Configurações salvas." : "Não foi possível salvar as configurações.", response.ok ? "success" : "danger");
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const email = String(form.get("email") || "");
    const response = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: String(form.get("name") || ""),
        email,
        cpf: String(form.get("cpf") || ""),
        phone: String(form.get("phone") || ""),
        accessEndsAt: String(form.get("accessEndsAt") || ""),
        password: String(form.get("password") || "") || undefined,
        freeAccess: true,
        sendEmail: form.get("sendEmail") === "on"
      })
    });
    const data = await response.json().catch(() => ({}));
    setCreating(false);
    if (response.ok) {
      setCreatedPassword(data.temporaryPassword ? { email, password: data.temporaryPassword } : null);
      setSearchTerm("");
      await refreshUsers("");
      formElement.reset();
      showMessage("Acesso gratuito criado.");
    } else {
      showMessage(data.error || "Não foi possível criar o usuário.", "danger");
    }
  }

  async function copyEndpoint() {
    await copyText(endpoint, "URL copiada.");
  }

  async function copyText(value: string, label = "Copiado.") {
    if (!value) {
      showMessage("Gere o token antes de copiá-lo.", "danger");
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      showMessage(label);
    } catch {
      showMessage("Não foi possível copiar. Selecione o conteúdo e copie manualmente.", "danger");
    }
  }

  async function generateWebhook() {
    if (webhookToken) {
      const confirmed = window.confirm(
        "Gerar um novo token invalida o token atual. Depois, será necessário atualizar o webhook na Kiwify. Deseja continuar?"
      );
      if (!confirmed) return;
    }

    setWebhookBusy(true);
    const response = await fetch("/api/admin/webhook/config", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    setWebhookBusy(false);
    if (response.ok) {
      setSettings(data.settings || settings);
      showMessage("Token gerado. Agora cadastre a URL e o token na Kiwify.");
      return;
    }
    showMessage(data.error || "Não foi possível gerar o token.", "danger");
  }

  async function testWebhook() {
    setWebhookBusy(true);
    const response = await fetch("/api/admin/webhook/test", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    setWebhookBusy(false);
    showMessage(
      response.ok ? `Webhook validado com o cliente de teste ${data.testEmail}.` : data.error || "Falha no teste do webhook.",
      response.ok ? "success" : "danger"
    );
  }

  async function testSmtp() {
    setSmtpTesting(true);
    const response = await fetch("/api/admin/settings/test-smtp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: String(settings["smtp.fromEmail"] || settings["smtp.user"] || "") || undefined })
    });
    const data = await response.json().catch(() => ({}));
    setSmtpTesting(false);
    showMessage(response.ok ? "E-mail de teste enviado." : data.error || "Não foi possível enviar o teste SMTP.", response.ok ? "success" : "danger");
  }

  async function createApiKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: String(form.get("name") || ""),
        scopes: ["customers:read", "customers:write"]
      })
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) {
      setApiKeys((current) => [data.key, ...current]);
      setNewApiToken(data.token);
      event.currentTarget.reset();
      showMessage("Chave criada. Copie-a agora, pois ela não será exibida novamente.");
      return;
    }
    showMessage(data.error || "Não foi possível criar a chave.", "danger");
  }

  async function revokeApiKey(key: ApiKey) {
    const response = await fetch(`/api/admin/api-keys/${key.id}`, { method: "DELETE" });
    if (response.ok) {
      setApiKeys((current) => current.map((item) => (item.id === key.id ? { ...item, active: false } : item)));
      showMessage("Chave revogada.");
      return;
    }
    showMessage("Não foi possível revogar a chave.", "danger");
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="header-brand">
          <BrandLogo />
          <p className="eyebrow">Painel administrativo</p>
          <span className="subtle-text">Usuários, assinaturas, SMTP e webhook da Kiwify</span>
        </div>
        <div className="header-actions">
          <a className="btn ghost" href="/dashboard">
            <Calculator size={17} />
            Calculadora
          </a>
          <ThemeToggle />
          <LogoutButton className="btn ghost" />
        </div>
      </header>

      <section className="stats-grid">
        <Stat label="Clientes" value={initialStats.users} icon={<Users size={19} />} />
        <Stat label="Ativos" value={initialStats.activeTenants} icon={<Check size={19} />} />
        <Stat label="Bloqueados" value={initialStats.blockedTenants} icon={<Shield size={19} />} />
        <Stat label="Webhooks" value={initialStats.events} icon={<ServerCog size={19} />} />
      </section>

      <nav className="tabs">
        <button className={tab === "users" ? "active" : ""} type="button" onClick={() => setTab("users")}>
          <UserCog size={18} />
          Usuários
        </button>
        <button className={tab === "settings" ? "active" : ""} type="button" onClick={() => setTab("settings")}>
          <ServerCog size={18} />
          Configurações
        </button>
        <button className={tab === "webhook" ? "active" : ""} type="button" onClick={() => setTab("webhook")}>
          <KeyRound size={18} />
          Webhook
        </button>
        <button className={tab === "api" ? "active" : ""} type="button" onClick={() => setTab("api")}>
          <Copy size={18} />
          API aberta
        </button>
      </nav>

      {message ? <div className={`toast ${messageTone}`}>{message}</div> : null}

      {tab === "users" ? (
        <div className="stack animate-in">
          <section className="panel">
            <div className="panel-title">
              <Gift size={18} />
              <h2>Adicionar acesso gratuito</h2>
            </div>
            <form className="admin-create-grid" onSubmit={createUser}>
              <input name="name" placeholder="Nome" required />
              <input name="email" placeholder="E-mail" type="email" required />
              <input name="cpf" placeholder="CPF" />
              <input name="phone" placeholder="Telefone" />
              <label className="field admin-date-field">
                <span>Validade do acesso</span>
                <input name="accessEndsAt" type="date" />
              </label>
              <input name="password" placeholder="Senha forte (opcional)" />
              <label className="check-row free-access-check">
                <input name="freeAccess" type="checkbox" checked readOnly />
                Acesso gratuito
              </label>
              <label className="check-row">
                <input name="sendEmail" type="checkbox" defaultChecked />
                Enviar e-mail
              </label>
              <button className="btn primary" disabled={creating}>
                {creating ? <Loader2 className="spin" size={17} /> : <Gift size={17} />}
                Liberar acesso
              </button>
            </form>
            {createdPassword ? (
              <div className="secret-box compact-secret">
                <span>Senha temporária para {createdPassword.email}</span>
                <code>{createdPassword.password}</code>
                <button className="btn ghost" type="button" onClick={() => copyText(createdPassword.password, "Senha copiada.")}>
                  <Clipboard size={17} />
                  Copiar senha
                </button>
              </div>
            ) : null}
          </section>

          <section className="panel">
            <div className="admin-users-toolbar">
              <label className="search-box user-search">
                <Search size={17} />
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Pesquisar por nome, e-mail, CPF ou telefone"
                />
              </label>
              <span className="users-summary">
                {searchingUsers ? <Loader2 className="spin" size={15} /> : null}
                {usersTotal > users.length ? `Mostrando ${users.length} de ${usersTotal}` : `${users.length} usuário${users.length === 1 ? "" : "s"}`}
              </span>
              {searchTerm ? (
                <button className="icon-btn" type="button" onClick={() => setSearchTerm("")} aria-label="Limpar pesquisa">
                  <X size={16} />
                </button>
              ) : null}
            </div>
            <div className="admin-users">
              {users.length ? users.map((user) => (
                <div className="admin-user-row" key={user.id}>
                  <div className="user-role">
                    <strong>{user.role}</strong>
                    <span>
                      {user.role === "ADMIN"
                        ? "Admin"
                        : user.tenant?.kiwifySubscriptionId
                          ? "Kiwify"
                          : "Acesso manual gratuito"}
                    </span>
                    <span>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString("pt-BR") : "Sem login"}</span>
                  </div>
                  <input value={user.name} onChange={(event) => updateUserDraft(user.id, { name: event.target.value })} />
                  <input value={user.email} onChange={(event) => updateUserDraft(user.id, { email: event.target.value })} />
                  <input value={user.cpf || ""} placeholder="CPF" onChange={(event) => updateUserDraft(user.id, { cpf: event.target.value })} />
                  <input value={user.phone || ""} placeholder="Telefone" onChange={(event) => updateUserDraft(user.id, { phone: event.target.value })} />
                  <select value={user.status} onChange={(event) => updateUserDraft(user.id, { status: event.target.value as UserStatus })}>
                    <option value="ACTIVE">Ativo</option>
                    <option value="BLOCKED">Bloqueado</option>
                    <option value="PENDING">Pendente</option>
                  </select>
                  {user.tenant && user.role !== "ADMIN" ? (
                    <>
                      <select
                        value={user.tenant.status}
                        onChange={(event) => updateUserDraft(user.id, { tenant: { status: event.target.value as TenantStatus } })}
                      >
                        <option value="ACTIVE">Conta ativa</option>
                        <option value="BLOCKED">Conta bloqueada</option>
                        <option value="EXPIRED">Conta vencida</option>
                        <option value="PENDING">Conta pendente</option>
                      </select>
                      <input
                        type="date"
                        value={dateValue(user.tenant.accessEndsAt)}
                        onChange={(event) =>
                          updateUserDraft(user.id, {
                            tenant: {
                              accessEndsAt: event.target.value ? new Date(event.target.value).toISOString() : null
                            }
                          })
                        }
                      />
                    </>
                  ) : (
                    <>
                      <span className="muted-cell">Admin</span>
                      <span className="muted-cell">Sem vencimento</span>
                    </>
                  )}
                  <input id={`password-${user.id}`} placeholder="Nova senha" />
                  <button className="icon-btn" type="button" onClick={() => saveUser(user)} aria-label="Salvar usuário">
                    {savingId === user.id ? <span className="mini-loader" /> : <Save size={16} />}
                  </button>
                </div>
              )) : (
                <div className="empty-state">Nenhum usuário encontrado.</div>
              )}
            </div>
          </section>
        </div>
      ) : null}

      {tab === "settings" ? (
        <section className="panel animate-in">
          <div className="panel-title">
            <ServerCog size={18} />
            <h2>SMTP Google Workspace</h2>
          </div>
          <form className="settings-grid" onSubmit={saveSettings}>
            <label className="field">
              <span>Domínio</span>
              <input name="app.domain" defaultValue={String(settings["app.domain"] || "")} />
            </label>
            <label className="field">
              <span>WhatsApp de suporte</span>
              <input name="support.whatsapp" defaultValue={String(settings["support.whatsapp"] || "")} placeholder="5599999999999" />
            </label>
            <label className="field">
              <span>Servidor SMTP</span>
              <input name="smtp.host" defaultValue={String(settings["smtp.host"] || "")} />
            </label>
            <label className="field">
              <span>Porta SMTP</span>
              <input name="smtp.port" type="number" defaultValue={Number(settings["smtp.port"] || 465)} />
            </label>
            <label className="field">
              <span>Segurança</span>
              <select name="smtp.security" defaultValue={String(settings["smtp.security"] || (settings["smtp.secure"] ? "ssl" : "tls"))}>
                <option value="ssl">SSL</option>
                <option value="tls">TLS / STARTTLS</option>
                <option value="none">Sem segurança</option>
              </select>
            </label>
            <label className="field">
              <span>Usuário SMTP</span>
              <input name="smtp.user" defaultValue={String(settings["smtp.user"] || "")} />
            </label>
            <label className="field">
              <span>Senha SMTP</span>
              <input name="smtp.pass" type="password" defaultValue={String(settings["smtp.pass"] || "")} />
            </label>
            <label className="field">
              <span>Nome do remetente</span>
              <input name="smtp.fromName" defaultValue={String(settings["smtp.fromName"] || "")} />
            </label>
            <label className="field">
              <span>E-mail do remetente</span>
              <input name="smtp.fromEmail" defaultValue={String(settings["smtp.fromEmail"] || "")} />
            </label>
            <button className="btn primary" disabled={savingSettings}>
              {savingSettings ? <Loader2 className="spin" size={17} /> : <Save size={17} />}
              Salvar configurações
            </button>
            <button className="btn ghost" type="button" disabled={smtpTesting} onClick={testSmtp}>
              {smtpTesting ? <Loader2 className="spin" size={17} /> : <ServerCog size={17} />}
              Testar SMTP
            </button>
          </form>
        </section>
      ) : null}

      {tab === "webhook" ? (
        <section className="panel webhook-panel animate-in">
          <div className="panel-title">
            <KeyRound size={18} />
            <h2>Integração com a Kiwify</h2>
          </div>
          <div className="webhook-explainer">
            <ShieldCheck size={20} />
            <div>
              <strong>O token é a senha de segurança do webhook.</strong>
              <p>
                A calculadora compara esse token com o valor enviado pela Kiwify. Assim, chamadas falsas não conseguem criar, renovar ou bloquear acessos.
              </p>
            </div>
          </div>

          <ol className="webhook-steps">
            <li className="webhook-step">
              <span className="webhook-step-number">1</span>
              <div className="webhook-step-content">
                <h3>Gere o token de segurança</h3>
                <p>Faça isso uma única vez. Gere outro token somente se precisar substituir o atual.</p>
                <div className="webhook-actions">
                  <button className={webhookToken ? "btn ghost" : "btn primary"} type="button" disabled={webhookBusy} onClick={generateWebhook}>
                    {webhookBusy ? <Loader2 className="spin" size={17} /> : <KeyRound size={17} />}
                    {webhookToken ? "Trocar token" : "Gerar token"}
                  </button>
                  <span className={webhookToken ? "status-pill active" : "status-pill pending"}>
                    {webhookToken ? "Token gerado" : "Token pendente"}
                  </span>
                </div>
              </div>
            </li>

            <li className="webhook-step">
              <span className="webhook-step-number">2</span>
              <div className="webhook-step-content">
                <h3>Cadastre o webhook na Kiwify</h3>
                <p>
                  Na Kiwify, acesse <strong>Apps → Webhooks → Criar Webhook</strong>. Escolha o produto e cole os dois dados abaixo nos campos correspondentes.
                </p>

                <div className="webhook-field">
                  <span>Campo URL na Kiwify</span>
                  <div className="copy-row">
                    <code>{endpoint}</code>
                    <button className="btn ghost" type="button" onClick={copyEndpoint}>
                      <Clipboard size={17} />
                      Copiar URL
                    </button>
                  </div>
                </div>

                <div className="webhook-field">
                  <span>Campo Token na Kiwify</span>
                  <div className="copy-row">
                    <code className={!webhookToken ? "webhook-token-empty" : ""}>
                      {webhookToken || "Primeiro, gere o token no passo 1"}
                    </code>
                    <button
                      className="btn ghost"
                      type="button"
                      disabled={!webhookToken}
                      onClick={() => copyText(webhookToken, "Token copiado.")}
                    >
                      <Clipboard size={17} />
                      Copiar token
                    </button>
                  </div>
                </div>

                <a
                  className="webhook-help-link"
                  href="https://ajuda.kiwify.com.br/pt-br/article/como-funcionam-os-webhooks-2ydtgl/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver instruções oficiais da Kiwify
                  <ExternalLink size={15} />
                </a>
              </div>
            </li>

            <li className="webhook-step">
              <span className="webhook-step-number">3</span>
              <div className="webhook-step-content">
                <h3>Selecione os eventos e teste</h3>
                <p>Marque estes eventos ao criar o webhook na Kiwify:</p>
                <div className="trigger-list">
                  {["compra_aprovada", "subscription_renewed", "subscription_canceled", "subscription_late", "compra_reembolsada", "chargeback"].map(
                    (trigger) => (
                      <span key={trigger}>{trigger}</span>
                    )
                  )}
                </div>
                <button className="btn primary webhook-test-button" type="button" disabled={webhookBusy || !webhookToken} onClick={testWebhook}>
                  {webhookBusy ? <Loader2 className="spin" size={17} /> : <ServerCog size={17} />}
                  Testar integração
                </button>
              </div>
            </li>
          </ol>
        </section>
      ) : null}

      {tab === "api" ? (
        <section className="panel webhook-panel animate-in">
          <div className="panel-title">
            <Copy size={18} />
            <h2>API aberta</h2>
          </div>
          <p className="panel-copy">
            Use uma chave Bearer para criar, consultar, bloquear ou reativar clientes por integrações externas.
          </p>
          <form className="api-key-form" onSubmit={createApiKey}>
            <input name="name" placeholder="Nome da integração. Ex.: Parceiro externo" required />
            <button className="btn primary">
              <Plus size={17} />
              Criar chave
            </button>
          </form>
          {newApiToken ? (
            <div className="secret-box">
              <span>Copie esta chave agora</span>
              <code>{newApiToken}</code>
              <button className="btn ghost" type="button" onClick={() => copyText(newApiToken, "Chave copiada.")}>
                <Clipboard size={17} />
                Copiar chave
              </button>
            </div>
          ) : null}
          <div className="api-doc-grid">
            <div>
              <strong>Criar cliente</strong>
              <code>{`POST ${String(settings["app.domain"] || "https://calculadora.agenciab16.com.br").replace(/\/$/, "")}/api/public/v1/customers`}</code>
            </div>
            <div>
              <strong>Consultar clientes</strong>
              <code>{`GET ${String(settings["app.domain"] || "https://calculadora.agenciab16.com.br").replace(/\/$/, "")}/api/public/v1/customers?email=cliente@email.com`}</code>
            </div>
            <div>
              <strong>Cabeçalho</strong>
              <code>Authorization: Bearer SUA_CHAVE_API</code>
            </div>
          </div>
          <div className="api-keys">
            {apiKeys.map((key) => (
              <div className="api-key-row" key={key.id}>
                <div>
                  <strong>{key.name}</strong>
                  <span>{key.prefix}... · {key.scopes.join(", ")}</span>
                </div>
                <span className={key.active ? "status-pill active" : "status-pill blocked"}>{key.active ? "Ativa" : "Revogada"}</span>
                <span>{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleDateString("pt-BR") : "Sem uso"}</span>
                <button className="btn ghost" type="button" disabled={!key.active} onClick={() => revokeApiKey(key)}>
                  Revogar
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="stat-card">
      <span>{icon}</span>
      <div>
        <strong>{value}</strong>
        <p>{label}</p>
      </div>
    </div>
  );
}
