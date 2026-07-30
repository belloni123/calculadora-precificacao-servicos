import { ForgotPasswordForm } from "@/components/AuthForms";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function ForgotPasswordPage() {
  return (
    <main className="auth-page">
      <div className="auth-topbar">
        <BrandLogo compact />
        <ThemeToggle />
      </div>
      <ForgotPasswordForm />
    </main>
  );
}
