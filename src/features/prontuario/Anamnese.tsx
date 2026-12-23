import { Button } from "@/shared/ui/button";
import { ZodError } from "zod";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  BookOpen,
  Check,
  ChevronRight,
  ClipboardList,
  LoaderCircle,
  Plus,
  Stethoscope,
  Trash2,
  TriangleAlert,
  User,
  Users,
} from "lucide-react";
import { PainelAmplo } from "@/shared/ui/base";
import { formatarCpf, formatarTelefone } from "@/shared/ui/campos";
import { Input, Textarea } from "@/shared/ui/form";
import { Select } from "@/shared/ui/select";
import { dataBr, idade, local } from "@/shared/datas";
import { confirmar } from "@/shared/confirmar";
import { marcarErroCampo } from "@/shared/ui/validacao";
import { iniciais } from "@/shared/format";
import { Erro } from "../pacientes/interface";
import { mensagem, rotuloRisco, type Paciente } from "../pacientes/schema";
import { anamnese, familiar, opcoes, rotulos, type Anamnese } from "./schema";
import { salvarAnamnese, type Prontuario } from "./service";
import "./anamnese.css";

const percepcoes = [
  "choro",
  "tristeza",
  "pensamento",
  "linguagem",
  "risco",
] as const;
const seletores = ["escolaridade", "estado_civil", "cor"] as const;
const generos = [
  "",
  "Feminino",
  "Masculino",
  "Não binário",
  "Outro",
  "Prefiro não informar",
];
const avaliacoes = [
  { valor: null, texto: "Não avaliado" },
  { valor: 1, texto: "Sim" },
  { valor: 0, texto: "Não" },
] as const;
const abas = [
  { id: "identificacao", rotulo: "Identificação", icone: <User /> },
  { id: "familia", rotulo: "Família", icone: <Users /> },
  { id: "demandas", rotulo: "Demandas", icone: <ClipboardList /> },
  { id: "percepcoes", rotulo: "Percepções", icone: <Stethoscope /> },
] as const;
type AbaId = (typeof abas)[number]["id"];
type Demanda =
  | "queixa"
  | "desde"
  | "situacoes"
  | "rede"
  | "expectativas"
  | "objetivos"
  | "medicacao"
  | "substancias";
type Familiar = Anamnese["familia"][number];
const preenchido = (f: Familiar) =>
  [f.nome, f.parentesco, f.ocupacao, f.telefone, f.cpf].some((v) => v.trim()) ||
  f.idade !== null ||
  !!f.faz_atendimento;

function Campo({
  rotulo,
  className,
  children,
}: {
  rotulo: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={className ? `anam-campo ${className}` : "anam-campo"}>
      <span>{rotulo}</span>
      {children}
    </label>
  );
}

