"use client";

import { useState, type InputHTMLAttributes } from "react";

type NumericInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "onFocus" | "onBlur"> & {
  value: number;
  onValueChange(value: number): void;
};

function displayValue(value: number) {
  return Number.isFinite(value) && value !== 0 ? String(value) : "";
}

export function NumericInput({ value, onValueChange, ...props }: NumericInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function updateValue(raw: string) {
    if (!raw.trim()) {
      onValueChange(0);
      return;
    }

    const parsed = Number(raw.replace(",", "."));
    if (Number.isFinite(parsed)) onValueChange(parsed);
  }

  return (
    <input
      {...props}
      value={draft ?? displayValue(value)}
      onFocus={(event) => setDraft(event.currentTarget.value)}
      onChange={(event) => {
        const raw = event.currentTarget.value;
        setDraft(raw);
        updateValue(raw);
      }}
      onBlur={(event) => {
        updateValue(event.currentTarget.value);
        setDraft(null);
      }}
    />
  );
}
