// Logo AMTECH (ADR 0028): o desenho do canvas, na cor do texto ao redor (currentColor).
export function Simbolo({ className = "size-8" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className={className} fill="currentColor">
      <rect x="10" y="12" width="44" height="7" rx="3.5" />
      <rect x="16" y="23" width="32" height="7" rx="3.5" />
      <rect x="22" y="34" width="20" height="7" rx="3.5" />
      <circle cx="19" cy="53" r="4.5" />
      <circle cx="45" cy="53" r="4.5" />
      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round">
        <line x1="32" y1="46" x2="20" y2="53" />
        <line x1="32" y1="46" x2="44" y2="53" />
      </g>
    </svg>
  );
}

/** O símbolo num quadrado da cor da ação, como nas Boas-vindas e em Ajustes no celular. */
export function Selo({ className = "size-9" }: { className?: string }) {
  return (
    <span className={`grid place-items-center rounded-[14px] bg-acao text-branco ${className}`}>
      <Simbolo className="size-[70%]" />
    </span>
  );
}

export function Marca() {
  return (
    <div className="flex items-center gap-2.5">
      <Selo />
      <span className="font-titulo text-lg font-bold tracking-[.08em]">AMTECH</span>
    </div>
  );
}
