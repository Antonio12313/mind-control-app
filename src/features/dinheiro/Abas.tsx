import { Button } from "@/shared/ui/button";
import { useState } from "react";
import { CircleAlert, ChevronDown } from "lucide-react";
import { confirmar } from "@/shared/confirmar";
import { dataBr, titulo } from "@/shared/datas";
import { Novo } from "@/shared/ui/base";
import { Select } from "@/shared/ui/select";
import type { Dados, Escopo } from "./schema";
import {
  alternarFixa,
  desfazerFatura,
  desfazerReembolso,
  divida,
  excluirTransferencia,
  saldo,
  soma,
  vencimento,
  type Acao,
} from "./service";
export type Props = {
  d: Dados;
  abrir: (acao: Acao) => void;
  executar: (fn: () => Promise<void>) => void;
  periodo: string;
  hoje: string;
  escopo: Escopo;
  mostrar: (n: number) => string;
  oculto: boolean;
};
export function Contas({
  d,
  abrir,
  executar,
  periodo,
  hoje,
  mostrar,
  escopo,
  oculto,
}: Props) {
  const nome = (id: number) =>
    oculto ? "Conta" : d.contas.find((c) => c.id === id)?.nome;
  const categorias = d.categorias.filter(
    (c) => escopo === "Tudo" || escopo === c.escopo,
  );
  const transferencias = d.transferencias.filter((t) =>
    t.data.startsWith(periodo),
  );
  const fixas = d.fixas.filter((f) =>
    categorias.some((c) => c.id === f.categoria),
  );
  return (
    <>
      <header className="secao">
        <h2>Saldo das contas hoje</h2>
        <Novo texto="Nova conta" abrir={() => abrir({ tipo: "Nova conta" })} />
      </header>
      <p>
        Os saldos e as transferências incluem movimentos de todos os escopos.
      </p>
      {d.contas.map((c) => (
        <div className="cobranca" key={c.id}>
          <b>{nome(c.id)}</b>
          <small>{c.tipo}</small>
          <b>{mostrar(saldo(d, c, hoje))}</b>
          <Button
            className="link"
            onClick={() => abrir({ tipo: "Editar conta", id: c.id })}
          >
            Editar
          </Button>
        </div>
      ))}
      <header className="secao">
        <h2>Transferências do mês</h2>
        <Novo
          texto="Nova transferência"
          abrir={() => abrir({ tipo: "Nova transferência" })}
        />
      </header>
      {transferencias.map((t) => (
        <div key={t.id} className="cobranca">
          <span>
            {nome(t.conta_origem)} → {nome(t.conta_destino)}
          </span>
          <time>{dataBr(t.data)}</time>
          <b>{mostrar(t.valor)}</b>
          {!oculto && (
            <Button
              className="link"
              onClick={async () => {
                if (await confirmar("Excluir esta transferência?"))
                  executar(() => excluirTransferencia(t.id));
              }}
            >
              Excluir
            </Button>
          )}
        </div>
      ))}
      {!transferencias.length && (
        <p>Transfira entre duas contas sem duplicar receitas.</p>
      )}
      <header className="secao">
        <h2>Contas fixas</h2>
        <Novo
          texto="Nova conta fixa"
          abrir={() => abrir({ tipo: "Nova conta fixa" })}
        />
      </header>
      {fixas.map((f) => (
        <div key={f.id} className="cobranca">
          <span>{oculto ? "Conta fixa" : f.descricao}</span>
          <small>
            Dia {f.dia} · {f.ativa ? "Ativa" : "Pausada"}
          </small>
          <b>{mostrar(f.valor)}</b>
          {!oculto && (
            <Button
              className="link"
              onClick={() => executar(() => alternarFixa(f))}
            >
              {f.ativa ? "Pausar" : "Retomar"}
            </Button>
          )}
        </div>
      ))}
      {!fixas.length && (
        <p>Cadastre as despesas ou receitas que se repetem todo mês.</p>
      )}
      <header className="secao">
        <h2>Categorias</h2>
        <Novo
          texto="Nova categoria"
          abrir={() => abrir({ tipo: "Nova categoria" })}
        />
      </header>
      {categorias.map((c) => (
        <div key={c.id} className="cobranca">
          <b>{oculto ? "Categoria" : c.nome}</b>
          <small>
            {c.natureza} · {c.escopo}
          </small>
          <small>{c.ativa ? "Ativa" : "Inativa"}</small>
          <Button
            className="link"
            onClick={() => abrir({ tipo: "Editar categoria", id: c.id })}
          >
            Editar
          </Button>
        </div>
      ))}
    </>
  );
}

