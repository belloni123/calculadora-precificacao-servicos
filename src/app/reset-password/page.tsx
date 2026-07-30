import Link from "next/link";
import { ResetPasswordForm } from "@/components/AuthForms";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { token = "" } = await searchParams;

  return (
    <main className="auth-page">
      <div className="auth-topbar">
        <BrandLogo compact />
        <ThemeToggle />
      </div>
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <section className="auth-panel animate-in">
          <BrandLogo />
          <div className="auth-title">
            <h1>Link invalido</h1>
            <span>Solicite uma nova redefinicao de senha.</span>
          </div>
          <Link className="btn primary full" href="/forgot-password">
            Recuperar senha
          </Link>
        </section>
      )}
    </main>
  );
}
