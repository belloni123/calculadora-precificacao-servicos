import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AuthForms";
import { AuthShell } from "@/components/AuthShell";
import { getCurrentUser, hasActiveAccess } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user && hasActiveAccess(user)) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");

  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}
