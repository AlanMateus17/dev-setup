// Área que ainda não ficou pronta: diz o que vai aparecer, sem fingir dado (ADR 0031: "nunca fingir").
export function SeloEmBreve() {
  return <span className="rounded-full bg-alerta-suave px-2.5 py-0.5 text-[.85em] font-medium text-alerta-texto">Em breve</span>;
}

type Props = { rotulo: string; titulo: string; texto: string; idTitulo: string };

export function CartaoEmBreve({ rotulo, titulo, texto, idTitulo }: Props) {
  return (
    <section aria-labelledby={idTitulo} className="cartao flex flex-col gap-2.5 rounded-[14px] border border-dashed border-borda bg-superficie p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[.8em] font-semibold uppercase tracking-[.04em] text-texto-2">{rotulo}</span>
        <SeloEmBreve />
      </div>
      <h2 id={idTitulo} className="font-titulo text-[1.2em] font-semibold leading-tight">
        {titulo}
      </h2>
      <p className="text-texto-2">{texto}</p>
    </section>
  );
}

export function PaginaEmBreve({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="flex max-w-[980px] flex-col gap-5">
      <h1 className="font-titulo text-[1.9em] font-bold leading-tight">{titulo}</h1>
      <CartaoEmBreve rotulo={titulo} titulo="Esta área está sendo preparada" texto={texto} idTitulo="em-breve" />
    </div>
  );
}
