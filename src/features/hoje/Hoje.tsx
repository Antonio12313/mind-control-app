import { useState, useEffect, useRef } from "react";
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
} from "lucide-react";
import { dataBr, hora, titulo, dia, local, mes } from "@/shared/datas";
import { Novo, Linha, Abas, Painel } from "@/shared/ui/base";
import { reais } from "@/shared/format";
import { listar, pendentes, proxima } from "@/features/agenda/service";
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
const pos = (min: number) => "calc(" + min / 60 + " * var(--hora))";
const comecoSemana = (data: string) =>
  dia(data, -((new Date(data + "T12:00").getDay() + 6) % 7));
async function carregarDia(
  inicio: string,
  fim: string,
  hoje: string,
  agenda: boolean,
) {
  const lista = await listar(inicio, fim);
  if (agenda) return { lista };
  const faltam = await pendentes(),
    periodo = mes(hoje);
  const r = resumo(await carregar(periodo), periodo, "Consultório", hoje);
  return {
    lista,
    resolver: {
      faltam,
      atrasos: r.vencidas.length,
      documentos: r.documentos.length,
      entrou: r.entrou,
      pendente: soma(r.abertas),
    },
  };
}
type Dados = Awaited<ReturnType<typeof carregarDia>>;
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
  const [dados, receber] = useState<Dados>(),
    [erro, falhou] = useState(false);
  const semana = agenda && modo === "Semana";
  const de = agenda ? (semana ? comecoSemana(data) : data) : hoje;
  const ate = semana ? dia(de, 6) : de;
  const [tentativa, repetir] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => atualizar(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let ativo = true;
    carregarDia(de, ate, hoje, agenda)
      .then((d) => {
        if (ativo) {
          receber(d);
          falhou(false);
        }
      })
      .catch(() => {
        if (ativo) falhou(true);
      });
    return () => {
      ativo = false;
    };
  }, [de, ate, hoje, agenda, revisao, tentativa]);
  const lista = dados?.lista ?? [],
    r = dados?.resolver;
  const ativas = lista.filter((s) => s.status !== "Cancelada");
  const inicio = Math.min(
    480,
    ...ativas.map((s) => Math.floor(s.inicio / 60) * 60),
  );
  const fim = Math.max(
    agenda ? 1140 : 900,
    ...ativas.map((s) => Math.ceil((s.inicio + s.duracao) / 60) * 60),
    !agenda ? Math.min(1440, Math.ceil((agora + 1) / 60) * 60) : 0,
  );
  const dias = Array.from({ length: semana ? 7 : 1 }, (_, i) => dia(de, i));
  const abrirData = (d: string) => {
    selecionar(d);
    modoAgenda("Dia");
  };
  const nome = (s: Sessao) => (oculto ? "Paciente" : s.nome);
  const pular = (d: number) => selecionar(dia(data, d * (semana ? 7 : 1)));
  const referencia = useRef<HTMLDivElement>(null);
  const ultima = useRef("");
  useEffect(() => {
    if (
      !agenda &&
      dados &&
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
  }, [agenda, dados, ativas.length, hoje]);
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
          abrir={() => abrir({ data: agenda ? data : hoje })}
        />
      </header>
      {agenda && (
        <header className="filtros">
          <div className="acoes">
            <button className="contorno" onClick={() => selecionar(hoje)}>
              Hoje
            </button>
            <button aria-label="Anterior" onClick={() => pular(-1)}>
              <ChevronLeft />
            </button>
            <CampoData
              value={data}
              onChange={(v) => {
                if (v) selecionar(v);
              }}
            />
            <button aria-label="Seguinte" onClick={() => pular(1)}>
              <ChevronRight />
            </button>
          </div>
          <Abas ativa={modo} opcoes={["Semana", "Dia"]} mudar={modoAgenda} />
        </header>
      )}
      {erro ? (
        <button onClick={() => repetir(tentativa + 1)}>
          Falha ao carregar. Tentar novamente
        </button>
      ) : !dados ? (
        <p>Carregando agenda…</p>
      ) : (
        <div className={agenda ? "" : "colunas"}>
          <section>
            {!agenda && (
              <header className="secao">
                <h2>Agenda do dia</h2>
                <small>
                  {ativas.filter((s) => s.status === "Realizada").length} de{" "}
                  {ativas.length} realizadas
                </small>
              </header>
            )}
            {!ativas.length && (
              <p className="painel">
                Sem sessões neste período. Use Nova sessão para agendar.
              </p>
            )}
            <div className={semana ? "semanal" : ""}>
              {dias.map((d, i) => {
                const sessoes = ativas.filter((s) => s.data === d);
                const destaque =
                  d === hoje ? proxima(sessoes, agora) : undefined;
                return (
                  <div key={d}>
                    {semana && (
                      <button
                        className={"dia " + (d === hoje ? "link" : "")}
                        onClick={() => abrirData(d)}
                      >
                        {titulo(d, { weekday: "short" })} {dataBr(d)}
                      </button>
                    )}
                    <div
                      className="regua"
                      style={{ height: pos(fim - inicio) }}
                    >
                      {Array.from({ length: (fim - inicio) / 60 }, (_, j) => {
                        const m = inicio + j * 60;
                        return (
                          <button
                            key={m}
                            className="hora"
                            style={{ top: pos(m - inicio), height: pos(60) }}
                            aria-label={
                              "Agendar em " + dataBr(d) + " às " + hora(m)
                            }
                            onClick={(e) => {
                              const rect =
                                e.currentTarget.getBoundingClientRect();
                              abrir({
                                data: d,
                                inicio:
                                  m +
                                  (e.detail
                                    ? Math.max(
                                        0,
                                        Math.min(
                                          3,
                                          Math.floor(
                                            ((e.clientY - rect.top) * 4) /
                                              rect.height,
                                          ),
                                        ),
                                      ) * 15
                                    : 0),
                              });
                            }}
                          >
                            {!i && <span>{hora(m)}</span>}
                          </button>
                        );
                      })}
                      {sessoes.map((s) => {
                        const feita = s.status === "Realizada",
                          atual = destaque === s;
                        const final = hora((s.inicio + s.duracao) % 1440);
                        return semana || s.duracao < 35 ? (
                          <button
                            key={s.id}
                            className={
                              "sessao curta " +
                              (feita ? "feita" : atual ? "proxima" : "")
                            }
                            style={{
                              top: pos(s.inicio - inicio),
                              height: pos(s.duracao),
                            }}
                            onClick={() => abrir({ s, data: d })}
                            title={
                              nome(s) +
                              " · " +
                              s.status +
                              " · " +
                              hora(s.inicio) +
                              " – " +
                              final
                            }
                          >
                            <span>
                              {hora(s.inicio)} · {nome(s)}
                              {s.risco && !oculto ? " ⚠ Risco" : ""}
                            </span>
                          </button>
                        ) : (
                          <article
                            key={s.id}
                            className={
                              "sessao " +
                              (atual ? "proxima" : feita ? "feita" : "")
                            }
                            style={{
                              top: pos(s.inicio - inicio),
                              height: pos(s.duracao),
                            }}
                          >
                            <div className="min-w-0">
                              <button
                                className="nome"
                                onClick={() => ficha(s.paciente)}
                              >
                                {nome(s)}
                              </button>
                              <small>
                                {hora(s.inicio)} – {final} · {s.duracao} min{" "}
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
                                <button
                                  className="link"
                                  onClick={() => abrir({ s, data: d })}
                                >
                                  Editar
                                </button>
                                <button
                                  className="primario"
                                  onClick={() =>
                                    abrir({ s, data: d, concluir: true })
                                  }
                                >
                                  <Check />
                                  Concluir
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => abrir({ s, data: d })}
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
                                ) : (
                                  <>
                                    <Clock3 />
                                    {s.status}
                                    <ChevronRight />
                                  </>
                                )}
                              </button>
                            )}
                          </article>
                        );
                      })}
                      {d === hoje && agora >= inicio && agora < fim && (
                        <div
                          ref={referencia}
                          className="agora"
                          style={{ top: pos(agora - inicio) }}
                        >
                          {!semana && <span>{hora(agora)}</span>}
                          <i />
                          <strong>Agora</strong>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {semana && (
              <div className="lista-semana">
                {dias.map((d) => (
                  <section key={d}>
                    <header>
                      <button className="link" onClick={() => abrirData(d)}>
                        {titulo(d, { weekday: "long" })}, {dataBr(d)}
                      </button>
                      <button onClick={() => abrir({ data: d })}>
                        Agendar
                      </button>
                    </header>
                    {ativas
                      .filter((s) => s.data === d)
                      .map((s) => (
                        <Linha key={s.id} acao={() => abrir({ s, data: d })}>
                          {hora(s.inicio)} · {nome(s)} · {s.status}
                          {s.risco && !oculto ? " ⚠ Risco" : ""}
                        </Linha>
                      ))}
                  </section>
                ))}
              </div>
            )}
            {lista
              .filter((s) => s.status === "Cancelada")
              .map((s) => (
                <Linha key={s.id} acao={() => abrir({ data: s.data, s })}>
                  Cancelada · {dataBr(s.data)} · {hora(s.inicio)} · {nome(s)}
                </Linha>
              ))}
          </section>
          {r && (
            <section className="lateral">
              <div className="painel">
                <h2>Para resolver</h2>
                {!r.faltam.length && !r.atrasos && !r.documentos && (
                  <p className="py-4">Tudo em dia.</p>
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
                      Pagamentos atrasados · {r.atrasos}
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
                  <button className="link" onClick={() => dinheiro()}>
                    Dinheiro
                    <ArrowUpRight />
                  </button>
                </header>
                <p>Recebido no mês</p>
                <strong>{oculto ? "••••" : reais(r.entrou)}</strong>
                <div className="barra">
                  <i
                    style={{
                      width: oculto
                        ? "0"
                        : (100 * r.entrou) / (r.entrou + r.pendente || 1) + "%",
                    }}
                  />
                </div>
                <div className="par">
                  <span>A receber</span>
                  <b>{oculto ? "••••" : reais(r.pendente)}</b>
                </div>
              </div>
              {semRegistro && (
                <Painel titulo="Sessões sem registro" fechar={() => ver(false)}>
                  {r.faltam.map((s) => (
                    <Linha key={s.id} acao={() => ficha(s.paciente, s.id)}>
                      {dataBr(s.data)} · {nome(s)}
                    </Linha>
                  ))}
                </Painel>
              )}
            </section>
          )}
        </div>
      )}
    </>
  );
}
