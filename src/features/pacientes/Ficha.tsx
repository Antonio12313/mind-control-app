import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Phone,
  TriangleAlert,
  BookOpen,
  ChevronDown,
  Pencil,
  CalendarPlus,
} from "lucide-react";
import { hoje, registros, pacientes } from "@/app/demo";
import { dataBr, idade } from "@/shared/datas";
import { iniciais } from "@/shared/format";
import { Abas, Novo } from "@/shared/ui/base";
export function Ficha({
  id,
  oculto,
  abrir,
  voltar,
}: {
  id: number;
  oculto: boolean;
  abrir: (s: string) => void;
  voltar: () => void;
}) {
  const p = pacientes.find((p) => p.id === id)!;
  const [aba, mudar] = useState("Prontuário");
  return (
    <>
      <div className="fixo">
        <button className="link" onClick={voltar}>
          <ArrowLeft />
          Pacientes
        </button>
        <header className="topo ficha">
          <div className="flex items-center gap-4">
            <div className="avatar">{oculto ? "••" : iniciais(p.nome)}</div>
            <div>
              <h1 className="serif">{oculto ? "Paciente" : p.nome}</h1>
              {!oculto && (
                <p>
                  {idade(p.nascimento, hoje)} · <Phone />
                  {p.telefone}{" "}
                  {p.risco && (
                    <span className="alerta">
                      <TriangleAlert />
                      Risco de suicídio
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>
          <button className="primario" onClick={() => abrir("Nova sessão")}>
            <CalendarPlus />
            Agendar
          </button>
        </header>
        <Abas
          opcoes={["Prontuário", "Cadastro", "Pagamentos"]}
          ativa={aba}
          mudar={mudar}
        />
      </div>
      {oculto ? (
        <p>Dados ocultos pelo modo de privacidade.</p>
      ) : aba === "Prontuário" ? (
        <>
          <details className="painel">
            <summary>
              <BookOpen />
              Anamnese <small>Atualizada em 16-11-2026</small>
              <ChevronDown />
            </summary>
            <p>Queixa principal · Ansiedade no ambiente de trabalho.</p>
          </details>
          <header className="secao">
            <h2>Registros de sessão</h2>
            <Novo texto="Novo registro" abrir={() => abrir("Novo registro")} />
          </header>
          {registros.map((r) => (
            <article className="registro" key={r.id}>
              <time>{dataBr(r.data)}</time>
              <div>
                <h3 className="serif">{r.demanda}</h3>
                <small>
                  {r.chegou}
                  <ArrowRight />
                  {r.saiu}
                </small>
                <p className="serif">{r.notas}</p>
              </div>
              <button className="link" onClick={() => abrir("Editar registro")}>
                <Pencil />
                Editar
              </button>
            </article>
          ))}
        </>
      ) : (
        <div className="painel">
          {aba === "Cadastro"
            ? p.tipo + " · " + dataBr(p.nascimento)
            : "Sem pagamentos neste mês."}
        </div>
      )}
    </>
  );
}
