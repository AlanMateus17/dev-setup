// Interruptor liga/desliga (canvas: trilha de 52 × 32, bola de 24). É um botão de verdade, com aria-pressed.
type Props = { nome: string; texto?: string; ligado: boolean; aoMudar: (novo: boolean) => void; desativado?: boolean };

export function Interruptor({ nome, texto, ligado, aoMudar, desativado }: Props) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{nome}</span>
        {texto ? <span className="text-[.9em] text-texto-2">{texto}</span> : null}
      </div>
      <button
        type="button"
        aria-pressed={ligado}
        aria-label={nome}
        disabled={desativado}
        onClick={() => aoMudar(!ligado)}
        className={`relative my-1.5 h-8 w-[52px] flex-none cursor-pointer rounded-full border-2 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          ligado ? "border-acao bg-acao" : "border-borda-campo bg-borda-campo"
        }`}
      >
        <span className={`absolute top-0.5 size-6 rounded-full bg-branco transition-[left] ${ligado ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}
