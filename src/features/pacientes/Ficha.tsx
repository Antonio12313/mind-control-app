import { Button } from "@/shared/ui/button";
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
  FileDown,
  NotebookPen,
  Trash2,
} from "lucide-react";
import { confirmar } from "@/shared/confirmar";
import { dataBr, hora, idade, local } from "@/shared/datas";
import { iniciais, reais } from "@/shared/format";
import { Abas, Novo } from "@/shared/ui/base";
import { Input } from "@/shared/ui/form";
import { Cadastro } from "./Cadastro";
import { Erro, useAcao, useLeitura } from "./interface";
import { nomeDe, rotuloRisco } from "./schema";
import { pacientes, pagamentos as listar } from "./service";
import { EditorAnamnese } from "../prontuario/Anamnese";
import { EditorRegistro, type AlvoRegistro } from "../prontuario/Registro";
import { EditorRisco, PainelRisco } from "../prontuario/Risco";
import {
  acompanhamento,
  carregar,
  desfazer,
  excluirRegistro,
  linhaDoTempo,
  resumo,
  sessaoSugerida,
  type Evento,
  type Prontuario,
} from "../prontuario/service";
import type { AvaliacaoRisco, Historico } from "../prontuario/schema";
import "./ficha.css";

type Props = {
  id: number;
  oculto: boolean;
  voltar: () => void;
  agendar: (id: number) => void;
  pagamentos: () => void;
  mostrar: () => void;
  sessao?: number;
  revisao: number;
  concluir: (sessao: number) => Promise<void>;
};

async function ler(id: number) {
  const [[p], dados] = await Promise.all([pacientes(id), carregar(id)]);
  if (!p) throw new Error();
  return { p, dados };
}

function Pagamentos({ id, abrir }: { id: number; abrir: () => void }) {
  const { valor, estado } = useLeitura(listar, id);
  if (!valor) return estado;
  return (
    <>
      <header className="secao">
        <h2>Pagamentos</h2>
        <Button className="contorno" onClick={abrir}>
          Ver em Dinheiro
        </Button>
      </header>
      {!valor.length && <p>Nenhum lançamento vinculado a este cadastro.</p>}
      {valor.map((l, i) => (
        <div className="cobranca" key={i}>
          <span>{l.descricao}</span>
          <time>{dataBr(l.competencia)}</time>
          <strong>{reais(l.valor)}</strong>
          <small>{l.status}</small>
        </div>
      ))}
    </>
  );
}

