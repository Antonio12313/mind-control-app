import { Button } from "@/shared/ui/button";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ZodError } from "zod";
import {
  CircleCheck,
  CircleX,
  FileText,
  RotateCcw,
  Trash2,
  UserX,
} from "lucide-react";
import { Painel } from "@/shared/ui/base";
import { CampoData } from "@/shared/ui/CampoData";
import { CampoHora, CampoMoeda, moedaInicial } from "@/shared/ui/campos";
import { Input, Textarea } from "@/shared/ui/form";
import { Select } from "@/shared/ui/select";
import { confirmar } from "@/shared/confirmar";
import {
  limparErrosFormulario,
  marcarErroCampo,
  marcarErroZod,
} from "@/shared/ui/validacao";
import { centavos } from "@/shared/format";
import { hora, dia, local, dataBr } from "@/shared/datas";
import { formas, origens } from "@/features/dinheiro/schema";

import type { Sessao } from "./repository";
import {
  agendar,
  editar,
  opcoes,
  concluir,
  mudarStatus,
  minutos,
} from "./service";

export type Edicao = {
  s?: Sessao;
  paciente?: number;
  data: string;
  inicio?: number;
  concluir?: boolean;
};
type Props = {
  edicao: Edicao;
  oculto: boolean;
  mostrar: () => void;
  fechar: (salvou: boolean) => void;
  ficha: (paciente: number, sessao?: number) => void;
  cadastro: () => void;
};
const valorInicial = (n?: number | null) => moedaInicial(n);
type Dados = Awaited<ReturnType<typeof opcoes>>;
export function Editor(props: Props) {
  const [dados, set] = useState<Dados>(),
    [erro, falhou] = useState(false);
  useEffect(() => {
    opcoes()
      .then(set)
      .catch(() => falhou(true));
  }, []);
  if (props.oculto)
    return (
      <Painel titulo="Sessão" fechar={() => props.fechar(false)}>
        <p>
          Nomes e valores estão ocultos pelo modo de privacidade. Mostre os
          nomes para editar ou concluir esta sessão.
        </p>
        <Button className="primario mt-4" onClick={props.mostrar}>
          Mostrar nomes e valores
        </Button>
      </Painel>
    );
  if (!dados || !dados.pacientes.length)
    return (
      <Painel titulo="Sessão" fechar={() => props.fechar(false)}>
        {!dados ? (
          <p>
            {erro ? "A leitura falhou. Feche e tente de novo." : "Carregando…"}
          </p>
        ) : (
          <Button className="link" onClick={props.cadastro}>
            Cadastre um paciente para começar
          </Button>
        )}
      </Painel>
    );
  return <Formulario {...props} {...dados} />;
}
function Formulario({
  edicao,
  fechar,
  ficha,
  pacientes,
  contas,
}: Props & Dados) {
  const { s } = edicao;
  const [acao, trocar] = useState(edicao.concluir ? "Realizada" : "Editar");
  const [p, setP] = useState(s?.paciente ?? edicao.paciente ?? 0);
  const paciente = pacientes.find((v) => v.id === p);
  const [data, setData] = useState(s?.data ?? edicao.data);
  const [valor, setValor] = useState<string>(
    valorInicial(s ? s.valor : paciente?.valor_sessao),
  );
  const convenio = paciente?.tipo === "Convênio";
  const [escolha, setEscolha] = useState(convenio ? "Pendente" : "");
  const [vencimento, setVencimento] = useState(
    dia(data, convenio ? paciente.prazo_convenio_dias : 0),
  );
  const [pagoEm, setPago] = useState(local());
  const [conta, setConta] = useState(contas[0]?.id ?? 0);
  const [erro, avisar] = useState(""),
    [salvando, aguarde] = useState(false),
    [sujo, definirSujo] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const falta = acao === "Falta",
    finalizar = falta || acao === "Realizada";
  function mudar(a: string) {
    trocar(a);
    avisar("");
    setEscolha(a === "Realizada" && convenio ? "Pendente" : "");
  }
  async function prepararFinalizacao(alvo: "Realizada" | "Falta") {
    if (salvando || !s || !formRef.current) return;
    const elemento = formRef.current;
    if (!elemento.reportValidity()) return;
    limparErrosFormulario(elemento);
    const form = new FormData(elemento);
    aguarde(true);
    avisar("");
    try {
      const n = valor.trim() ? centavos.parse(valor.replace(/^-/, "")) : null;
      await editar(
        s.id,
        {
          data,
          inicio: minutos(String(form.get("hora"))),
          paciente: p,
          duracao: Number(form.get("duracao")),
          valor: n,
          observacoes: String(form.get("notas")),
        },
        form.has("proximas"),
      );
      definirSujo(false);
      trocar(alvo);
      setEscolha(alvo === "Realizada" && convenio ? "Pendente" : "");
      setVencimento(
        dia(data, convenio ? (paciente?.prazo_convenio_dias ?? 0) : 0),
      );
    } catch (e) {
      if (marcarErroZod(elemento, e)) {
        avisar("");
      } else if (e instanceof ZodError) {
        avisar("Confira os valores, a data e a hora.");
      } else {
        const texto =
          e instanceof Error
            ? e.message
            : "Revise os campos e tente novamente.";
        if (texto.includes("valor maior que zero")) {
          const campo = elemento.querySelector('[name="valor"]');
          if (campo && marcarErroCampo(campo, texto)) {
            avisar("");
            return;
          }
        }
        avisar(texto);
      }
    } finally {
      aguarde(false);
    }
  }
  async function verFicha() {
    if (!s) return;
    if (
      sujo &&
      acao !== "Salvo" &&
      !(await confirmar("Descartar as alterações desta sessão?"))
    )
      return;
    ficha(s.paciente);
  }
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const elemento = e.currentTarget;
    limparErrosFormulario(elemento);
    const form = new FormData(elemento);
    if (salvando) return;
    aguarde(true);
    try {
      const n = valor.trim() ? centavos.parse(valor.replace(/^-/, "")) : null;
      if (finalizar && s) {
        if (!escolha) throw Error("Escolha uma opção de cobrança.");
        await concluir(
          s.id,
          n,
          escolha === "Pago"
            ? {
                status: "Pago",
                data: pagoEm,
                forma: formas.find((f) => f === form.get("forma"))!,
                conta,
                origem: origens.find((o) => o === form.get("origem"))!,
              }
            : escolha === "Pendente"
              ? { status: "Pendente", data: vencimento }
              : null,
          falta,
        );
        if (!falta) {
          definirSujo(false);
          mudar("Salvo");
          return;
        }
      } else {
        const campos = {
          data,
          inicio: minutos(String(form.get("hora"))),
          paciente: p,
          duracao: Number(form.get("duracao")),
          valor: n,
          observacoes: String(form.get("notas")),
        };
        if (s) await editar(s.id, campos, form.has("proximas"));
        else await agendar(campos, Number(form.get("repetir")));
      }
      definirSujo(false);
      fechar(true);
    } catch (e) {
      if (marcarErroZod(elemento, e)) {
        avisar("");
      } else if (e instanceof ZodError) {
        avisar("Confira os valores, a data e a hora.");
      } else {
        const texto =
          e instanceof Error
            ? e.message
            : "Revise os campos e tente novamente.";
        if (texto.includes("valor maior que zero")) {
          const campo = elemento.querySelector('[name="valor"]');
          if (campo && marcarErroCampo(campo, texto)) {
            avisar("");
            return;
          }
        }
        avisar(texto);
      }
    } finally {
      aguarde(false);
    }
  }
  async function alterar(a: "Excluir" | "Cancelada" | "Agendada") {
    if (!s) return;
    const estorno = s.pagamento === "Pago";
    if (
      !(await confirmar(
        (estorno ? "Estornar o pagamento e " : "") +
          {
            Excluir: "excluir a sessão",
            Cancelada: "cancelar a sessão",
            Agendada: "voltar a sessão para agendada",
          }[a] +
          "?",
      ))
    )
      return;
    try {
      await mudarStatus(s.id, a, estorno);
      definirSujo(false);
      fechar(true);
    } catch (e) {
      avisar(
        e instanceof Error ? e.message : "Não foi possível alterar a sessão.",
      );
    }
  }
  async function fecharPainel() {
    if (
      sujo &&
      acao !== "Salvo" &&
      !(await confirmar("Descartar as alterações desta sessão?"))
    )
      return;
    fechar(acao === "Salvo");
  }
  const titulo =
    acao === "Salvo"
      ? "Sessão realizada"
      : finalizar
        ? falta
          ? "Registrar falta"
          : "Concluir sessão"
        : s
          ? "Editar sessão"
          : "Nova sessão";
  const campoValor =
    escolha !== "Isenta" ? (
      <CampoMoeda
        nome="valor"
        rotulo="Valor da sessão (R$)"
        valor={valor}
        onChange={setValor}
        required={finalizar}
      />
    ) : null;
  return (
    <Painel className="painel-agenda" titulo={titulo} fechar={fecharPainel}>
      {acao === "Salvo" && s ? (
        <div className="grid gap-4">
          <Button className="primario" onClick={() => ficha(s.paciente, s.id)}>
            Registrar a sessão
          </Button>
          <Button onClick={() => fechar(true)}>Agora não</Button>
        </div>
      ) : (
        <form
          ref={formRef}
          className="form-agenda"
          onSubmit={enviar}
          onChange={() => definirSujo(true)}
        >
          {finalizar && s ? (
            <div className="agenda-larga agenda-resumo">
              <h2 className="serif">{paciente?.nome ?? s.nome}</h2>
              <p>
                {dataBr(data)} · {convenio ? "Convênio" : "Particular"}
              </p>
            </div>
          ) : (
            <>
              <label className="agenda-larga">
                Paciente
                <Select
                  obrigatorio
                  valor={p ? String(p) : ""}
                  aoMudar={(v) => {
                    const id = Number(v);
                    setP(id);
                    setValor(
                      valorInicial(
                        pacientes.find((q) => q.id === id)?.valor_sessao,
                      ),
                    );
                  }}
                  placeholder="Escolher paciente"
                  opcoes={[
                    { valor: "", rotulo: "Escolher paciente" },
                    ...pacientes.map((q) => ({
                      valor: String(q.id),
                      rotulo: q.nome,
                    })),
                  ]}
                />
              </label>
              <div className="agenda-linha agenda-linha-3 agenda-larga">
                <label>
                  Data
                  <CampoData value={data} onChange={setData} required />
                </label>
                <label>
                  Hora
                  <CampoHora
                    nome="hora"
                    inicial={hora(s?.inicio ?? edicao.inicio ?? 540)}
                  />
                </label>
                <label>
                  Duração em minutos
                  <Input
                    name="duracao"
                    required
                    type="number"
                    min={5}
                    max={480}
                    defaultValue={s?.duracao ?? 50}
                  />
                </label>
              </div>
              <div className="agenda-linha agenda-larga">
                {!s && (
                  <label>
                    Repetir
                    <Select
                      nome="repetir"
                      inicial="0"
                      opcoes={[
                        { valor: "0", rotulo: "Só esta vez" },
                        { valor: "7", rotulo: "Semanal por 12 semanas" },
                        { valor: "14", rotulo: "Quinzenal por 12 semanas" },
                      ]}
                    />
                  </label>
                )}
                {campoValor}
              </div>
              {s?.serie && s.status === "Agendada" ? (
                <label className="agenda-larga agenda-check">
                  <input type="checkbox" name="proximas" /> Alterar esta e as
                  próximas agendadas
                </label>
              ) : null}
              <label className="agenda-larga">
                Observações
                <Textarea
                  name="notas"
                  rows={2}
                  defaultValue={s?.observacoes}
                  maxLength={2000}
                />
              </label>
            </>
          )}
          {finalizar && (
            <>
              {campoValor && (
                <div className="agenda-linha agenda-larga">{campoValor}</div>
              )}
              <fieldset className="agenda-pagamento agenda-larga">
                <legend>{falta ? "Cobrar a falta?" : "Pagamento"}</legend>
                {convenio && (
                  <p className="agenda-nota">
                    Convênio: sugestão de <strong>Ficou a receber</strong> com
                    vencimento em {dataBr(vencimento)}.
                  </p>
                )}
                <div className="agenda-radios">
                  {[
                    ["Pago", "Recebi agora"],
                    ["Pendente", "Ficou a receber"],
                    ...(falta ? [["Isenta", "Não cobrar"]] : []),
                  ].map(([v, label]) => (
                    <label key={v}>
                      <input
                        type="radio"
                        name="escolha"
                        required
                        checked={escolha === v}
                        onChange={() => setEscolha(v)}
                      />{" "}
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              {escolha === "Pendente" && (
                <label>
                  Vencimento
                  <CampoData
                    value={vencimento}
                    onChange={setVencimento}
                    required
                  />
                </label>
              )}
              {escolha === "Pago" && (
                <>
                  <label>
                    Forma
                    <Select
                      obrigatorio
                      nome="forma"
                      inicial=""
                      placeholder="Escolha a forma"
                      opcoes={[
                        { valor: "", rotulo: "Escolha a forma" },
                        ...formas,
                      ]}
                    />
                  </label>
                  <details className="agenda-detalhes agenda-larga">
                    <summary>Data, conta e recebido como</summary>
                    <label>
                      Data de pagamento
                      <CampoData value={pagoEm} onChange={setPago} />
                    </label>
                    <label>
                      Conta
                      <Select
                        valor={String(conta)}
                        aoMudar={(v) => setConta(Number(v))}
                        opcoes={contas.map((c) => ({
                          valor: String(c.id),
                          rotulo: c.nome,
                        }))}
                      />
                    </label>
                    <label>
                      Recebido como
                      <Select
                        key={conta}
                        nome="origem"
                        inicial={
                          contas.find((c) => c.id === conta)?.tipo === "CNPJ"
                            ? "CNPJ"
                            : "Pessoa física"
                        }
                        opcoes={[...origens]}
                      />
                    </label>
                  </details>
                </>
              )}
            </>
          )}
          {erro && (
            <p role="alert" className="alerta agenda-larga">
              {erro}
            </p>
          )}
          <div className="agenda-acoes agenda-larga">
            <Button
              disabled={salvando}
              className={s && !finalizar ? "primario" : "primario agenda-larga"}
            >
              {finalizar
                ? falta
                  ? "Confirmar falta"
                  : "Concluir"
                : s
                  ? "Salvar"
                  : "Agendar"}
            </Button>
            {s && !finalizar && (
              <>
                <Button
                  type="button"
                  className="contorno"
                  onClick={() => void verFicha()}
                >
                  <FileText aria-hidden="true" />
                  Ver ficha
                </Button>
                {s.status === "Agendada" ? (
                  <>
                    <Button
                      type="button"
                      className="contorno agenda-concluir"
                      disabled={salvando}
                      onClick={() => void prepararFinalizacao("Realizada")}
                    >
                      <CircleCheck aria-hidden="true" />
                      Concluir sessão
                    </Button>
                    <Button
                      type="button"
                      className="contorno"
                      disabled={salvando}
                      onClick={() => void prepararFinalizacao("Falta")}
                    >
                      <UserX aria-hidden="true" />
                      Registrar falta
                    </Button>
                    <Button
                      type="button"
                      className="contorno"
                      onClick={() => void alterar("Cancelada")}
                    >
                      <CircleX aria-hidden="true" />
                      Cancelar sessão
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    className="contorno"
                    onClick={() => void alterar("Agendada")}
                  >
                    <RotateCcw aria-hidden="true" />
                    Voltar para agendada
                  </Button>
                )}
                <Button
                  type="button"
                  className="agenda-perigo"
                  onClick={() => void alterar("Excluir")}
                >
                  <Trash2 aria-hidden="true" />
                  Excluir sessão
                </Button>
              </>
            )}
          </div>
        </form>
      )}
    </Painel>
  );
}