export function Reembolsos({
  d,
  abrir,
  periodo,
  mostrar,
  oculto,
  hoje,
}: Props) {
  const [pessoa, trocar] = useState(0);
  const lista = d.parcelas.filter(
    (p) =>
      !p.reembolsada_em &&
      p.pessoa &&
      (pessoa ? p.pessoa === pessoa : p.mes_fatura === periodo),
  );
  const debito = divida(d, pessoa, periodo, hoje);
  return (
    <>
      <header className="secao">
        <h2>Reembolsos</h2>
        <Novo
          texto="Nova pessoa"
          abrir={() => abrir({ tipo: "Nova pessoa" })}
        />
      </header>
      <label>
        Pessoa
        <Select
          valor={String(pessoa)}
          aoMudar={(v) => trocar(Number(v))}
          opcoes={[
            { valor: "0", rotulo: "Todas neste mês" },
            ...d.pessoas.map((p) => ({
              valor: String(p.id),
              rotulo: oculto ? "Pessoa" : p.nome,
            })),
          ]}
        />
      </label>
      {!!pessoa && (
        <div className="painel mt-4">
          <div className="par">
            No mês selecionado <b>{mostrar(debito.corrente)}</b>
          </div>
          <div className="par">
            Atrasado <b>{mostrar(debito.atrasado)}</b>
          </div>
          <div className="par">
            Total restante <b>{mostrar(debito.total)}</b>
          </div>
          {!!debito.total && (
            <details>
              <summary>
                Mês a mês
                <ChevronDown />
              </summary>
              {Array.from(debito.porMes).map(([m, n]) => (
                <div key={m} className="par">
                  {titulo(m + "-01", { month: "long", year: "numeric" })}
                  <span>{mostrar(n)}</span>
                </div>
              ))}
            </details>
          )}
        </div>
      )}
      {lista.map((p) => (
        <div key={p.id} className="cobranca">
          <span>
            {oculto ? "Pessoa" : d.pessoas.find((i) => i.id === p.pessoa)?.nome}{" "}
            · {p.numero}/{p.numero_parcelas}
            {!oculto && <small className="block">{p.descricao}</small>}
          </span>
          <small>
            {vencimento(d, p) < hoje && (
              <span className="alerta">
                <CircleAlert />
                Atrasado
              </span>
            )}
            {dataBr(vencimento(d, p))}
          </small>
          <b>{mostrar(p.valor)}</b>
          <Button
            className="contorno"
            onClick={() => abrir({ tipo: "Me pagou", id: p.id })}
          >
            Me pagou
          </Button>
        </div>
      ))}
      {!lista.length && <p>Não há reembolsos pendentes para a seleção.</p>}
    </>
  );
}

export function Cartao(props: Props) {
  const { d, abrir, executar, periodo, mostrar, oculto } = props;
  return (
    <>
      <header className="secao">
        <h2>Faturas do mês</h2>
        <div className="acoes">
          <Button
            className="contorno"
            onClick={() => abrir({ tipo: "Novo cartão" })}
          >
            Novo cartão
          </Button>
          {!!d.cartoes.length && (
            <Novo
              texto="Nova compra"
              abrir={() => abrir({ tipo: "Nova compra" })}
            />
          )}
        </div>
      </header>
      {!d.cartoes.length ? (
        <p>
          Adicione um cartão para registrar compras e acompanhar as parcelas.
        </p>
      ) : (
        <p>
          Cada fatura mostra o total a pagar, incluindo compras de outras
          pessoas e ambos os escopos.
        </p>
      )}
      {d.cartoes.map((c) => {
        const itens = d.parcelas.filter(
          (p) => p.cartao === c.id && p.mes_fatura === periodo,
        );
        const pagamento = itens[0]?.paga_em;
        return (
          <div className="painel mt-3" key={c.id}>
            <header>
              <div>
                <h3>{oculto ? "Cartão" : c.nome}</h3>
                <small>
                  Fecha dia {c.dia_fechamento} · Vence dia {c.dia_vencimento}
                </small>
              </div>
              <b>{mostrar(soma(itens))}</b>
              {pagamento ? (
                <span className="verde">
                  Paga em {dataBr(pagamento)}
                  {!oculto && (
                    <Button
                      className="link"
                      onClick={async () => {
                        if (
                          await confirmar("Desfazer o pagamento desta fatura?")
                        )
                          executar(() => desfazerFatura(c.id, periodo));
                      }}
                    >
                      Desfazer
                    </Button>
                  )}
                </span>
              ) : (
                !!itens.length && (
                  <Button
                    className="contorno"
                    disabled={oculto}
                    onClick={() => abrir({ tipo: "Paguei a fatura", id: c.id })}
                  >
                    Paguei a fatura
                  </Button>
                )
              )}
            </header>
            {itens.map((p) => (
              <div key={p.id} className="cobranca">
                <span>{oculto ? "Compra" : p.descricao}</span>
                <small>
                  {oculto
                    ? "••••"
                    : (d.pessoas.find((i) => i.id === p.pessoa)?.nome ??
                      "Minha")}
                  {p.reembolsada_em && " · Reembolsada"}
                  {p.reembolsada_em && !oculto && (
                    <>
                      {" "}
                      <Button
                        className="link"
                        onClick={async () => {
                          if (
                            await confirmar(
                              "Desfazer o reembolso desta parcela?",
                            )
                          )
                            executar(() => desfazerReembolso(p.id));
                        }}
                      >
                        Desfazer
                      </Button>
                    </>
                  )}
                </small>
                <small>
                  {p.numero}/{p.numero_parcelas}
                </small>
                <b>{mostrar(p.valor)}</b>
              </div>
            ))}
          </div>
        );
      })}
      <Reembolsos {...props} />
    </>
  );
}
