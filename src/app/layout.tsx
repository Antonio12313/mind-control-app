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
    function atalho(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === "k") {
          e.preventDefault();
          ir("Busca");
        }
        if (e.key.toLowerCase() === "l") {
          e.preventDefault();
          bloquear?.();
        }
      }
    }
    window.addEventListener("keydown", atalho);
    return () => window.removeEventListener("keydown", atalho);
  }, [ir, bloquear]);
  return (
    <div className="app" data-tema={["auto", "claro", "escuro"][tema]}>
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
        {bloquear ? (
          <button title="Bloquear" aria-label="Bloquear" onClick={bloquear}>
            <LockKeyhole />
            <span>Bloquear</span>
          </button>
        ) : (
          <small className="demo">Dados fictícios</small>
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
            onClick={() => setTema((tema + 1) % 3)}
          >
            <Icone />
          </button>
        </div>
      </aside>
      <main key={pagina}>{children}</main>
    </div>
  );
}
