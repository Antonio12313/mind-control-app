import {
  CalendarDays,
  CalendarCheck,
  Users,
  Wallet,
  Search,
  Settings,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Monitor,
  LockKeyhole,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Separator } from "@/shared/ui/separator";
import { carregarTema, salvarTema, temas } from "@/features/ajustes/service";
const itens = [
  ["Hoje", CalendarCheck],
  ["Agenda", CalendarDays],
  ["Pacientes", Users],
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
  function mudarTema() {
    const proximo = (tema + 1) % temas.length;
    setTema(proximo);
    void salvarTema(temas[proximo]).catch(() => {});
  }
  useEffect(() => {
    function atalho(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === "k") {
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
        <button
          className="busca"
          title="Buscar paciente"
          aria-label="Buscar paciente"
          onClick={() => ir("Busca")}
        >
          <Search />
          <span>Buscar</span>
          <kbd>⌘ K</kbd>
        </button>
        <nav aria-label="Principal">
          {itens.map(([nome, Icon]) => (
            <button
              key={nome}
              title={nome}
              aria-label={nome}
              aria-current={pagina === nome ? "page" : undefined}
              onClick={() => ir(nome)}
            >
              <Icon />
              <span>{nome}</span>
            </button>
          ))}
        </nav>
        <div className="mt-auto" />
        <button
          title="Ajustes"
          aria-label="Ajustes"
          onClick={() => ir("Ajustes")}
        >
          <Settings />
          <span>Ajustes</span>
        </button>
        {bloquear && (
          <button title="Bloquear" aria-label="Bloquear" onClick={bloquear}>
            <LockKeyhole />
            <span>Bloquear</span>
          </button>
        )}
        <Separator className="my-2" />
        <div className="controles">
          <button
            title={privacidade}
            aria-label={privacidade}
            onClick={alternar}
          >
            {oculto ? <EyeOff /> : <Eye />}
          </button>
          <button
            aria-label={"Tema " + nomeTema}
            title={"Tema " + nomeTema + " · Alternar"}
            onClick={mudarTema}
          >
            <Icone />
          </button>
        </div>
      </aside>
      <main key={pagina}>{children}</main>
    </div>
  );
}
