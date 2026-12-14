import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
} from "lucide-react";
import { hoje, pendencias, resumo } from "@/app/demo";
import { mes, titulo, dataBr } from "@/shared/datas";
import { reais } from "@/shared/format";
import { Abas, Novo } from "@/shared/ui/base";
export function Dinheiro({
  oculto,
  abrir,
}: {
  oculto: boolean;
  abrir: (s: string) => void;
}) {
  const [aba, mudar] = useState("Resumo"),
    [escopo, filtrar] = useState("Consultório"),
    [periodo, alterar] = useState(mes(hoje));
  const mostrar = (n: number) => (oculto ? "••••" : reais(n));
  const { entrou, saiu } = resumo;
  const metricas = [
    ["Entrou", entrou, ArrowDownLeft],
    ["Saiu", saiu, ArrowUpRight],
    ["Sobrou", entrou - saiu, Wallet],
  ] as const;
  return (
    <>
      <header className="topo">
        <h1>Dinheiro</h1>
        <Novo texto="Novo lançamento" abrir={() => abrir("Novo lançamento")} />
      </header>
      <header className="filtros">
        <div className="mes">
          <button
            aria-label="Mês anterior"
            onClick={() => alterar(mes(periodo, -1))}
          >
            <ChevronLeft />
          </button>
          {titulo(periodo + "-01", { month: "long", year: "numeric" })}
          <button
            aria-label="Próximo mês"
            onClick={() => alterar(mes(periodo, 1))}
          >
            <ChevronRight />
          </button>
        </div>
        <Abas
          grupo="Escopo"
          ativa={escopo}
          opcoes={["Consultório", "Pessoal", "Tudo"]}
          mudar={filtrar}
        />
      </header>
      <Abas
        opcoes={["Resumo", "Lançamentos", "Cartão", "Contas"]}
        ativa={aba}
        mudar={mudar}
      />
      {periodo === mes(hoje) && escopo !== "Pessoal" && aba === "Resumo" ? (
        <>
          <div className="painel totais">
            {metricas.map(([nome, n, Icon]) => (
              <div key={nome}>
                <p>
                  <Icon />
                  {nome}
                </p>
                <strong>{mostrar(n)}</strong>
              </div>
            ))}
          </div>
          <header className="secao">
            <h2>A receber</h2>
            <b>{mostrar(resumo.pendente)}</b>
          </header>
          {pendencias.map((v) => (
            <div key={v.id} className="cobranca">
              <span className="serif">{oculto ? "Paciente" : v.nome}</span>
              {v.vencimento < hoje ? (
                <small className="alerta">
                  <CircleAlert />
                  Atrasado · {dataBr(v.vencimento)}
                </small>
              ) : (
                <small>Vence em {dataBr(v.vencimento)}</small>
              )}
              <b>{mostrar(v.valor)}</b>
              <button className="contorno" onClick={() => abrir("Recebi")}>
                Recebi
              </button>
            </div>
          ))}
        </>
      ) : (
        <p>Sem movimentação para esta seleção. Escolha outro mês ou escopo.</p>
      )}
    </>
  );
}
