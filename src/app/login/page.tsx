import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AuthForms";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getCurrentUser, hasActiveAccess } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user && hasActiveAccess(user)) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");

  return (
    <main className="auth-page">
      <div className="auth-topbar">
        <BrandLogo compact />
        <ThemeToggle />
      </div>
      <LoginForm />
    </main>
  );
}
