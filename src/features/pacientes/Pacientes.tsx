import { Button } from "@/shared/ui/button";
import { useState } from "react";
import { CalendarPlus, ChevronRight } from "lucide-react";
import { Novo } from "@/shared/ui/base";
import { Select } from "@/shared/ui/select";
import { Input } from "@/shared/ui/form";
import { dataBr } from "@/shared/datas";
import { filtrar, pacientes } from "./service";
import { nomeDe } from "./schema";
import { EditorPaciente } from "./Cadastro";
import { useLeitura } from "./interface";

const lista = () => pacientes();
export function Pacientes({
  oculto,
  ficha,
  agendar,
}: {
  oculto: boolean;
  ficha: (id: number) => void;
  agendar: (id: number) => void;
}) {
  const [nome, buscar] = useState(""),
    [tipo, cobrar] = useState(""),
    [situacao, selecionar] = useState(""),
    [arquivados, alternar] = useState(false),
    [novo, criar] = useState(false),
    [salvo, confirmar] = useState(false);
  const { valor, estado, recarregar } = useLeitura(lista, 0);
  if (oculto)
    return <p>Os cadastros estão ocultos pelo modo de privacidade.</p>;
  if (!valor) return estado;
  const linhas = filtrar(valor, nome, tipo, situacao, arquivados);
  return (
    <>
      <header className="topo">
        <h1>Pacientes</h1>
        <Novo
          texto="Novo paciente"
          guia="novo-paciente"
          abrir={() => {
            criar(true);
            confirmar(false);
          }}
        />
      </header>
      <div className="pacientes-filtros grid grid-cols-[2fr_1fr_1fr_auto] gap-3 items-center mb-5">
        <Input
          autoFocus
          type="search"
          placeholder="Buscar por nome ou CPF"
          aria-label="Buscar por nome ou CPF"
          value={nome}
          onChange={(e) => buscar(e.target.value)}
        />
        <Select
          rotuloAcessivel="Atendimento"
          valor={tipo}
          aoMudar={cobrar}
          opcoes={[
            { valor: "", rotulo: "Todos os tipos" },
            "Particular",
            "Convênio",
          ]}
        />
        <Select
          rotuloAcessivel="Anamnese"
          valor={situacao}
          aoMudar={selecionar}
          opcoes={[{ valor: "", rotulo: "Anamnese" }, "Pendente", "Preenchida"]}
        />
        <Button
          className="link"
          aria-pressed={arquivados}
          onClick={() => alternar(!arquivados)}
        >
          {arquivados ? "Ver ativos" : "Ver arquivados"}
        </Button>
      </div>
      {salvo && (
        <p role="status" className="verde">
          Cadastro salvo.
        </p>
      )}
      <header className="secao">
        <h2>{arquivados ? "Arquivados" : "Ativos"}</h2>
        <small>
          {linhas.length} de {valor.length} cadastros
        </small>
      </header>
      {linhas.length === 0 && (
        <p>
          {arquivados
            ? "Nenhum cadastro arquivado."
            : valor.length
              ? "Nenhum cadastro encontrado. Confira os filtros."
              : "Para começar, selecione Novo paciente."}
        </p>
      )}
      {linhas.map((p) => (
        <div
          key={p.id}
          data-paciente={p.id}
          className="paciente-linha flex items-center gap-3 border-t border-border"
        >
          <Button className="linha" onClick={() => ficha(p.id)}>
            <span className="flex-1 min-w-0 truncate">
              <span className="serif text-xl">{nomeDe(p)}</span>
              <small className="block">
                {p.tipo === "Convênio" && p.convenio_nome
                  ? `Convênio · ${p.convenio_nome}`
                  : p.tipo}{" "}
                · {p.telefone || p.email || "Sem contato"}
              </small>
            </span>
            <span className="w-44">
              <small>Próxima sessão</small>
              <br />
              {p.proxima
                ? dataBr(p.proxima.slice(0, 10)) + " " + p.proxima.slice(11)
                : "Sem agendamento"}
            </span>
            <span className="w-40">
              <small>
                {p.rascunho === 0
                  ? "Anamnese preenchida"
                  : p.rascunho === 1
                    ? "Rascunho salvo"
                    : "Anamnese pendente"}
              </small>
              <br />
              {p.pendencias ? p.pendencias + " a receber" : "Em dia"}
            </span>
            <ChevronRight />
          </Button>
          {!arquivados && (
            <Button
              className="link"
              title="Agendar"
              aria-label={`Agendar ${nomeDe(p)}`}
              onClick={() => agendar(p.id)}
            >
              <CalendarPlus />
              <span>Agendar</span>
            </Button>
          )}
        </div>
      ))}
      {novo && (
        <EditorPaciente
          fechar={() => criar(false)}
          salvo={() => {
            criar(false);
            confirmar(true);
            buscar("");
            cobrar("");
            selecionar("");
            alternar(false);
            recarregar();
          }}
        />
      )}
    </>
  );
}
