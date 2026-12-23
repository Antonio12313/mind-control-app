import { Button } from "@/shared/ui/button";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ZodError } from "zod";
import {
  CircleCheck,
  CircleX,
  FileText,
  NotebookPen,
  Plus,
  RotateCcw,
  Trash2,
  UserX,
} from "lucide-react";
import { Painel } from "@/shared/ui/base";
import { CampoData } from "@/shared/ui/CampoData";
import {
  CampoHora,
  CampoMoeda,
  CampoTelefone,
  moedaInicial,
} from "@/shared/ui/campos";
import { Input, Textarea } from "@/shared/ui/form";
import { Select } from "@/shared/ui/select";
import { confirmar } from "@/shared/confirmar";
import {
  limparErrosFormulario,
  marcarErroCampo,
  marcarErroZod,
} from "@/shared/ui/validacao";
import { centavos, reais } from "@/shared/format";
import { hora, dia, local, dataBr } from "@/shared/datas";
import { formas, origens } from "@/features/dinheiro/schema";
import { cadastrarRapido, nomeRepetido } from "@/features/pacientes/service";
import {
  calcularConvenio,
  convenioDoPaciente,
} from "@/features/convenios/service";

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
  if (!dados)
    return (
      <Painel titulo="Sessão" fechar={() => props.fechar(false)}>
        <p>
          {erro ? "A leitura falhou. Feche e tente de novo." : "Carregando…"}
        </p>
      </Painel>
    );
  return (
    <Formulario
      {...props}
      {...dados}
      recarregar={async () => set(await opcoes())}
    />
  );
}
function Formulario({
  edicao,
  fechar,
  ficha,
  pacientes,
  contas,
  recarregar,
}: Props & Dados & { recarregar: () => Promise<void> }) {
  const { s } = edicao;
  const [acao, trocar] = useState(edicao.concluir ? "Realizada" : "Editar");
  const [p, setP] = useState(s?.paciente ?? edicao.paciente ?? 0);
  const paciente = pacientes.find((v) => v.id === p);
  const [novo, cadastrar] = useState(!edicao.s && !pacientes.length);
  const [data, setData] = useState(s?.data ?? edicao.data);
  const [duracao, setDuracao] = useState(String(s?.duracao ?? 50));
  const [valor, setValor] = useState<string>(
    valorInicial(s ? s.valor : paciente?.valor_sessao),
  );
  const ehConvenio = paciente?.tipo === "Convênio";
  const convenio = convenioDoPaciente(paciente);
  const duracaoNumero = Number(duracao);
  const duracaoValida = Number.isFinite(duracaoNumero) && duracaoNumero > 0;
  const calculoConvenio =
    convenio && duracaoValida
      ? calcularConvenio(convenio, duracaoNumero)
      : null;
  const [escolha, setEscolha] = useState(ehConvenio ? "Pendente" : "");
  const [vencimento, setVencimento] = useState(
    dia(data, convenio?.prazo_dias ?? 0),
  );
  const [pagoEm, setPago] = useState(local());
  const [conta, setConta] = useState(contas[0]?.id ?? 0);
  const contaEscolhida = contas.find((c) => c.id === conta);
  const [outraOrigem, setOrigem] = useState<string>();
  const origem =
    outraOrigem ?? (contaEscolhida?.tipo === "CNPJ" ? "CNPJ" : "Pessoa física");
  const [mudarRecebimento, detalhar] = useState(false);
  const [erro, avisar] = useState(""),
    [salvando, aguarde] = useState(false),
    [sujo, definirSujo] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const falta = acao === "Falta",
    finalizar = falta || acao === "Realizada";
  function valorDoFormulario(duracaoMin: number, semCobranca = false) {
    if (convenio)
      return semCobranca ? null : calcularConvenio(convenio, duracaoMin).valor;
    return valor.trim() ? centavos.parse(valor.replace(/^-/, "")) : null;
  }
  function mudar(a: string) {
    trocar(a);
    avisar("");
    setEscolha(a === "Realizada" && ehConvenio ? "Pendente" : "");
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
      const n = valorDoFormulario(Number(form.get("duracao")));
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
      setEscolha(alvo === "Realizada" && ehConvenio ? "Pendente" : "");
      setVencimento(dia(data, convenio?.prazo_dias ?? 0));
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
  async function verFicha(sessao?: number) {
    if (!s) return;
    if (
      sujo &&
      acao !== "Salvo" &&
      !(await confirmar("Descartar as alterações desta sessão?"))
    )
      return;
    ficha(s.paciente, sessao);
  }
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const elemento = e.currentTarget;
    limparErrosFormulario(elemento);
    const form = new FormData(elemento);
    if (salvando) return;
    aguarde(true);
    let cadastrado = false;
    try {
      const duracaoMin =
        finalizar && s ? s.duracao : Number(form.get("duracao"));
      const n = valorDoFormulario(
        duracaoMin,
        finalizar && escolha === "Isenta",
      );
      if (finalizar && s) {
        if (!ehConvenio && !escolha)
          throw Error("Escolha uma opção de cobrança.");
        const recebimento = ehConvenio
          ? falta && escolha === "Isenta"
            ? null
            : { status: "Pendente" as const, data: null }
          : escolha === "Pago"
            ? {
                status: "Pago" as const,
                data: pagoEm,
                forma: formas.find((f) => f === form.get("forma"))!,
                conta,
                origem: origens.find((o) => o === origem)!,
              }
            : escolha === "Pendente"
              ? { status: "Pendente" as const, data: vencimento }
              : null;
        await concluir(s.id, n, recebimento, falta);
        if (!falta && !s.registro) {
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
        if (novo) {
          const nome = String(form.get("nome"));
          if (
            (await nomeRepetido(nome)) &&
            !(await confirmar(
              `Já existe um paciente chamado ${nome.trim()}. Cadastrar outro com o mesmo nome?`,
            ))
          )
            return;
          campos.paciente = await cadastrarRapido(
            nome,
            String(form.get("telefone")),
          );
          // If scheduling fails, a retry must not register the patient again.
          cadastrado = true;
          await recarregar();
          setP(campos.paciente);
          cadastrar(false);
        }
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
        avisar(cadastrado ? `Paciente cadastrado. ${texto}` : texto);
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
      convenio ? (
        <div className="agenda-convenio">
          <span className="agenda-convenio-nome">{convenio.nome}</span>
          <small>
            {calculoConvenio
              ? `${duracaoNumero} min = ${calculoConvenio.sessoes} ${
                  calculoConvenio.sessoes === 1 ? "sessão" : "sessões"
                } × ${reais(convenio.valor_sessao)} = ${reais(calculoConvenio.valor)}`
              : "Informe a duração para calcular o valor pelo convênio."}
          </small>
        </div>
      ) : (
        <CampoMoeda
          nome="valor"
          rotulo="Valor da sessão (R$)"
          valor={valor}
          onChange={setValor}
          required={finalizar}
        />
      )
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
          data-novo={novo || undefined}
          onSubmit={enviar}
          onChange={() => definirSujo(true)}
        >
          {finalizar && s ? (
            <div className="agenda-larga agenda-resumo">
              <h2 className="serif">{paciente?.nome ?? s.nome}</h2>
              <p>
                {dataBr(data)} ·{" "}
                {convenio
                  ? convenio.nome
                  : ehConvenio
                    ? "Convênio"
                    : "Particular"}
              </p>
            </div>
          ) : (
            <>
              <div className="agenda-larga">
                <div className="agenda-paciente-topo">
                  <span>{novo ? "Nome do paciente" : "Paciente"}</span>
                  {!s && !!pacientes.length && (
                    <Button
                      type="button"
                      className="link"
                      onClick={() => {
                        cadastrar(!novo);
                        setP(0);
                        setValor("");
                      }}
                    >
                      {novo ? (
                        "Escolher da lista"
                      ) : (
                        <>
                          <Plus />
                          Paciente novo
                        </>
                      )}
                    </Button>
                  )}
                </div>
                {novo ? (
                  <div className="agenda-linha">
                    <div>
                      <Input
                        name="nome"
                        aria-label="Nome do paciente novo"
                        required
                        maxLength={255}
                        autoFocus
                        autoComplete="off"
                      />
                    </div>
                    <label>
                      Telefone (opcional)
                      <CampoTelefone nome="telefone" />
                    </label>
                  </div>
                ) : (
                  <Select
                    obrigatorio
                    rotuloAcessivel="Paciente"
                    valor={p ? String(p) : ""}
                    aoMudar={(v) => {
                      const id = Number(v);
                      setP(id);
                      const escolhido = pacientes.find((q) => q.id === id);
                      setValor(valorInicial(escolhido?.valor_sessao));
                      const dadosConvenio = convenioDoPaciente(escolhido);
                      if (dadosConvenio)
                        setVencimento(dia(data, dadosConvenio.prazo_dias ?? 0));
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
                )}
              </div>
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
                    value={duracao}
                    onChange={(e) => setDuracao(e.target.value)}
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
              {ehConvenio && !falta ? (
                <p className="agenda-nota agenda-larga">
                  {convenio?.nome ?? "Convênio"}: o valor ficará em{" "}
                  <strong>Ficou a receber</strong> no financeiro, sem data de
                  vencimento.
                </p>
              ) : (
                <fieldset className="agenda-pagamento agenda-larga">
                  <legend>{falta ? "Cobrar a falta?" : "Pagamento"}</legend>
                  {ehConvenio && (
                    <p className="agenda-nota">
                      {convenio?.nome ?? "Convênio"}: o valor ficará em{" "}
                      <strong>Ficou a receber</strong> no financeiro, sem data
                      de vencimento.
                    </p>
                  )}
                  <div className="agenda-radios">
                    {(ehConvenio
                      ? [
                          ["Pendente", "Ficou a receber"],
                          ...(falta ? [["Isenta", "Não cobrar"]] : []),
                        ]
                      : [
                          ["Pago", "Recebi agora"],
                          ["Pendente", "Ficou a receber"],
                          ...(falta ? [["Isenta", "Não cobrar"]] : []),
                        ]
                    ).map(([v, label]) => (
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
              )}
              {!ehConvenio && escolha === "Pendente" && (
                <label>
                  Vencimento
                  <CampoData
                    value={vencimento}
                    onChange={setVencimento}
                    required
                  />
                </label>
              )}
              {!ehConvenio && escolha === "Pago" && (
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
                  <section className="opcional agenda-larga">
                    <label className="opcional-marcar">
                      <input
                        type="checkbox"
                        checked={mudarRecebimento}
                        aria-expanded={mudarRecebimento}
                        onChange={(e) => {
                          detalhar(e.target.checked);
                          if (e.target.checked) return;
                          setPago(local());
                          setConta(contas[0]?.id ?? 0);
                          setOrigem(undefined);
                        }}
                      />
                      <span>
                        Mudar data ou conta do recebimento
                        <small>
                          Vai ficar: {pagoEm ? dataBr(pagoEm) : "sem data"} ·{" "}
                          {contaEscolhida?.nome ?? "sem conta"} · {origem}
                        </small>
                      </span>
                    </label>
                    {mudarRecebimento && (
                      <div className="opcional-campos">
                        <label>
                          Data de pagamento
                          <CampoData
                            value={pagoEm}
                            onChange={setPago}
                            required
                          />
                        </label>
                        <label>
                          Conta
                          <Select
                            valor={String(conta)}
                            aoMudar={(v) => {
                              setConta(Number(v));
                              setOrigem(undefined);
                            }}
                            opcoes={contas.map((c) => ({
                              valor: String(c.id),
                              rotulo: c.nome,
                            }))}
                          />
                        </label>
                        <label>
                          Recebido como
                          <Select
                            valor={origem}
                            aoMudar={setOrigem}
                            opcoes={[...origens]}
                          />
                        </label>
                      </div>
                    )}
                  </section>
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
                {s.status === "Agendada" && s.data <= local() ? (
                  <Button
                    type="button"
                    className="contorno agenda-concluir"
                    data-guia="atender"
                    title="Abre a ficha com o registro desta sessão"
                    onClick={() => void verFicha(s.id)}
                  >
                    <NotebookPen aria-hidden="true" />
                    Atender
                  </Button>
                ) : (
                  <Button
                    type="button"
                    className="contorno"
                    onClick={() => void verFicha()}
                  >
                    <FileText aria-hidden="true" />
                    Ver ficha
                  </Button>
                )}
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
