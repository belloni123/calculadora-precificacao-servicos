"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

type Theme = "light" | "dark";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const current = (document.documentElement.dataset.theme as Theme | undefined) || "light";
    setTheme(current);
  }, []);

  function applyTheme(next: Theme) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem("b16-theme", next);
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
