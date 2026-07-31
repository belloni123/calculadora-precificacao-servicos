import { ShieldCheck, TrendingUp } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-topbar">
        <BrandLogo compact />
        <ThemeToggle />
      </div>

      <div className="auth-shell">
        <section className="auth-story" aria-label="Resumo da precificação">
          <div className="auth-story-copy">
            <span>Precificação inteligente</span>
            <h2>Valorize seu trabalho. Proteja sua margem.</h2>
            <p>Decisões mais claras para serviços mais rentáveis.</p>
          </div>

          <div className="auth-preview" aria-hidden="true">
            <div className="auth-preview-head">
              <span>
                <TrendingUp size={17} />
              </span>
              <p>Preço sugerido</p>
            </div>
            <strong>R$ 4.850</strong>
            <div className="auth-preview-bar">
              <i />
              <b />
              <em />
            </div>
            <dl>
              <div>
                <dt>Custos</dt>
                <dd>48%</dd>
              </div>
              <div>
                <dt>Variáveis</dt>
                <dd>17%</dd>
              </div>
              <div>
                <dt>Margem</dt>
                <dd>35%</dd>
              </div>
            </dl>
          </div>
        </section>

        {children}
      </div>

      <p className="auth-security">
        <ShieldCheck size={16} />
        Ambiente protegido e acesso individual
      </p>
    </main>
  );
}
