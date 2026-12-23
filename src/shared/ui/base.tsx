import { Button } from "@/shared/ui/button";
import { ChevronRight, Plus, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
export function Painel({
  titulo,
  fechar,
  className,
  children,
}: {
  titulo: string;
  fechar: () => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
      onClick={(e) => {
        if (e.target === ref.current) fechar();
      }}
    >
      <section>
        <header>
          <h2>{titulo}</h2>
          <Button aria-label="Fechar" onClick={fechar}>
            <X />
          </Button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
export function PainelAmplo({
  titulo,
  cabecalho,
  abas,
  rodape,
  fechar,
  children,
}: {
  titulo: string;
  cabecalho: ReactNode;
  abas?: ReactNode;
  rodape?: ReactNode;
  fechar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialogo-amplo"
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
      onClick={(e) => {
        if (e.target === ref.current) fechar();
      }}
    >
      <div className="amplo-caixa">
        <header className="amplo-cabecalho">
          <div className="amplo-titulo">{cabecalho}</div>
          <Button
            type="button"
            className="amplo-fechar"
            aria-label="Fechar"
            onClick={fechar}
          >
            <X />
          </Button>
        </header>
        {abas && <div className="amplo-abas">{abas}</div>}
        <div className="amplo-corpo">{children}</div>
        {rodape && <footer className="amplo-rodape">{rodape}</footer>}
      </div>
    </dialog>
  );
}
export function Abas({
  opcoes,
  ativa,
  mudar,
  grupo = "Abas",
}: {
  opcoes: string[];
  ativa: string;
  mudar: (s: string) => void;
  grupo?: string;
}) {
  return (
    <div className="abas" role="group" aria-label={grupo}>
      {opcoes.map((a) => (
        <Button key={a} aria-pressed={ativa === a} onClick={() => mudar(a)}>
          {a}
        </Button>
      ))}
    </div>
  );
}
export function Novo({
  texto,
  abrir,
  contorno = false,
  guia,
}: {
  texto: string;
  abrir: () => void;
  contorno?: boolean;
  guia?: string;
}) {
  return (
    <Button
      className={contorno ? "contorno" : "primario"}
      data-guia={guia}
      onClick={abrir}
    >
      <Plus />
      {texto}
    </Button>
  );
}
export function Linha({
  children,
  acao,
}: {
  children: ReactNode;
  acao: () => void;
}) {
  return (
    <Button className="linha" onClick={acao}>
      {children}
      <ChevronRight size={17} />
    </Button>
  );
}
