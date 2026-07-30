type BrandLogoProps = {
  compact?: boolean;
  className?: string;
};

export function BrandLogo({ compact = false, className = "" }: BrandLogoProps) {
  return (
    <div className={`brand-logo ${compact ? "compact" : ""} ${className}`.trim()}>
      <span className="brand-logo-icon" aria-hidden="true">
        <svg viewBox="0 0 48 48" fill="none" focusable="false">
          <rect x="5" y="5" width="38" height="38" rx="8" className="brand-calc-body" />
          <rect x="12" y="12" width="24" height="9" rx="3" className="brand-calc-screen" />
          <rect x="13" y="27" width="6" height="6" rx="1.5" className="brand-calc-key-light" />
          <rect x="22" y="27" width="6" height="6" rx="1.5" className="brand-calc-key-light" />
          <rect x="31" y="27" width="6" height="6" rx="1.5" className="brand-calc-key-gold" />
          <rect x="13" y="36" width="6" height="6" rx="1.5" className="brand-calc-key-light" />
          <rect x="22" y="36" width="6" height="6" rx="1.5" className="brand-calc-key-light" />
          <rect x="31" y="36" width="6" height="6" rx="1.5" className="brand-calc-key-gold" />
        </svg>
      </span>
      <span className="brand-logo-text">
        <strong>{compact ? "Calculadora" : "Calculadora de Precificacao"}</strong>
        <em>{compact ? "Precificacao de Servicos" : "de Servicos"}</em>
      </span>
    </div>
  );
}
