import { Button } from "@/shared/ui/button";
import { useEstreita } from "@/shared/ui/estreita";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Clock3,
  NotebookPen,
  ReceiptText,
  TriangleAlert,
  CircleAlert,
  CalendarDays,
  Plus,
} from "lucide-react";
import { dataBr, hora, titulo, dia, local, mes } from "@/shared/datas";
import { Novo, Linha, Abas, Painel } from "@/shared/ui/base";
import { reais } from "@/shared/format";
import {
  listar,
  pendentes,
  proxima,
  semConclusao as abertas,
} from "@/features/agenda/service";
import type { Sessao } from "@/features/agenda/repository";
import type { Edicao } from "@/features/agenda/Editor";
import { carregar, resumo, soma } from "@/features/dinheiro/service";
import { CampoData } from "@/shared/ui/CampoData";

type Props = {
  agenda: boolean;
  oculto: boolean;
  abrir: (e: Edicao) => void;
  ficha: (id: number, sessao?: number) => void;
  dinheiro: (f?: "atrasados" | "documentos") => void;
  revisao: number;
};
type Resolver = {
  faltam: Sessao[];
  abertas: Sessao[];
  atrasos: number;
  documentos: number;
  entrou: number;
  pendenteMes: number;
};
const pos = (min: number) => "calc(" + min / 60 + " * var(--hora))";
const contagem = (n: number) => (n === 1 ? "1 sessão" : `${n} sessões`);
const comecoSemana = (data: string) =>
  dia(data, -((new Date(data + "T12:00").getDay() + 6) % 7));

async function carregarLateral(hoje: string): Promise<Resolver> {
  const periodo = mes(hoje);
  const [faltam, anteriores, dados] = await Promise.all([
    pendentes(),
    abertas(hoje),
    carregar(periodo),
  ]);
  const r = resumo(dados, periodo, "Consultório", hoje);
  const abertasMes = r.abertas.filter(
    (l) => (l.vencimento ?? l.competencia).slice(0, 7) === periodo,
  );
  return {
    faltam,
    abertas: anteriores,
    atrasos: r.vencidas.length,
    documentos: r.documentos.length,
    entrou: r.entrou,
    pendenteMes: soma(abertasMes),
  };
}

