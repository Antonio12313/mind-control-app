import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  LoaderCircle,
  NotebookPen,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/shared/ui/button";
import { CampoData } from "@/shared/ui/CampoData";
import { PainelAmplo } from "@/shared/ui/base";
import { Select } from "@/shared/ui/select";
import { Input, Textarea } from "@/shared/ui/form";
import { confirmar } from "@/shared/confirmar";
import { dataBr, hora, idade, local } from "@/shared/datas";
import { novoId } from "@/shared/id";
import {
  limparErrosFormulario,
  marcarErroCampo,
  marcarErroZod,
} from "@/shared/ui/validacao";
import { Erro, useAcao } from "../pacientes/interface";
import { nomeDe, rotuloRisco, type Paciente } from "../pacientes/schema";
import { humores, type DadosRegistro } from "./schema";
import {
  descartarRascunho,
  novoRegistro,
  salvarRascunho,
  salvarRegistro,
  sessoesParaRegistro,
  type Prontuario,
} from "./service";
import "./anamnese.css";
import "./registro.css";

export type AlvoRegistro =
  { sessao?: number } | { registro: number } | { rascunho: string };

function localizar(dados: Prontuario, alvo: AlvoRegistro) {
  if ("rascunho" in alvo) {
    const rascunho = dados.rascunhos.find((v) => v.id === alvo.rascunho);
    return {
      rascunho,
      anterior: dados.registros.find((r) => r.id === rascunho?.registro),
    };
  }
  const anterior = dados.registros.find((r) =>
    "registro" in alvo
      ? r.id === alvo.registro
      : alvo.sessao !== undefined && r.sessao === alvo.sessao,
  );
  const rascunho = dados.rascunhos.find((v) =>
    anterior
      ? v.registro === anterior.id
      : "sessao" in alvo &&
        alvo.sessao !== undefined &&
        v.dados.sessao === alvo.sessao,
  );
  return { rascunho, anterior };
}
function iniciar(dados: Prontuario, alvo: AlvoRegistro) {
  const { rascunho, anterior } = localizar(dados, alvo);
  const vazio =
    "sessao" in alvo
      ? novoRegistro(dados.sessoes.find((s) => s.id === alvo.sessao))
      : novoRegistro();
  return {
    anterior,
    id: rascunho?.id ?? novoId(),
    retomado: !!rascunho,
    inicial: (rascunho?.dados ?? anterior ?? vazio) as DadosRegistro,
  };
}

function Contexto({
  p,
  dados,
  atual,
  data,
  avaliarRisco,
}: {
  p: Paciente;
  dados: Prontuario;
  atual?: number;
  data: string;
  avaliarRisco: () => void;
}) {
  const ultimo = dados.registros.find(
    (r) => r.id !== atual && (!data || r.data <= data),
  );
  const a = dados.anamnese;
  const blocos = [
    ["Queixa principal", a?.queixa],
    ["Objetivos de vida", a?.objetivos],
    ["Expectativas da psicoterapia", a?.expectativas],
    ["Tratamento e medicação em uso", a?.medicacao],
  ].filter(([, texto]) => texto?.trim());
  return (
    <aside className="reg-contexto" aria-label="Contexto do paciente">
      {p.risco === 1 && (
        <p className="alerta reg-risco">
          <TriangleAlert />
          {rotuloRisco(p)}
        </p>
      )}
      <Button type="button" className="contorno" onClick={avaliarRisco}>
        Avaliar risco
      </Button>
      {ultimo?.retomar.trim() && (
        <section className="reg-retomar">
          <h3>
            <RotateCcw aria-hidden="true" />
            Retomar hoje
          </h3>
          <p>{ultimo.retomar}</p>
        </section>
      )}
      <section>
        <h3>Último registro</h3>
        {ultimo ? (
          <>
            <small>
              {dataBr(ultimo.data)}
              {ultimo.saiu && ` · Saiu ${ultimo.saiu}`}
            </small>
            <strong className="serif">{ultimo.demanda}</strong>
            <p>{ultimo.anotacoes}</p>
          </>
        ) : (
          <p>Este é o primeiro registro do paciente.</p>
        )}
      </section>
      {blocos.map(([titulo, texto]) => (
        <section key={titulo}>
          <h3>{titulo}</h3>
          <p>{texto}</p>
        </section>
      ))}
      {!a && <p>Anamnese ainda não preenchida.</p>}
    </aside>
  );
}

