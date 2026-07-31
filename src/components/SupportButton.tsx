"use client";

import { FaWhatsapp } from "react-icons/fa6";

type SupportButtonProps = {
  phone?: string;
};

export function SupportButton({ phone }: SupportButtonProps) {
  const cleanPhone = (phone || "").replace(/\D/g, "");
  if (!cleanPhone) return null;

  return (
    <a
      className="support-fab"
      href={`https://wa.me/${cleanPhone}`}
      target="_blank"
      rel="noreferrer"
      aria-label="Suporte via WhatsApp"
      title="Falar com o suporte pelo WhatsApp"
    >
      <FaWhatsapp size={24} />
    </a>
  );
}
