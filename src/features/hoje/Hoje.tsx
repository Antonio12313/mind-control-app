import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  NotebookPen,
  ReceiptText,
  TriangleAlert,
  CircleAlert,
  CalendarDays,
} from "lucide-react";
import { dataBr, hora, titulo } from "@/shared/datas";
import { Novo, Linha } from "@/shared/ui/base";
import { agora, hoje, sessoes, pacientes, resumo } from "@/app/demo";
import { reais } from "@/shared/format";
export function Hoje({
  ir,
  oculto,
  abrir,
  ficha,
}: {
  ir: (p: string) => void;
  oculto: boolean;
  abrir: (p: string) => void;
  ficha: (id: number) => void;
}) {
  const realizadas = sessoes.filter((s) => s.status === "Realizada").length;
  const proxima = sessoes.find((s) => s.status === "Agendada");
  const inicio = 480;
  return (
    <>
      <header className="topo">
        <div>
          <h1>Hoje</h1>
          <p>
            <CalendarDays />
            {titulo(hoje, { weekday: "long" })}, {dataBr(hoje)}
          </p>
        </div>
        <Novo texto="Nova sessão" abrir={() => abrir("Nova sessão")} />
      </header>
      <div className="colunas">
        <section>
          <header className="secao">
            <h2>Agenda do dia</h2>
            <small>
              {realizadas} de {sessoes.length} realizadas
            </small>
          </header>
          <div className="regua" style={{ height: "calc(7 * var(--hora))" }}>
            {Array.from({ length: 7 }, (_, i) => (
              <div
                key={i}
                className="hora"
                style={{ top: `calc(${i} * var(--hora))` }}
              >
                <span>{hora(inicio + i * 60)}</span>
              </div>
            ))}
            {sessoes.map((s) => {
              const p = pacientes.find((p) => p.id === s.paciente)!;
              const destaque = s === proxima;
              const feita = s.status === "Realizada";
              return (
                <article
                  key={s.id}
                  className={
                    "sessao " + (destaque ? "proxima" : feita ? "feita" : "")
                  }
                  style={{
                    top: `calc(${(s.inicio - inicio) / 60} * var(--hora))`,
                    height: `calc(${s.duracao / 60} * var(--hora))`,
                  }}
                >
                  <div className="min-w-0">
                    <button className="nome" onClick={() => ficha(p.id)}>
                      {oculto ? "Paciente" : p.nome}
                    </button>
                    <small>
                      {hora(s.inicio)} – {hora(s.inicio + s.duracao)} <b>·</b>{" "}
                      {s.duracao} min{" "}
                      {p.risco && !oculto && (
                        <span className="alerta">
                          <TriangleAlert />
                          Risco
                        </span>
                      )}
                    </small>
                  </div>
                  {destaque ? (
                    <div className="acoes">
                      <button className="link" onClick={() => ficha(p.id)}>
                        Ver ficha
                      </button>
                      <button
                        className="primario"
                        onClick={() => abrir("Concluir sessão")}
                      >
                        <Check />
                        Concluir
                      </button>
                    </div>
                  ) : (
                    <button onClick={() => abrir("Sessão")} className="estado">
                      {feita ? (
                        <>
                          <span className="verde">
                            <CheckCircle2 />
                            Realizada
                          </span>
                          <small>{s.pagamento}</small>
                        </>
                      ) : (
                        <>
                          <Clock3 />
                          Agendada
                          <ChevronRight />
                        </>
                      )}
                    </button>
                  )}
                </article>
              );
            })}
            <div
              className="agora"
              style={{ top: `calc(${(agora - inicio) / 60} * var(--hora))` }}
            >
              <span>{hora(agora)}</span>
              <i /> <strong>Agora</strong>
            </div>
          </div>
        </section>
        <section className="lateral">
          <div className="painel">
            <h2>Para resolver</h2>
            <Linha acao={() => abrir("Sessões sem registro")}>
              <NotebookPen />
              <span>2 sessões sem registro</span>
            </Linha>
            <Linha acao={() => ir("Dinheiro")}>
              <CircleAlert className="alerta" />
              <span className="alerta">2 pagamentos atrasados</span>
            </Linha>
            <Linha acao={() => abrir("Recibos pendentes")}>
              <ReceiptText />
              <span>3 recibos pendentes</span>
            </Linha>
          </div>
          <div className="painel financeiro">
            <header>
              <h2>{titulo(hoje, { month: "long" })}</h2>
              <button className="link" onClick={() => ir("Dinheiro")}>
                Dinheiro
                <ArrowUpRight />
              </button>
            </header>
            <p>Recebido no mês</p>
            <strong>{oculto ? "••••" : reais(resumo.entrou)}</strong>
            <div className="barra">
              <i
                style={{
                  width: oculto
                    ? "0"
                    : (100 * resumo.entrou) /
                        (resumo.entrou + resumo.pendente) +
                      "%",
                }}
              />
            </div>
            <div className="par">
              <span>A receber</span>
              <b>{oculto ? "••••" : reais(resumo.pendente)}</b>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
