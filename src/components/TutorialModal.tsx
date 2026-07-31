"use client";

import { CirclePlay, Play, X } from "lucide-react";
import { ModalShell } from "@/components/ModalShell";
import { youtubeEmbedUrl } from "@/lib/youtube";

type TutorialModalProps = {
  open: boolean;
  url: string;
  onClose: () => void;
};

export function TutorialModal({ open, url, onClose }: TutorialModalProps) {
  const embedUrl = youtubeEmbedUrl(url);
  if (!embedUrl) return null;

  return (
    <ModalShell open={open} onClose={onClose} titleId="tutorial-title" size="wide">
      <div className="modal-heading">
        <CirclePlay size={22} />
        <div>
          <h2 id="tutorial-title">Tutorial de precificação</h2>
          <p>Revise os conceitos essenciais para formar um preço sustentável.</p>
        </div>
      </div>
      <div className="tutorial-frame">
        <iframe
          src={embedUrl}
          title="Tutorial de precificação de produtos e serviços"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    </ModalShell>
  );
}

type TutorialPromptModalProps = {
  open: boolean;
  onAccept: () => void;
  onDecline: () => void;
};

export function TutorialPromptModal({ open, onAccept, onDecline }: TutorialPromptModalProps) {
  return (
    <ModalShell open={open} onClose={onDecline} titleId="tutorial-prompt-title">
      <div className="tutorial-prompt">
        <span className="tutorial-prompt-icon">
          <CirclePlay size={28} />
        </span>
        <div>
          <h2 id="tutorial-prompt-title">Deseja assistir ao tutorial?</h2>
          <p>Uma apresentação rápida pode ajudar você a aproveitar melhor a calculadora.</p>
        </div>
        <div className="modal-actions">
          <button className="btn primary" type="button" onClick={onAccept}>
            <Play size={17} />
            Sim, assistir
          </button>
          <button className="btn ghost" type="button" onClick={onDecline}>
            <X size={17} />
            Agora não
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
