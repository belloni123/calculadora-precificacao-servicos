"use client";

import { ReactNode, useEffect } from "react";
import { X } from "lucide-react";

type ModalShellProps = {
  open: boolean;
  onClose: () => void;
  titleId: string;
  children: ReactNode;
  size?: "medium" | "wide";
};

export function ModalShell({ open, onClose, titleId, children, size = "medium" }: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <section className={`modal-shell ${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <button className="icon-btn modal-close" type="button" onClick={onClose} aria-label="Fechar">
          <X size={18} />
        </button>
        {children}
      </section>
    </div>
  );
}
