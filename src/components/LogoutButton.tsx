"use client";

import { LogOut } from "lucide-react";

export function LogoutButton({ className = "btn ghost" }: { className?: string }) {
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <button className={className} type="button" onClick={logout}>
      <LogOut size={17} />
      Sair
    </button>
  );
}