export function EditorRegistro({
  p,
  alvo,
  avaliarRisco,
  dados,
  fechar,
  salvo,
}: {
  p: Paciente;
  alvo: AlvoRegistro;
  avaliarRisco: () => void;
  dados: Prontuario;
  fechar: () => void;
  salvo: (concluir?: number) => void;
}) {
  const [{ anterior, id, inicial, retomado }] = useState(() =>
    iniciar(dados, alvo),
  );
  const [r, definir] = useState(inicial);
  const [status, informar] = useState<"" | "salvando" | "salvo" | "falha">("");
  const [temRascunho, marcarRascunho] = useState(retomado);
  const { ocupado, erro, executar } = useAcao();
  const pendente = useRef<DadosRegistro>(undefined),
    relogio = useRef(0),
    fila = useRef(Promise.resolve(true)),
    formulario = useRef<HTMLFormElement>(null);
  const registro = anterior?.id;

  // Writes are queued so that an older version never replaces a newer one.
  const guardar = useCallback(() => {
    window.clearTimeout(relogio.current);
    const versao = pendente.current;
    if (!versao) return fila.current;
    pendente.current = undefined;
    fila.current = fila.current.then(() =>
      salvarRascunho(p.id, {
        id,
        registro: registro ?? null,
        dados: versao,
      }).then(
        () => {
          marcarRascunho(true);
          informar("salvo");
          return true;
        },
        () => {
          pendente.current ??= versao;
          informar("falha");
          return false;
        },
      ),
    );
    return fila.current;
  }, [p.id, id, registro]);
  useEffect(() => () => void guardar(), [guardar]);

  function alterar(campos: Partial<DadosRegistro>) {
    const versao = { ...r, ...campos };
    definir(versao);
    pendente.current = versao;
    informar("salvando");
    window.clearTimeout(relogio.current);
    relogio.current = window.setTimeout(() => void guardar(), 400);
  }
  async function sair() {
    if (
      !(await guardar()) &&
      !(await confirmar(
        "Não foi possível guardar o rascunho. Fechar e perder as alterações?",
      ))
    )
      return;
    fechar();
  }
  async function descartar() {
    if (
      !(await confirmar(
        anterior
          ? "Descartar as alterações e manter o registro como estava?"
          : "Descartar este rascunho? O texto será apagado.",
      ))
    )
      return;
    await executar(async () => {
      window.clearTimeout(relogio.current);
      pendente.current = undefined;
      await fila.current;
      await descartarRascunho(p.id, id);
      fechar();
    });
  }
  function salvar(concluir: boolean) {
    const form = formulario.current;
    if (!form || !form.reportValidity()) return;
    limparErrosFormulario(form);
    void executar(async () => {
      await guardar();
      try {
        await salvarRegistro(p.id, r, registro, id);
      } catch (erro) {
        if (marcarErroZod(form, erro)) return;
        const texto = erro instanceof Error ? erro.message : "";
        const campo = texto.includes("data do registro")
          ? "data"
          : texto.includes("sessão")
            ? "sessao"
            : "";
        if (
          campo &&
          marcarErroCampo(form.querySelector(`[name="${campo}"]`), texto)
        )
          return;
        throw erro;
      }
      pendente.current = undefined;
      salvo(concluir && r.sessao ? r.sessao : undefined);
    });
  }
  const escolhas = sessoesParaRegistro(dados, local(), r.sessao, {
    registro,
    rascunho: id,
  });
  const vinculada = dados.sessoes.find((s) => s.id === r.sessao);
  const podeConcluir = vinculada?.status === "Agendada";
  const titulo = anterior
    ? "Editar registro"
    : podeConcluir
      ? "Atendimento"
      : "Novo registro";
  const humor = (chave: "chegou" | "humor" | "saiu", rotulo: string) => (
    <label>
      {rotulo}
      <Select
        valor={r[chave] ?? ""}
        aoMudar={(v) =>
          alterar({ [chave]: humores.find((h) => h === v) ?? null })
        }
        placeholder="Não informado"
        opcoes={[{ valor: "", rotulo: "Não informado" }, ...humores]}
        rotuloAcessivel={rotulo}
      />
    </label>
  );
  return (
    <PainelAmplo
      titulo={titulo + " de " + nomeDe(p)}
      fechar={() => void sair()}
      cabecalho={
        <>
          <span className="anam-icone" aria-hidden="true">
            <NotebookPen />
          </span>
          <div className="anam-cabecalho-texto">
            <h2>{titulo}</h2>
            <p className="anam-paciente">
              <span>{nomeDe(p)}</span>
              <span>· {idade(p.nascimento, local())}</span>
            </p>
          </div>
        </>
      }
      rodape={
        <>
          <div className="anam-rodape-estado">
            <small
              role="status"
              className="anam-status"
              data-estado={status || "ocioso"}
            >
              {status === "salvando" && (
                <LoaderCircle className="anam-girar" aria-hidden="true" />
              )}
              {status === "salvo" && <Check aria-hidden="true" />}
              {status === "falha" && <TriangleAlert aria-hidden="true" />}
              {status === "salvando"
                ? "Salvando…"
                : status === "salvo"
                  ? "Rascunho salvo"
                  : status === "falha"
                    ? "Rascunho não salvo"
                    : retomado
                      ? "Rascunho retomado"
                      : "Rascunho automático"}
            </small>
            <Erro texto={erro} />
          </div>
          <div className="anam-rodape-acoes">
            {temRascunho && (
              <Button
                type="button"
                className="link"
                disabled={ocupado}
                onClick={() => void descartar()}
              >
                Descartar
              </Button>
            )}
            <Button
              type="button"
              className={podeConcluir ? "contorno" : "primario"}
              title="Ctrl ou ⌘ + Enter"
              disabled={ocupado}
              onClick={() => salvar(false)}
            >
              Salvar registro
            </Button>
            {podeConcluir && (
              <Button
                type="button"
                className="primario"
                data-guia="salvar-concluir"
                disabled={ocupado}
                onClick={() => salvar(true)}
              >
                <Check />
                Salvar e concluir sessão
              </Button>
            )}
          </div>
        </>
      }
    >
      <div className="reg-grade">
        <form
          ref={formulario}
          className="reg-form"
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              salvar(false);
            }
          }}
          onSubmit={(e) => {
            e.preventDefault();
            salvar(false);
          }}
        >
          <div className="reg-linha">
            <label>
              Sessão vinculada
              <Select
                nome="sessao"
                valor={r.sessao === null ? "" : String(r.sessao)}
                aoMudar={(v) => {
                  const s = escolhas.find((item) => item.id === Number(v));
                  alterar({ sessao: s?.id ?? null, data: s?.data ?? r.data });
                }}
                opcoes={[
                  { valor: "", rotulo: "Sem vínculo" },
                  ...escolhas.map((s) => ({
                    valor: String(s.id),
                    rotulo: `${dataBr(s.data)} · ${hora(s.inicio)}`,
                  })),
                ]}
                rotuloAcessivel="Sessão vinculada"
              />
            </label>
            <label>
              Data
              <CampoData
                name="data"
                required
                value={r.data}
                onChange={(data) => alterar({ data })}
              />
            </label>
          </div>
          {vinculada?.observacoes && (
            <p className="reg-nota">
              <strong>Observação da agenda:</strong> {vinculada.observacoes}
            </p>
          )}
          <label>
            Demanda principal
            <Input
              name="demanda"
              data-autofocus
              required
              maxLength={255}
              value={r.demanda}
              onChange={(e) => alterar({ demanda: e.target.value })}
              autoComplete="off"
            />
          </label>
          <label>
            Anotações
            <Textarea
              name="anotacoes"
              className="reg-anotacoes"
              maxLength={20000}
              value={r.anotacoes}
              onChange={(e) => alterar({ anotacoes: e.target.value })}
            />
          </label>
          <div className="reg-linha reg-humores">
            {humor("chegou", "Como chegou")}
            {humor("humor", "Humor na sessão")}
            {humor("saiu", "Como saiu")}
          </div>
          <label>
            Retomar na próxima sessão
            <Textarea
              name="retomar"
              rows={2}
              maxLength={1000}
              placeholder="Opcional. Aparece no próximo atendimento."
              value={r.retomar}
              onChange={(e) => alterar({ retomar: e.target.value })}
            />
          </label>
        </form>
        <Contexto
          p={p}
          dados={dados}
          atual={registro}
          data={r.data}
          avaliarRisco={avaliarRisco}
        />
      </div>
    </PainelAmplo>
  );
}