export function Ficha(props: Props) {
  if (props.oculto)
    return (
      <div className="painel">
        <h1>Ficha oculta</h1>
        <p>
          Nomes, valores e dados clínicos estão ocultos pelo modo de
          privacidade.
        </p>
        <div className="acoes mt-4">
          <Button className="primario" onClick={props.mostrar}>
            Mostrar nomes e valores
          </Button>
          <Button className="contorno" onClick={props.voltar}>
            Voltar
          </Button>
        </div>
      </div>
    );
  return <Conteudo key={props.id + "-" + props.sessao} {...props} />;
}
function Acompanhamento({ dados }: { dados: Prontuario }) {
  const agora = new Date();
  const r = acompanhamento(
    dados,
    local(agora),
    agora.getHours() * 60 + agora.getMinutes(),
  );
  const medicacao = dados.anamnese?.medicacao.trim();
  return (
    <dl className="painel ficha-acompanhamento">
      <div>
        <dt>Próxima sessão</dt>
        <dd>
          {r.proxima
            ? `${dataBr(r.proxima.data)} às ${hora(r.proxima.inicio)}`
            : "Sem agendamento"}
        </dd>
      </div>
      <div>
        <dt>Última sessão</dt>
        <dd>{r.ultima ? dataBr(r.ultima.data) : "Nenhuma realizada"}</dd>
      </div>
      <div>
        <dt>Presença</dt>
        <dd>
          {r.realizadas} {r.realizadas === 1 ? "realizada" : "realizadas"} ·{" "}
          {r.faltas} {r.faltas === 1 ? "falta" : "faltas"}
        </dd>
      </div>
      {r.retomar && (
        <div className="ficha-largo">
          <dt>Retomar na próxima sessão</dt>
          <dd title={r.retomar}>{r.retomar}</dd>
        </div>
      )}
      {medicacao && (
        <div className="ficha-largo">
          <dt>Tratamento e medicação em uso</dt>
          <dd title={medicacao}>{medicacao}</dd>
        </div>
      )}
    </dl>
  );
}
function EventoSessao({
  evento: { data, sessao: s },
  registrar,
}: {
  evento: Evento;
  registrar: (sessao: number) => void;
}) {
  if (!s) return null;
  const aberta = s.status === "Agendada";
  return (
    <article className="registro">
      <time>{dataBr(data)}</time>
      <div className="min-w-0 wrap-anywhere">
        <h3 className="ficha-sessao-status">
          {aberta ? "Sessão sem conclusão" : `Sessão · ${s.status}`}
          {s.status === "Realizada" && " sem registro"}
        </h3>
        {s.observacoes && (
          <p className="ficha-sessao-nota whitespace-pre-wrap">
            {s.observacoes}
          </p>
        )}
      </div>
      {(aberta || s.status === "Realizada") && (
        <Button className="link" onClick={() => registrar(s.id)}>
          <NotebookPen />
          Registrar
        </Button>
      )}
    </article>
  );
}
function Conteudo({
  id,
  voltar,
  agendar,
  pagamentos,
  sessao,
  revisao,
  concluir,
}: Props) {
  const { valor, estado, recarregar } = useLeitura(ler, id, revisao);
  const [aba, mudar] = useState("Prontuário");
  const [anamnese, abrir] = useState(false);
  const [registro, editar] = useState<AlvoRegistro | null>(
    sessao ? { sessao } : null,
  );
  const [risco, avaliar] = useState<AvaliacaoRisco | "nova">();
  const [termo, buscar] = useState("");
  const [excluido, guardar] = useState<Historico>();
  const [retorno, avisar] = useState("");
  const { erro, ocupado, executar } = useAcao();
  if (!valor) return estado;
  const { p, dados } = valor,
    a = dados.anamnese;
  const nome = nomeDe(p);
  const agora = new Date();
  const eventos = linhaDoTempo(
    dados,
    local(agora),
    agora.getHours() * 60 + agora.getMinutes(),
    termo,
  );
  const temHistorico = dados.registros.length + dados.sessoes.length > 0;
  const rascunhosNovos = dados.rascunhos.filter((v) => !v.registro);
  return (
    <>
      <div className="fixo">
        <Button className="link" onClick={voltar}>
          <ArrowLeft />
          Pacientes
        </Button>
        <header className="topo ficha ficha-topo">
          <div className="flex items-center gap-4 min-w-0">
            <div className="avatar shrink-0">{iniciais(nome)}</div>
            <div className="min-w-0">
              <h1 className="serif truncate" title={nome}>
                {nome}
              </h1>
              <p className="ficha-meta">
                <span>{idade(p.nascimento, local())}</span>
                {p.telefone && (
                  <span className="ficha-meta-item">
                    <Phone />
                    {p.telefone}
                  </span>
                )}
                {p.risco === 1 && (
                  <span className="alerta ficha-risco">
                    <TriangleAlert />
                    {rotuloRisco(p)}
                  </span>
                )}
              </p>
            </div>
          </div>
          {p.arquivado_em ? (
            <small>Cadastro arquivado</small>
          ) : (
            <Button className="primario" onClick={() => agendar(id)}>
              <CalendarPlus />
              Agendar
            </Button>
          )}
        </header>
        <Abas
          opcoes={["Prontuário", "Cadastro", "Pagamentos"]}
          ativa={aba}
          mudar={mudar}
        />
      </div>
      {aba === "Cadastro" ? (
        <Cadastro p={p} voltar={voltar} atualizar={recarregar} />
      ) : aba === "Pagamentos" ? (
        <Pagamentos id={id} abrir={pagamentos} />
      ) : (
        <>
          <Acompanhamento dados={dados} />
          <PainelRisco
            p={p}
            dados={dados}
            avaliar={(v) => avaliar(v ?? "nova")}
            recarregar={recarregar}
          />
          {a ? (
            <details className="painel ficha-anamnese">
              <summary>
                <span className="ficha-anamnese-icone" aria-hidden="true">
                  <BookOpen />
                </span>
                <span className="ficha-anamnese-nome">Anamnese</span>
                <small
                  className={
                    a.rascunho
                      ? "ficha-selo ficha-selo-rascunho"
                      : "ficha-selo ficha-selo-atualizada"
                  }
                >
                  <span className="ficha-selo-ponto" aria-hidden="true" />
                  {a.rascunho ? "Rascunho" : "Atualizada"} em{" "}
                  {dataBr(dados.atualizacao!)}
                </small>
                <ChevronDown />
              </summary>
              <div className="ficha-anamnese-corpo">
                <dl className="ficha-resumo">
                  {resumo(a).map(([campo, v]) => (
                    <div
                      key={campo}
                      className={
                        v === "Não informado" || v === "Não avaliado"
                          ? "ficha-resumo-vazio"
                          : undefined
                      }
                    >
                      <dt>
                        <small>{campo}</small>
                      </dt>
                      <dd className="serif whitespace-pre-wrap wrap-anywhere">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
                <Button
                  className="contorno ficha-anamnese-editar"
                  onClick={() => abrir(true)}
                >
                  <Pencil />
                  {a.rascunho ? "Continuar anamnese" : "Editar anamnese"}
                </Button>
              </div>
            </details>
          ) : (
            <div className="painel ficha-vazia">
              <span className="ficha-vazia-icone" aria-hidden="true">
                <BookOpen />
              </span>
              <div className="ficha-vazia-texto">
                <h2>Anamnese</h2>
                <p>Nenhuma anamnese preenchida.</p>
              </div>
              <Button className="contorno" onClick={() => abrir(true)}>
                <BookOpen />
                Preencher anamnese
              </Button>
            </div>
          )}
          <header className="secao ficha-registros-topo">
            <h2>Histórico</h2>
            <div className="acoes">
              <Button
                className="link"
                disabled={ocupado}
                onClick={() => {
                  void executar(async () => {
                    if (
                      !(await confirmar(
                        "O PDF contém dados sigilosos e ficará fora do banco criptografado. Guarde em local protegido. " +
                          (dados.rascunhos.length
                            ? "Rascunhos não salvos ficam de fora. "
                            : "") +
                          "Exportar?",
                      ))
                    )
                      return;
                    const { exportar } = await import("../prontuario/pdf");
                    const arquivo = await exportar(p, dados);
                    avisar(
                      arquivo
                        ? `PDF salvo em ${arquivo}`
                        : "Exportação cancelada.",
                    );
                  });
                }}
              >
                <FileDown />
                Exportar PDF
              </Button>
              <Novo
                texto="Novo registro"
                abrir={() => editar({ sessao: sessaoSugerida(dados, local()) })}
              />
            </div>
          </header>
          <Erro texto={erro} />
          <p role="status">{retorno}</p>
          {excluido && (
            <p>
              Registro excluído.{" "}
              <Button
                className="link"
                disabled={ocupado}
                onClick={() =>
                  void executar(async () => {
                    await desfazer(id, excluido);
                    guardar(undefined);
                    recarregar();
                    avisar("Registro restaurado.");
                  })
                }
              >
                Desfazer
              </Button>
            </p>
          )}
          <div className="ficha-registros">
            {temHistorico && (
              <Input
                type="search"
                className="ficha-busca"
                aria-label="Buscar no histórico"
                placeholder="Buscar no histórico"
                value={termo}
                onChange={(e) => buscar(e.target.value)}
              />
            )}
            {rascunhosNovos.map((v) => (
              <div className="ficha-rascunho" key={v.id}>
                <div className="min-w-0 wrap-anywhere">
                  <strong>Rascunho</strong>
                  <p>
                    {v.dados.data && dataBr(v.dados.data)}
                    {v.dados.demanda && " · " + v.dados.demanda}
                  </p>
                </div>
                <Button
                  className="contorno"
                  onClick={() => editar({ rascunho: v.id })}
                >
                  <Pencil />
                  Continuar
                </Button>
              </div>
            ))}
            {termo.trim() && !eventos.length && (
              <p className="py-4">Nada encontrado para “{termo.trim()}”.</p>
            )}
            {!termo.trim() && !eventos.length && !rascunhosNovos.length && (
              <div className="painel ficha-vazia ficha-vazia-registros">
                <span className="ficha-vazia-icone" aria-hidden="true">
                  <NotebookPen />
                </span>
                <div className="ficha-vazia-texto">
                  <p>Selecione Novo registro para anotar o atendimento.</p>
                </div>
              </div>
            )}
            {eventos.map((evento) => {
              const r = evento.registro;
              if (!r)
                return (
                  <EventoSessao
                    key={evento.chave}
                    evento={evento}
                    registrar={(alvo) => editar({ sessao: alvo })}
                  />
                );
              return (
                <article className="registro" key={evento.chave}>
                  <time>
                    {dataBr(r.data)}
                    {r.editado_em && <small className="block">Editado</small>}
                  </time>
                  <div className="min-w-0 wrap-anywhere">
                    <h3 className="serif">{r.demanda}</h3>
                    <small className="ficha-registro-humor">
                      {r.chegou && "Chegou " + r.chegou}
                      {r.humor && " Humor " + r.humor}
                      {(r.chegou || r.humor) && r.saiu && <ArrowRight />}
                      {r.saiu && "Saiu " + r.saiu}
                    </small>
                    <p className="serif whitespace-pre-wrap">{r.anotacoes}</p>
                    {r.retomar && (
                      <p className="ficha-sessao-nota whitespace-pre-wrap">
                        <strong>Retomar:</strong> {r.retomar}
                      </p>
                    )}
                    {evento.sessao?.observacoes && (
                      <p className="ficha-sessao-nota whitespace-pre-wrap">
                        <strong>Agenda:</strong> {evento.sessao.observacoes}
                      </p>
                    )}
                  </div>
                  <div className="acoes">
                    <Button
                      className="link"
                      onClick={() => editar({ registro: r.id })}
                    >
                      <Pencil />
                      {evento.edicao ? "Continuar edição" : "Editar"}
                    </Button>
                    <Button
                      title="Excluir registro"
                      aria-label="Excluir registro"
                      className="ficha-excluir"
                      disabled={ocupado}
                      onClick={() => {
                        void executar(async () => {
                          if (
                            !(await confirmar(
                              "Excluir este registro de sessão?",
                            ))
                          )
                            return;
                          await excluirRegistro(id, r.id);
                          guardar(r);
                          recarregar();
                          avisar("");
                        });
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
          {anamnese && (
            <EditorAnamnese
              p={p}
              dados={dados}
              fechar={() => {
                abrir(false);
                recarregar();
              }}
            />
          )}
          {registro && (
            <EditorRegistro
              p={p}
              alvo={registro}
              avaliarRisco={() => avaliar("nova")}
              dados={dados}
              fechar={() => {
                editar(null);
                recarregar();
              }}
              salvo={(sessaoParaConcluir) => {
                editar(null);
                avisar("Registro salvo.");
                recarregar();
                if (sessaoParaConcluir)
                  void executar(() => concluir(sessaoParaConcluir));
              }}
            />
          )}
          {risco && (
            <EditorRisco
              paciente={id}
              avaliacao={risco === "nova" ? undefined : risco}
              fechar={() => avaliar(undefined)}
              salvo={() => {
                avaliar(undefined);
                avisar("Avaliação de risco salva.");
                recarregar();
              }}
            />
          )}
        </>
      )}
    </>
  );
}