export function EditorAnamnese({
  p,
  dados: prontuario,
  fechar,
}: {
  p: Paciente;
  dados: Prontuario;
  fechar: () => void;
}) {
  const [a, definir] = useState(
    () =>
      prontuario.anamnese ?? anamnese.parse({ familia: prontuario.familia }),
  );
  const [aba, definirAba] = useState<AbaId>("identificacao");
  const [status, informar] = useState(""),
    [erro, falha] = useState(""),
    [ocupado, ocupar] = useState(false);
  const salvo = a.rascunho ? "Rascunho salvo" : "Alterações salvas",
    naoSalvo = a.rascunho ? "Rascunho não salvo" : "Alterações não salvas";
  const fila = useRef(Promise.resolve()),
    alterado = useRef(false),
    botoesAba = useRef<Record<string, HTMLButtonElement | null>>({});
  function salvar(dados: Anamnese, digitando = false) {
    informar("Salvando…");
    const escrita = fila.current.then(() =>
      salvarAnamnese(p.id, dados, digitando),
    );
    fila.current = escrita.catch(() => {});
    return escrita;
  }
  function alterar(campos: Partial<Anamnese>) {
    const dados = { ...a, ...campos };
    definir(dados);
    alterado.current = true;
    void salvar(dados, true).then(
      () => {
        informar(salvo);
        falha("");
      },
      (e) => {
        falha(mensagem(e));
        informar(naoSalvo);
      },
    );
  }
  async function concluir(rascunho: boolean) {
    if (ocupado) return;
    if (rascunho && !alterado.current) {
      fechar();
      return;
    }
    ocupar(true);
    try {
      // Closing a finished anamnesis keeps it finished.
      const familia = rascunho ? a.familia.filter(preenchido) : a.familia;
      await salvar({ ...a, familia, rascunho: rascunho ? a.rascunho : 0 });
      fechar();
    } catch (e) {
      const aviso = mensagem(e);
      informar("");
      ocupar(false);
      function focarCampo(nome: string, texto: string) {
        const campo = document.querySelector<HTMLInputElement>(
          `[name="${nome}"]`,
        );
        if (!campo || !marcarErroCampo(campo, texto)) return false;
        window.requestAnimationFrame(() => campo.focus());
        falha("");
        return true;
      }
      if (e instanceof ZodError && e.issues[0]?.path[0] === "familia") {
        const [, indice, campo] = e.issues[0].path;
        if (typeof indice === "number" && typeof campo === "string") {
          irParaAba("familia");
          if (focarCampo(`fam-${indice}-${campo}`, aviso)) return;
        }
      }
      if (aviso.includes("Família")) {
        irParaAba("familia");
        const indice = a.familia.findIndex((f) => !f.nome.trim());
        if (
          indice >= 0 &&
          focarCampo(
            `fam-${indice}-nome`,
            "Informe o nome do familiar ou remova a linha vazia.",
          )
        )
          return;
      }
      falha(aviso);
    }
  }
  function membro(i: number, campos: Partial<Familiar>) {
    alterar({
      familia: a.familia.map((m, j) => (j === i ? { ...m, ...campos } : m)),
    });
  }
  function adicionarFamiliar() {
    alterar({ familia: [...a.familia, familiar.parse({})] });
  }
  const disponiveis = prontuario.pessoas.filter(
    (v) => v.nome.trim() && !a.familia.some((f) => f.id === v.id),
  );
  const trazer = disponiveis.length > 0 && (
    <div className="anam-trazer">
      <small>Já no cadastro do paciente:</small>
      {disponiveis.map((v) => (
        <Button
          key={v.id}
          type="button"
          className="contorno"
          onClick={() =>
            alterar({
              familia: [...a.familia.filter(preenchido), familiar.parse(v)],
            })
          }
        >
          <Plus aria-hidden="true" />
          {v.nome}
        </Button>
      ))}
    </div>
  );
  function texto(k: Demanda | "observacoes", linhas = 2) {
    return (
      <Textarea
        rows={linhas}
        maxLength={5000}
        value={a[k]}
        onChange={(e) => alterar({ [k]: e.target.value })}
      />
    );
  }
  function atalhoSalvar(e: KeyboardEvent<HTMLElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      void concluir(false);
    }
  }
  function navegarAbas(e: KeyboardEvent<HTMLDivElement>) {
    const atual = abas.findIndex((item) => item.id === aba);
    let indice = -1;
    if (e.key === "ArrowRight") indice = (atual + 1) % abas.length;
    else if (e.key === "ArrowLeft")
      indice = (atual - 1 + abas.length) % abas.length;
    else if (e.key === "Home") indice = 0;
    else if (e.key === "End") indice = abas.length - 1;
    if (indice < 0) return;
    e.preventDefault();
    irParaAba(abas[indice].id, true);
  }
  const estadoRascunho =
    status === "Salvando…"
      ? "salvando"
      : status === salvo
        ? "salvo"
        : status === naoSalvo
          ? "falha"
          : "ocioso";
  const avaliadas = percepcoes.filter((k) => a[k] !== null).length;
  const indiceAba = abas.findIndex((item) => item.id === aba);
  const proximaAba = abas[indiceAba + 1];
  const opcoesGenero = generos.includes(a.genero)
    ? generos
    : [...generos, a.genero];
  function irParaAba(id: AbaId, focar = false) {
    definirAba(id);
    document
      .getElementById(`anam-painel-${id}`)
      ?.closest(".amplo-corpo")
      ?.scrollTo({ top: 0 });
    if (focar) botoesAba.current[id]?.focus();
  }
  return (
    <PainelAmplo
      titulo={"Anamnese de " + p.nome}
      fechar={() => void concluir(true)}
      abas={
        <div
          className="anam-abas"
          role="tablist"
          aria-label="Seções da anamnese"
          onKeyDown={navegarAbas}
        >
          {abas.map((item) => {
            const ativa = aba === item.id;
            const contagem =
              item.id === "familia"
                ? a.familia.length
                : item.id === "percepcoes"
                  ? avaliadas
                  : 0;
            return (
              <Button
                key={item.id}
                ref={(el) => {
                  botoesAba.current[item.id] = el;
                }}
                type="button"
                role="tab"
                id={`anam-aba-${item.id}`}
                aria-selected={ativa}
                aria-controls={`anam-painel-${item.id}`}
                tabIndex={ativa ? 0 : -1}
                className="anam-aba"
                onClick={() => irParaAba(item.id)}
              >
                {item.icone}
                <span>{item.rotulo}</span>
                {contagem > 0 && (
                  <span className="anam-aba-contagem">
                    {item.id === "percepcoes" ? `${contagem}/5` : contagem}
                  </span>
                )}
              </Button>
            );
          })}
        </div>
      }
      cabecalho={
        <>
          <span className="anam-icone" aria-hidden="true">
            <BookOpen />
          </span>
          <div className="anam-cabecalho-texto">
            <h2>Anamnese</h2>
            <p className="anam-paciente">
              <span>{p.nome}</span>
            </p>
          </div>
        </>
      }
      rodape={
        <div className="anam-rodape-conteudo">
          <div className="anam-rodape-estado">
            <small
              role="status"
              className="anam-status"
              data-estado={estadoRascunho}
            >
              {estadoRascunho === "salvando" && (
                <LoaderCircle className="anam-girar" aria-hidden="true" />
              )}
              {estadoRascunho === "salvo" && <Check aria-hidden="true" />}
              {estadoRascunho === "falha" && (
                <TriangleAlert aria-hidden="true" />
              )}
              {status || "Rascunho automático · Ctrl/⌘ + Enter salva."}
            </small>
            <Erro texto={erro} />
          </div>
          <div className="anam-rodape-acoes">
            <Button
              type="button"
              className="link"
              disabled={ocupado}
              onClick={() => void concluir(true)}
            >
              Fechar
            </Button>
            {proximaAba ? (
              <>
                <Button
                  type="button"
                  className="contorno"
                  disabled={ocupado}
                  onClick={() => void concluir(false)}
                >
                  Salvar anamnese
                </Button>
                <Button
                  type="button"
                  className="primario"
                  disabled={ocupado}
                  onClick={() => irParaAba(proximaAba.id, true)}
                >
                  Próxima: {proximaAba.rotulo}
                  <ChevronRight aria-hidden="true" />
                </Button>
              </>
            ) : (
              <Button
                type="button"
                className="primario"
                disabled={ocupado}
                onClick={() => void concluir(false)}
              >
                Salvar anamnese
              </Button>
            )}
          </div>
        </div>
      }
    >
      <fieldset
        disabled={ocupado}
        className="anam-form"
        onKeyDown={atalhoSalvar}
      >
        <div
          className="anam-painel"
          role="tabpanel"
          id="anam-painel-identificacao"
          aria-labelledby="anam-aba-identificacao"
          hidden={aba !== "identificacao"}
        >
          <div className="anam-identidade">
            <span className="anam-identidade-avatar" aria-hidden="true">
              {iniciais(p.nome)}
            </span>
            <div className="anam-identidade-texto">
              <p className="anam-identidade-nome">
                {p.nome}
                {p.nome_social && <span> · {p.nome_social}</span>}
              </p>
              <p className="anam-identidade-meta">
                {p.nascimento && dataBr(p.nascimento) + " · "}
                {idade(p.nascimento, local())}
              </p>
            </div>
            {p.risco === 1 && (
              <span className="alerta anam-identidade-risco">
                <TriangleAlert aria-hidden="true" />
                {rotuloRisco(p)}
              </span>
            )}
          </div>
          <h3 className="anam-subtitulo">Dados pessoais e sociodemográficos</h3>
          <div className="anam-grade-identificacao">
            <Campo rotulo={rotulos.genero} className="anam-col-2">
              <Select
                valor={a.genero}
                aoMudar={(v) => alterar({ genero: v })}
                opcoes={opcoesGenero.map((v) => ({
                  valor: v,
                  rotulo: v || "Não informado",
                }))}
                rotuloAcessivel={rotulos.genero}
              />
            </Campo>
            <Campo rotulo={rotulos.ocupacao} className="anam-col-4">
              <Input
                maxLength={255}
                value={a.ocupacao}
                onChange={(e) => alterar({ ocupacao: e.target.value })}
              />
            </Campo>
            {seletores.map((k) => (
              <Campo key={k} rotulo={rotulos[k]} className="anam-col-2">
                <Select
                  valor={a[k]}
                  aoMudar={(v) => alterar({ [k]: v })}
                  opcoes={opcoes[k].map((v) => ({
                    valor: v,
                    rotulo: v || "Não informado",
                  }))}
                  rotuloAcessivel={rotulos[k]}
                />
              </Campo>
            ))}
          </div>
        </div>

        <div
          className="anam-painel"
          role="tabpanel"
          id="anam-painel-familia"
          aria-labelledby="anam-aba-familia"
          hidden={aba !== "familia"}
        >
          <p className="anam-intro">Composição e vínculos familiares</p>
          {trazer}
          {a.familia.length === 0 ? (
            <div className="anam-familia-vazia">
              <span className="anam-familia-vazia-icone" aria-hidden="true">
                <Users />
              </span>
              <div>
                <p className="anam-familia-vazia-titulo">
                  Nenhum familiar adicionado.
                </p>
                <p className="anam-familia-vazia-texto">
                  Registre quem compõe a rede familiar do paciente.
                </p>
              </div>
              <Button
                type="button"
                className="contorno"
                onClick={adicionarFamiliar}
              >
                <Plus aria-hidden="true" />
                Adicionar familiar
              </Button>
            </div>
          ) : (
            <>
              <div className="anam-familia-lista">
                {a.familia.map((f, i) => (
                  <div
                    className="anam-familiar"
                    role="group"
                    aria-labelledby={`anam-familiar-${i}`}
                    key={f.id}
                  >
                    <div className="anam-familiar-topo">
                      <h4 id={`anam-familiar-${i}`}>Familiar {i + 1}</h4>
                      <Button
                        type="button"
                        className="anam-remover"
                        aria-label={`Remover familiar ${i + 1}`}
                        onClick={async () => {
                          if (
                            await confirmar(
                              "Remover este familiar da anamnese?",
                            )
                          )
                            alterar({
                              familia: a.familia.filter((_, j) => j !== i),
                            });
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                        Remover
                      </Button>
                    </div>
                    <div className="anam-familiar-campos">
                      <Campo rotulo="Nome" className="anam-fam-nome">
                        <Input
                          name={`fam-${i}-nome`}
                          value={f.nome}
                          maxLength={255}
                          onChange={(e) => membro(i, { nome: e.target.value })}
                        />
                      </Campo>
                      <Campo rotulo="Idade" className="anam-fam-idade">
                        <Input
                          name={`fam-${i}-idade`}
                          type="number"
                          min={0}
                          max={120}
                          value={f.idade ?? ""}
                          onChange={(e) =>
                            membro(i, {
                              idade:
                                e.target.value === ""
                                  ? null
                                  : Number(e.target.value),
                            })
                          }
                        />
                      </Campo>
                      <Campo
                        rotulo="Parentesco"
                        className="anam-fam-parentesco"
                      >
                        <Input
                          value={f.parentesco}
                          maxLength={255}
                          onChange={(e) =>
                            membro(i, { parentesco: e.target.value })
                          }
                        />
                      </Campo>
                      <Campo
                        rotulo="Profissão ou ocupação"
                        className="anam-fam-profissao"
                      >
                        <Input
                          value={f.ocupacao}
                          maxLength={255}
                          onChange={(e) =>
                            membro(i, { ocupacao: e.target.value })
                          }
                        />
                      </Campo>
                      <Campo rotulo="Telefone" className="anam-fam-contato">
                        <Input
                          name={`fam-${i}-telefone`}
                          value={formatarTelefone(f.telefone)}
                          inputMode="tel"
                          placeholder="(00) 00000-0000"
                          autoComplete="off"
                          onChange={(e) =>
                            membro(i, {
                              telefone: formatarTelefone(e.target.value),
                            })
                          }
                        />
                      </Campo>
                      <Campo rotulo="CPF" className="anam-fam-contato">
                        <Input
                          name={`fam-${i}-cpf`}
                          value={formatarCpf(f.cpf)}
                          inputMode="numeric"
                          placeholder="000.000.000-00"
                          autoComplete="off"
                          onChange={(e) =>
                            membro(i, { cpf: formatarCpf(e.target.value) })
                          }
                        />
                      </Campo>
                    </div>
                    <label className="anam-check anam-fam-check">
                      <input
                        type="checkbox"
                        checked={!!f.faz_atendimento}
                        onChange={(e) =>
                          membro(i, {
                            faz_atendimento: e.target.checked ? 1 : 0,
                          })
                        }
                      />
                      <span>Faz atendimento psicológico</span>
                    </label>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                className="contorno anam-add"
                onClick={adicionarFamiliar}
              >
                <Plus aria-hidden="true" />
                Adicionar familiar
              </Button>
            </>
          )}
        </div>

        <div
          className="anam-painel"
          role="tabpanel"
          id="anam-painel-demandas"
          aria-labelledby="anam-aba-demandas"
          hidden={aba !== "demandas"}
        >
          <div className="anam-demandas-grade">
            <section className="anam-grupo">
              <h3 className="anam-subtitulo">Queixa e contexto</h3>
              <div className="anam-campos">
                <Campo rotulo={rotulos.queixa}>{texto("queixa", 4)}</Campo>
                <Campo rotulo={rotulos.desde}>
                  <Input
                    maxLength={255}
                    value={a.desde}
                    onChange={(e) => alterar({ desde: e.target.value })}
                  />
                </Campo>
                <Campo rotulo={rotulos.situacoes}>
                  {texto("situacoes", 3)}
                </Campo>
                <Campo rotulo={rotulos.rede}>{texto("rede", 3)}</Campo>
              </div>
            </section>
            <section className="anam-grupo">
              <h3 className="anam-subtitulo">Cuidado e objetivos</h3>
              <div className="anam-campos">
                <Campo rotulo={rotulos.expectativas}>
                  {texto("expectativas", 3)}
                </Campo>
                <Campo rotulo={rotulos.objetivos}>
                  {texto("objetivos", 3)}
                </Campo>
                <div className="anam-duplas">
                  <Campo rotulo={rotulos.medicacao}>{texto("medicacao")}</Campo>
                  <Campo rotulo={rotulos.substancias}>
                    {texto("substancias")}
                  </Campo>
                </div>
                <div className="anam-acompanhamento">
                  <label className="anam-check">
                    <input
                      type="checkbox"
                      checked={!!a.acompanhamento}
                      onChange={(e) =>
                        alterar({
                          acompanhamento: e.target.checked ? 1 : 0,
                          duracao_anterior: "",
                        })
                      }
                    />
                    <span>Já fez acompanhamento</span>
                  </label>
                  {!!a.acompanhamento && (
                    <Campo rotulo={rotulos.duracao_anterior}>
                      <Input
                        value={a.duracao_anterior}
                        maxLength={255}
                        onChange={(e) =>
                          alterar({ duracao_anterior: e.target.value })
                        }
                      />
                    </Campo>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>

        <div
          className="anam-painel"
          role="tabpanel"
          id="anam-painel-percepcoes"
          aria-labelledby="anam-aba-percepcoes"
          hidden={aba !== "percepcoes"}
        >
          <p className="anam-intro">Observação clínica inicial</p>
          <div className="anam-percepcoes-grade">
            <div className="anam-percepcoes">
              {percepcoes.map((k) => {
                const alerta = k === "risco" && a.risco === 1;
                return (
                  <div
                    key={k}
                    className={
                      alerta
                        ? "anam-percepcao anam-percepcao-alerta"
                        : "anam-percepcao"
                    }
                  >
                    <span className="anam-percepcao-nome">
                      {alerta && <TriangleAlert aria-hidden="true" />}
                      {rotulos[k]}
                    </span>
                    <div
                      className="anam-segmento"
                      role="group"
                      aria-label={rotulos[k]}
                    >
                      {avaliacoes.map((opcao) => (
                        <Button
                          type="button"
                          key={opcao.texto}
                          aria-pressed={a[k] === opcao.valor}
                          onClick={() => alterar({ [k]: opcao.valor })}
                        >
                          {opcao.texto}
                        </Button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <Campo rotulo={rotulos.observacoes} className="anam-observacoes">
              {texto("observacoes", 6)}
            </Campo>
          </div>
        </div>
      </fieldset>
    </PainelAmplo>
  );
}
