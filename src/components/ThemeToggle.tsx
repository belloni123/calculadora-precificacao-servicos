"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";

function subscribeTheme(callback: () => void) {
  window.addEventListener("b16-theme-change", callback);
  return () => window.removeEventListener("b16-theme-change", callback);
}

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => "light");

  function applyTheme(next: Theme) {
    document.documentElement.dataset.theme = next;
    localStorage.setItem("b16-theme", next);
    window.dispatchEvent(new Event("b16-theme-change"));
  }

  return (
    <div className="theme-toggle" aria-label="Tema da interface">
      <button type="button" className={theme === "light" ? "active" : ""} onClick={() => applyTheme("light")}>
        <Sun size={16} />
        Claro
      </button>
      <button type="button" className={theme === "dark" ? "active" : ""} onClick={() => applyTheme("dark")}>
        <Moon size={16} />
        Escuro
      </button>
    </div>
  );
}
