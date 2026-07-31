import Link from "next/link";
import { ResetPasswordForm } from "@/components/AuthForms";
import { AuthShell } from "@/components/AuthShell";

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { token = "" } = await searchParams;

  return (
    <AuthShell>
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <section className="auth-panel animate-in">
          <div className="auth-title">
            <h1>Link inválido</h1>
            <span>Solicite uma nova redefinição de senha.</span>
          </div>
          <Link className="btn primary full" href="/forgot-password">
            Recuperar senha
          </Link>
        </section>
      )}
    </AuthShell>
  );
}