export function Hoje({
  agenda,
  oculto,
  abrir,
  ficha,
  dinheiro,
  revisao,
}: Props) {
  const [relogio, atualizar] = useState(() => new Date());
  const hoje = local(relogio),
    agora = relogio.getHours() * 60 + relogio.getMinutes();
  const [data, selecionar] = useState(hoje),
    [modo, modoAgenda] = useState("Semana");
  const [semRegistro, ver] = useState(false);
  const [semConclusao, verSemConclusao] = useState(false);
  const semana = agenda && modo === "Semana";
  // Seven columns do not fit in a narrow window: show the days and one of them.
  const estreita = useEstreita();
  const faixa = semana && estreita;
  const grade = semana && !estreita;
  const de = agenda ? (semana ? comecoSemana(data) : data) : hoje;
  const ate = semana ? dia(de, 6) : de;
  const [tentativaAgenda, repetirAgenda] = useState(0);
  const [tentativaLateral, repetirLateral] = useState(0);
  const chaveAgenda = [de, ate, revisao, tentativaAgenda].join("|");
  const [resultadoAgenda, definirResultadoAgenda] = useState<{
    chave: string;
    lista?: Sessao[];
    erro: boolean;
  }>();
  const chaveLateral = [hoje, revisao, tentativaLateral].join("|");
  const [resultadoLateral, definirResultadoLateral] = useState<{
    chave: string;
    dados?: Resolver;
    erro: boolean;
  }>();

  useEffect(() => {
    const timer = setInterval(() => atualizar(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let ativo = true;
    void listar(de, ate).then(
      (lista) => {
        if (ativo)
          definirResultadoAgenda({ chave: chaveAgenda, lista, erro: false });
      },
      () => {
        if (ativo) definirResultadoAgenda({ chave: chaveAgenda, erro: true });
      },
    );
    return () => {
      ativo = false;
    };
  }, [de, ate, chaveAgenda]);

  useEffect(() => {
    if (agenda) return;
    let ativo = true;
    void carregarLateral(hoje).then(
      (dados) => {
        if (ativo)
          definirResultadoLateral({ chave: chaveLateral, dados, erro: false });
      },
      () => {
        if (ativo) definirResultadoLateral({ chave: chaveLateral, erro: true });
      },
    );
    return () => {
      ativo = false;
    };
  }, [agenda, hoje, chaveLateral]);

  const agendaAtual =
    resultadoAgenda?.chave === chaveAgenda ? resultadoAgenda : undefined;
  const lista = agendaAtual?.lista;
  const erroAgenda = agendaAtual?.erro ?? false;
  const lateralAtual =
    !agenda && resultadoLateral?.chave === chaveLateral
      ? resultadoLateral
      : undefined;
  const r = lateralAtual?.dados;
  const erroLateral = lateralAtual?.erro ?? false;
  const ativas = (lista ?? []).filter((s) => s.status !== "Cancelada");
  const atrasada = (s: Sessao) =>
    s.status === "Agendada" &&
    (s.data < hoje || (s.data === hoje && s.inicio + s.duracao <= agora));
  const semConclusaoAteHoje = agenda
    ? []
    : [...(lista ?? []).filter((s) => atrasada(s)), ...(r?.abertas ?? [])];
  const inicio = Math.min(
    480,
    ...ativas.map((s) => Math.floor(s.inicio / 60) * 60),
  );
  const fim = Math.min(
    1440,
    Math.max(
      agenda ? 1140 : 900,
      ...ativas.map((s) => Math.ceil((s.inicio + s.duracao) / 60) * 60),
      !agenda ? Math.min(1440, Math.ceil((agora + 1) / 60) * 60) : 0,
    ),
  );
  const dias = Array.from({ length: semana ? 7 : 1 }, (_, i) => dia(de, i));
  const abrirData = (d: string) => {
    selecionar(d);
    modoAgenda("Dia");
  };
  const diaDaSemana = (d: string, sessoes: number) => (
    <Button
      key={d}
      className="dia"
      aria-current={d === hoje ? "date" : undefined}
      aria-pressed={faixa ? d === data : undefined}
      aria-label={`${titulo(d, { weekday: "long" })}, ${dataBr(d)}, ${contagem(sessoes)}`}
      title={dataBr(d)}
      onClick={() => (faixa ? selecionar(d) : abrirData(d))}
    >
      <span>{titulo(d, { weekday: "short" }).replace(".", "")}</span>
      <strong>{Number(d.slice(8))}</strong>
      {faixa ? (
        <i data-sessoes={sessoes || undefined} />
      ) : (
        <small>{sessoes ? contagem(sessoes) : "Livre"}</small>
      )}
    </Button>
  );
  const nome = (s: Sessao) => (oculto ? "Paciente" : s.nome);
  const pular = (d: number) => selecionar(dia(data, d * (semana ? 7 : 1)));
  const referencia = useRef<HTMLDivElement>(null);
  const ultima = useRef("");
  useEffect(() => {
    if (agenda) return;
    function atalho(e: KeyboardEvent) {
      if (e.altKey && e.key.toLowerCase() === "c") {
        const s = proxima(ativas, agora);
        if (s) {
          e.preventDefault();
          abrir({ s, data: s.data, concluir: true });
        }
      }
    }
    window.addEventListener("keydown", atalho);
    return () => window.removeEventListener("keydown", atalho);
  }, [agenda, ativas, agora, abrir]);

  useEffect(() => {
    if (
      (!agenda || !semana) &&
      lista &&
      ativas.length &&
      ultima.current !== hoje &&
      referencia.current
    ) {
      const main = referencia.current.closest("main");
      if (main) {
        main.scrollTop = Math.max(
          0,
          referencia.current.getBoundingClientRect().top + main.scrollTop - 300,
        );
        ultima.current = hoje;
      }
    }
  }, [agenda, semana, lista, ativas.length, hoje]);

  return (
    <>
      <header className="topo">
        <div>
          <h1>{agenda ? "Agenda" : "Hoje"}</h1>
          <p>
            <CalendarDays />
            {semana
              ? dataBr(de) + " a " + dataBr(ate)
              : titulo(de, { weekday: "long" }) + ", " + dataBr(de)}
          </p>
        </div>
        <Novo
          texto="Nova sessão"
          guia="nova-sessao"
          contorno={!agenda && ativas.length > 0}
          abrir={() => abrir({ data: agenda ? data : hoje })}
        />
      </header>
      {agenda && (
        <header className="filtros">
          <div className="acoes">
            <Button className="contorno" onClick={() => selecionar(hoje)}>
              Hoje
            </Button>
            <Button aria-label="Anterior" onClick={() => pular(-1)}>
              <ChevronLeft />
            </Button>
            <CampoData
              value={data}
              onChange={(v) => {
                if (v) selecionar(v);
              }}
            />
            <Button aria-label="Seguinte" onClick={() => pular(1)}>
              <ChevronRight />
            </Button>
          </div>
          <Abas ativa={modo} opcoes={["Semana", "Dia"]} mudar={modoAgenda} />
        </header>
      )}
      <div className={agenda ? "" : "colunas"}>
        <section>
          {!agenda && (
            <header className="secao">
              <h2>Agenda do dia</h2>
              {!!ativas.length && (
                <small>
                  {ativas.filter((s) => s.status === "Realizada").length} de{" "}
                  {ativas.length} realizadas
                </small>
              )}
            </header>
          )}
          <small className="dica">
            {estreita
              ? "Clique em um espaço livre para agendar."
              : "Passe o mouse em um espaço livre para ver o horário e clique para agendar."}
          </small>
          {!agendaAtual ? (
            <p role="status">Carregando agenda…</p>
          ) : erroAgenda && !lista ? (
            <div role="alert" className="alerta">
              <CircleAlert />
              <span>Não foi possível carregar a agenda.</span>
              <Button
                className="link"
                onClick={() => repetirAgenda((n) => n + 1)}
              >
                Tentar novamente
              </Button>
            </div>
          ) : (
            <>
              {erroAgenda && (
                <div role="alert" className="alerta">
                  <CircleAlert />
                  <span>Não foi possível atualizar a agenda.</span>
                  <Button
                    className="link"
                    onClick={() => repetirAgenda((n) => n + 1)}
                  >
                    Tentar novamente
                  </Button>
                </div>
              )}
              {lista && !ativas.length && (
                <p className="painel">
                  {agenda
                    ? "Sem sessões neste período. Use Nova sessão para agendar."
                    : "Seu dia está livre. Agende uma sessão quando quiser."}
                  {!agenda && (
                    <Button
                      className="link ml-2"
                      onClick={() => abrir({ data: hoje })}
                    >
                      Agendar sessão
                    </Button>
                  )}
                </p>
              )}
              {lista && (
                <>
                  {faixa && (
                    <div className="tira">
                      {dias.map((d) =>
                        diaDaSemana(
                          d,
                          ativas.filter((s) => s.data === d).length,
                        ),
                      )}
                    </div>
                  )}
                  <div className={grade ? "semanal" : ""}>
                    {(faixa ? [data] : dias).map((d, i) => {
                      const sessoes = ativas.filter((s) => s.data === d);
                      const destaque =
                        d === hoje ? proxima(sessoes, agora) : undefined;
                      return (
                        <div
                          key={d}
                          className={grade && d === hoje ? "coluna-hoje" : ""}
                        >
                          {grade && diaDaSemana(d, sessoes.length)}
                          <div
                            className="regua"
                            data-guia={d === hoje ? "hoje" : undefined}
                            style={{ height: pos(fim - inicio) }}
                          >
                            {Array.from(
                              { length: (fim - inicio) / 60 },
                              (_, j) => {
                                const m = inicio + j * 60;
                                return (
                                  <div
                                    key={m}
                                    className="hora"
                                    style={{
                                      top: pos(m - inicio),
                                      height: pos(60),
                                    }}
                                  >
                                    {!i && <span>{hora(m)}</span>}
                                    {[m, m + 30]
                                      .filter(
                                        (v) =>
                                          !sessoes.some(
                                            (s) =>
                                              s.inicio < v + 30 &&
                                              v < s.inicio + s.duracao,
                                          ),
                                      )
                                      .map((v) => (
                                        <Button
                                          key={v}
                                          className={
                                            v === m ? "vaga" : "vaga meia"
                                          }
                                          aria-label={`Agendar em ${dataBr(d)} às ${hora(v)}`}
                                          onClick={() =>
                                            abrir({ data: d, inicio: v })
                                          }
                                        >
                                          <Plus aria-hidden="true" />
                                          {hora(v)}
                                        </Button>
                                      ))}
                                  </div>
                                );
                              },
                            )}
                            <div
                              className="sessoes"
                              role="list"
                              aria-label={"Sessões de " + dataBr(d)}
                            >
                              {sessoes.map((s) => {
                                const feita = s.status === "Realizada",
                                  atual = destaque === s,
                                  atrasou = atrasada(s),
                                  final = hora((s.inicio + s.duracao) % 1440),
                                  estado = feita
                                    ? "Realizada"
                                    : atrasou
                                      ? "Passou sem conclusão"
                                      : s.status;
                                const rotulo = `${hora(s.inicio)} a ${final}, ${nome(s)}, ${estado}${s.risco && !oculto ? ", Risco" : ""}`;
                                return (
                                  <div role="listitem" key={s.id}>
                                    {grade || s.duracao < 35 ? (
                                      <Button
                                        data-sessao={s.id}
                                        className={
                                          "sessao curta " +
                                          (feita
                                            ? "feita"
                                            : atrasou
                                              ? "atrasada"
                                              : atual
                                                ? "proxima"
                                                : "")
                                        }
                                        style={{
                                          top: pos(s.inicio - inicio),
                                          height: pos(s.duracao),
                                        }}
                                        onClick={() => abrir({ s, data: d })}
                                        aria-label={rotulo}
                                        title={rotulo}
                                      >
                                        <strong
                                          className={
                                            s.duracao < 45 ? "uma-linha" : ""
                                          }
                                        >
                                          {s.risco === 1 && !oculto && (
                                            <TriangleAlert className="alerta" />
                                          )}
                                          {nome(s)}
                                        </strong>
                                        <small>
                                          {hora(s.inicio)} – {final}
                                        </small>
                                        {feita && (
                                          <small className="verde">
                                            <CheckCircle2 />
                                            Realizada
                                          </small>
                                        )}
                                        {atrasou && (
                                          <small className="alerta">
                                            <CircleAlert />
                                            Concluir
                                          </small>
                                        )}
                                        {s.status === "Falta" && (
                                          <small>Falta</small>
                                        )}
                                      </Button>
                                    ) : (
                                      <article
                                        data-sessao={s.id}
                                        className={
                                          "sessao " +
                                          (atual
                                            ? "proxima"
                                            : feita
                                              ? "feita"
                                              : atrasou
                                                ? "atrasada"
                                                : "")
                                        }
                                        style={{
                                          top: pos(s.inicio - inicio),
                                          height: pos(s.duracao),
                                        }}
                                      >
                                        <div className="min-w-0">
                                          <h3 className="nome-titulo">
                                            <Button
                                              className="nome"
                                              title={nome(s)}
                                              onClick={() => ficha(s.paciente)}
                                            >
                                              {nome(s)}
                                            </Button>
                                          </h3>
                                          <small>
                                            {hora(s.inicio)} – {final}
                                            <span className="duracao">
                                              · {s.duracao} min
                                            </span>
                                            {s.risco === 1 && !oculto && (
                                              <span className="alerta">
                                                <TriangleAlert />
                                                Risco
                                              </span>
                                            )}
                                          </small>
                                        </div>
                                        {atual ? (
                                          <div className="acoes">
                                            <Button
                                              className="link"
                                              onClick={() =>
                                                abrir({ s, data: d })
                                              }
                                            >
                                              Editar
                                            </Button>
                                            <Button
                                              className="contorno"
                                              title="Concluir (Alt+C)"
                                              onClick={() =>
                                                abrir({
                                                  s,
                                                  data: d,
                                                  concluir: true,
                                                })
                                              }
                                            >
                                              <Check />
                                              Concluir
                                            </Button>
                                            <Button
                                              className="primario"
                                              data-guia="atender"
                                              onClick={() =>
                                                ficha(s.paciente, s.id)
                                              }
                                            >
                                              <NotebookPen />
                                              Atender
                                            </Button>
                                          </div>
                                        ) : (
                                          <Button
                                            onClick={() =>
                                              abrir({ s, data: d })
                                            }
                                            className="estado"
                                          >
                                            {feita ? (
                                              <>
                                                <span className="verde">
                                                  <CheckCircle2 />
                                                  Realizada
                                                </span>
                                                <small>
                                                  {s.pagamento === "Pago"
                                                    ? "Paga"
                                                    : "A receber"}
                                                </small>
                                              </>
                                            ) : atrasou ? (
                                              <>
                                                <span className="alerta">
                                                  <TriangleAlert />
                                                  Passou
                                                </span>
                                                <small>Sem conclusão</small>
                                              </>
                                            ) : (
                                              <>
                                                <Clock3 />
                                                {s.status}
                                                <ChevronRight />
                                              </>
                                            )}
                                          </Button>
                                        )}
                                      </article>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            {d === hoje && agora >= inicio && agora < fim && (
                              <div
                                ref={referencia}
                                className="agora"
                                style={{ top: pos(agora - inicio) }}
                              >
                                {!grade && <span>{hora(agora)}</span>}
                                <i />
                                {!grade && <strong>Agora</strong>}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {lista
                    .filter((s) => s.status === "Cancelada")
                    .map((s) => (
                      <Linha key={s.id} acao={() => abrir({ data: s.data, s })}>
                        Cancelada · {dataBr(s.data)} · {hora(s.inicio)} ·{" "}
                        {nome(s)}
                      </Linha>
                    ))}
                </>
              )}
            </>
          )}
        </section>
        {!agenda && (
          <section className="lateral">
            {!lateralAtual ? (
              <div className="painel">
                <p role="status">Carregando pendências…</p>
              </div>
            ) : erroLateral && !r ? (
              <div className="painel" role="alert">
                <p className="alerta">
                  <CircleAlert />
                  Não foi possível carregar pendências e resumo.
                </p>
                <Button
                  className="link"
                  onClick={() => repetirLateral((n) => n + 1)}
                >
                  Tentar novamente
                </Button>
              </div>
            ) : r ? (
              <>
                <div className="painel">
                  <h2>Para resolver</h2>
                  {!r.faltam.length &&
                    !r.atrasos &&
                    !r.documentos &&
                    !semConclusaoAteHoje.length && (
                      <p className="py-4">Tudo em dia.</p>
                    )}
                  {!!semConclusaoAteHoje.length && (
                    <Linha acao={() => verSemConclusao(true)}>
                      <TriangleAlert className="alerta" />
                      <span className="alerta">
                        {semConclusaoAteHoje.length}{" "}
                        {semConclusaoAteHoje.length === 1
                          ? "sessão"
                          : "sessões"}{" "}
                        sem conclusão
                      </span>
                    </Linha>
                  )}
                  {!!r.faltam.length && (
                    <Linha acao={() => ver(true)}>
                      <NotebookPen />
                      <span>
                        {r.faltam.length}{" "}
                        {r.faltam.length === 1 ? "sessão" : "sessões"} sem
                        registro
                      </span>
                    </Linha>
                  )}
                  {!!r.atrasos && (
                    <Linha acao={() => dinheiro("atrasados")}>
                      <CircleAlert className="alerta" />
                      <span className="alerta">
                        A receber atrasado · {r.atrasos}
                      </span>
                    </Linha>
                  )}
                  {!!r.documentos && (
                    <Linha acao={() => dinheiro("documentos")}>
                      <ReceiptText />
                      <span>Recibos e notas · {r.documentos}</span>
                    </Linha>
                  )}
                </div>
                <div className="painel financeiro">
                  <header>
                    <h2>{titulo(hoje, { month: "long" })}</h2>
                    <Button className="link" onClick={() => dinheiro()}>
                      Dinheiro
                      <ArrowUpRight />
                    </Button>
                  </header>
                  <p>Recebido no mês</p>
                  <strong>{oculto ? "••••" : reais(r.entrou)}</strong>
                  <div className="par">
                    <span>A receber no mês</span>
                    <b>{oculto ? "••••" : reais(r.pendenteMes)}</b>
                  </div>
                  <small>Pendências de outros meses ficam em Dinheiro.</small>
                </div>
                {semRegistro && (
                  <Painel
                    titulo="Sessões sem registro"
                    fechar={() => ver(false)}
                  >
                    {r.faltam.map((s) => (
                      <Linha key={s.id} acao={() => ficha(s.paciente, s.id)}>
                        {dataBr(s.data)} · {nome(s)}
                      </Linha>
                    ))}
                  </Painel>
                )}
                {semConclusao && (
                  <Painel
                    titulo="Sessões sem conclusão"
                    fechar={() => verSemConclusao(false)}
                  >
                    {semConclusaoAteHoje.map((s) => (
                      <Linha
                        key={s.id}
                        acao={() => {
                          verSemConclusao(false);
                          abrir({ s, data: s.data, concluir: true });
                        }}
                      >
                        <span>
                          {s.data !== hoje && dataBr(s.data) + " · "}
                          {hora(s.inicio)} · {nome(s)}
                        </span>
                        <strong>Concluir</strong>
                      </Linha>
                    ))}
                  </Painel>
                )}
              </>
            ) : null}
          </section>
        )}
      </div>
    </>
  );
}
