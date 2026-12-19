import { Button } from "@/shared/ui/button";
import {
  CalendarDays,
  CalendarCheck,
  Users,
  ShieldCheck,
  Wallet,
  Search,
  Settings,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Monitor,
  LogOut,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Separator } from "@/shared/ui/separator";
import { carregarTema, salvarTema, temas } from "@/features/ajustes/service";
const itens = [
  ["Hoje", CalendarCheck],
  ["Agenda", CalendarDays],
  ["Pacientes", Users],
  ["Convênios", ShieldCheck],
  ["Dinheiro", Wallet],
] as const;
export function Layout({
  pagina,
  ir,
  oculto,
  alternar,
  children,
  bloquear,
}: {
  pagina: string;
  ir: (p: string) => void;
  oculto: boolean;
  alternar: () => void;
  children: ReactNode;
  bloquear?: () => void;
}) {
  const [tema, setTema] = useState(0);
  const Icone = [Monitor, Sun, Moon][tema];
  const nomeTema = ["do sistema", "claro", "escuro"][tema];
  const privacidade = oculto
    ? "Mostrar nomes e valores"
    : "Ocultar nomes e valores";
  const atalhoBusca =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
      ? "⌘ K"
      : "Ctrl K";
  useEffect(() => {
    let ativo = true;
    carregarTema().then(
      (valor) => {
        if (ativo) setTema(temas.indexOf(valor));
      },
      () => {},
    );
    return () => {
      ativo = false;
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.tema = temas[tema];
  }, [tema]);
  function mudarTema() {
    const proximo = (tema + 1) % temas.length;
    setTema(proximo);
    void salvarTema(temas[proximo]).catch(() => {});
  }
  useEffect(() => {
    function atalho(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey) {
        if (
          e.key.toLowerCase() === "k" &&
          !document.querySelector("dialog[open]")
        ) {
          e.preventDefault();
          ir("Busca");
        }
      }
    }
    window.addEventListener("keydown", atalho);
    return () => window.removeEventListener("keydown", atalho);
  }, [ir]);
  return (
    <div className="app" data-tema={temas[tema]}>
      <aside>
        <span className="simbolo" role="img" aria-label="Sencia Clínica" />
        <Button
          className="busca"
          title="Buscar paciente"
          aria-label="Buscar paciente"
          aria-keyshortcuts="Meta+K Control+K"
          data-dica="Buscar paciente"
          onClick={() => ir("Busca")}
        >
          <Search />
          <span>Buscar</span>
          <kbd>{atalhoBusca}</kbd>
        </Button>
        <nav aria-label="Principal">
          {itens.map(([nome, Icon]) => (
            <Button
              key={nome}
              title={nome}
              aria-label={nome}
              data-dica={nome}
              aria-current={pagina === nome ? "page" : undefined}
              onClick={() => ir(nome)}
            >
              <Icon />
              <span>{nome}</span>
            </Button>
          ))}
        </nav>
        <div className="mt-auto" />
        <Button
          title="Ajustes"
          aria-label="Ajustes"
          data-dica="Ajustes"
          onClick={() => ir("Ajustes")}
        >
          <Settings />
          <span>Ajustes</span>
        </Button>
        {bloquear && (
          <Button
            title="Sair ou trocar de conta"
            aria-label="Sair ou trocar de conta"
            data-dica="Sair / trocar"
            onClick={bloquear}
          >
            <LogOut />
            <span>Sair / trocar</span>
          </Button>
        )}
        <Separator className="my-2" />
        <div className="controles">
          <Button
            title={privacidade}
            aria-label={privacidade}
            aria-pressed={oculto}
            data-dica={oculto ? "Mostrar nomes" : "Ocultar nomes"}
            onClick={alternar}
          >
            {oculto ? <EyeOff /> : <Eye />}
          </Button>
          <Button
            aria-label={"Tema " + nomeTema}
            title={"Tema " + nomeTema + " · Alternar"}
            data-dica={"Tema " + nomeTema}
            onClick={mudarTema}
          >
            <Icone />
          </Button>
        </div>
      </aside>
      <div className="sr-only" role="status" aria-live="polite">
        {pagina}
      </div>
      <main key={pagina}>
        {oculto && (
          <div className="aviso-privacidade" role="status">
            <EyeOff />
            <span>Privacidade ativa: nomes e valores ocultos.</span>
            <Button className="link" onClick={alternar}>
              Mostrar nomes e valores
            </Button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
