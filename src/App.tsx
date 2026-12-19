import { useCallback, useEffect, useState } from "react";
import { Layout } from "@/app/layout";
import { Hoje } from "@/features/hoje/Hoje";
import { Ficha } from "@/features/pacientes/Ficha";
import { Pacientes } from "@/features/pacientes/Pacientes";
import { BuscaPaciente } from "@/features/pacientes/Busca";
import { Dinheiro } from "@/features/dinheiro/Dinheiro";
import { Ajustes } from "@/features/ajustes/Ajustes";
import { Editor, type Edicao } from "@/features/agenda/Editor";
import { local } from "@/shared/datas";

const paginas = ["Hoje", "Agenda", "Pacientes", "Dinheiro", "Ajustes"] as const;
type Pagina = (typeof paginas)[number];
type DinheiroEntrada = {
  paciente?: number;
  filtro?: "atrasados" | "documentos";
  voltar?: () => void;
};

export default function App({ bloquear }: { bloquear?: () => void }) {
  const [pagina, definirPagina] = useState<Pagina>("Hoje");
  const [oculto, alternarOculto] = useState(false);
  const [paciente, definirPaciente] = useState<number | null>(null);
  const [sessao, definirSessao] = useState<number>();
  const [edicao, definirEdicao] = useState<Edicao | null>(null);
  const [busca, definirBusca] = useState(false);
  const [revisao, atualizar] = useState(0);
  const [dinheiro, definirDinheiro] = useState<DinheiroEntrada>({});

  useEffect(() => {
    const abrirBackup = () => {
      definirBusca(false);
      definirEdicao(null);
      definirDinheiro({});
      definirPagina("Ajustes");
      window.setTimeout(() => {
        const secao = document.getElementById("copias-seguranca");
        secao?.scrollIntoView({ block: "start" });
        document.getElementById("escolher-pasta-backup")?.focus();
      }, 0);
    };
    window.addEventListener("sencia-abrir-backup", abrirBackup);
    return () => window.removeEventListener("sencia-abrir-backup", abrirBackup);
  }, []);

  useEffect(() => {
    function invalido(evento: Event) {
      const alvo = evento.target;
      if (
        alvo instanceof HTMLElement &&
        alvo.matches("input:not(.select-validacao), select, textarea")
      )
        alvo.classList.add("campo-invalido");
    }
    function limpou(evento: Event) {
      const alvo = evento.target;
      if (
        alvo instanceof HTMLElement &&
        alvo.classList.contains("campo-invalido") &&
        "checkValidity" in alvo &&
        typeof alvo.checkValidity === "function" &&
        alvo.checkValidity()
      )
        alvo.classList.remove("campo-invalido");
    }
    document.addEventListener("invalid", invalido, true);
    document.addEventListener("input", limpou, true);
    document.addEventListener("change", limpou, true);
    return () => {
      document.removeEventListener("invalid", invalido, true);
      document.removeEventListener("input", limpou, true);
      document.removeEventListener("change", limpou, true);
    };
  }, []);

  useEffect(() => {
    document.title = `${pagina} · Sencia Clínica`;
    const titulo = document.querySelector<HTMLElement>("main h1");
    if (titulo) {
      titulo.tabIndex = -1;
      titulo.focus({ preventScroll: true });
    }
  }, [pagina, paciente]);

  const ir = useCallback((destino: string) => {
    if (destino === "Busca") {
      definirBusca(true);
      return;
    }
    if (!(paginas as readonly string[]).includes(destino)) return;
    const nova = destino as Pagina;
    definirBusca(false);
    definirEdicao(null);
    definirPagina(nova);
    if (nova !== "Dinheiro") definirDinheiro({});
    if (nova === "Pacientes") {
      definirPaciente(null);
      definirSessao(undefined);
    }
  }, []);

  const abrirFicha = useCallback((id: number, sessaoId?: number) => {
    definirBusca(false);
    definirEdicao(null);
    definirPaciente(id);
    definirSessao(sessaoId);
    definirPagina("Pacientes");
  }, []);

  function abrirAgenda(dados: Edicao) {
    definirEdicao(dados);
  }

  function abrirDinheiro(
    filtro?: "atrasados" | "documentos",
    pacienteId?: number,
    voltar?: () => void,
  ) {
    definirEdicao(null);
    definirBusca(false);
    definirDinheiro({ paciente: pacienteId, filtro, voltar });
    definirPagina("Dinheiro");
  }

  function fecharEditor(salvou: boolean) {
    definirEdicao(null);
    if (salvou) atualizar((n) => n + 1);
  }

  function fecharFicha() {
    definirPaciente(null);
    definirSessao(undefined);
  }

  return (
    <Layout
      pagina={pagina}
      ir={ir}
      oculto={oculto}
      alternar={() => alternarOculto((v) => !v)}
      bloquear={bloquear}
    >
      {pagina === "Hoje" || pagina === "Agenda" ? (
        <Hoje
          agenda={pagina === "Agenda"}
          oculto={oculto}
          abrir={abrirAgenda}
          ficha={abrirFicha}
          dinheiro={(filtro) =>
            abrirDinheiro(filtro, undefined, () => definirPagina("Hoje"))
          }
          revisao={revisao}
        />
      ) : pagina === "Pacientes" ? (
        paciente ? (
          <Ficha
            key={`${paciente}-${sessao ?? ""}`}
            id={paciente}
            oculto={oculto}
            voltar={fecharFicha}
            agendar={(id) => abrirAgenda({ paciente: id, data: local() })}
            pagamentos={() => {
              definirSessao(undefined);
              abrirDinheiro(undefined, paciente, () =>
                definirPagina("Pacientes"),
              );
            }}
            sessao={sessao}
            mostrar={() => alternarOculto(false)}
          />
        ) : (
          <Pacientes
            oculto={oculto}
            ficha={(id) => abrirFicha(id)}
            agendar={(id) => abrirAgenda({ paciente: id, data: local() })}
          />
        )
      ) : pagina === "Dinheiro" ? (
        <Dinheiro
          key={dinheiro.paciente ?? "todos"}
          oculto={oculto}
          paciente={dinheiro.paciente}
          filtro={dinheiro.filtro}
          voltar={dinheiro.voltar}
        />
      ) : (
        <Ajustes bloquear={bloquear} oculto={oculto} />
      )}
      {edicao && (
        <Editor
          edicao={edicao}
          oculto={oculto}
          mostrar={() => alternarOculto(false)}
          fechar={fecharEditor}
          ficha={abrirFicha}
          cadastro={() => {
            definirEdicao(null);
            ir("Pacientes");
          }}
        />
      )}
      {busca && (
        <BuscaPaciente
          oculto={oculto}
          fechar={() => definirBusca(false)}
          ficha={abrirFicha}
        />
      )}
    </Layout>
  );
}
