import { Button } from "@/shared/ui/button";
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Download,
} from "lucide-react";
import { confirmar } from "@/shared/confirmar";
import { mes, titulo, dataBr, local } from "@/shared/datas";
import { reais } from "@/shared/format";
import { formatarCpf } from "@/shared/ui/campos";
import { Abas, Novo } from "@/shared/ui/base";
import { Select } from "@/shared/ui/select";
import { Cartao, Contas, Reembolsos, type Props } from "./Abas";
import { Formulario } from "./Formulario";
import {
  escopos,
  formas,
  type Dados,
  type Escopo,
  type Filtros,
  type Lancamento,
} from "./schema";
import {
  carregar,
  csv,
  emitir,
  excluir,
  filtrar,
  resumo,
  soma,
  type Acao,
} from "./service";

type Entrada = {
  oculto: boolean;
  paciente?: number;
  filtro?: "atrasados" | "documentos" | "convenios";
  voltar?: () => void;
};
function Resumo({
  d,
  periodo,
  escopo,
  mostrar,
  hoje,
  oculto,
  abrir,
  executar,
  filtro,
}: Props & Pick<Entrada, "filtro">) {
  const [somente, mudar] = useState(filtro);
  const [selecionados, selecionar] = useState<number[]>([]);
  const r = resumo(d, periodo, escopo, hoje);
  const itens =
    somente === "atrasados"
      ? r.vencidas
      : somente === "convenios"
        ? r.abertasConvenio
        : r.abertas;
  const lote = itens.filter((l) => selecionados.includes(l.id));
  const metricas = [
    ["Entrou", r.entrou, ArrowDownLeft],
    ["Saiu", r.saiu, ArrowUpRight],
    ["Sobrou", r.sobrou, Wallet],
  ] as const;
  const nome = (l: Lancamento) =>
    oculto
      ? "••••"
      : (d.pacientes.find((p) => p.id === l.paciente)?.nome ?? l.descricao);
  return (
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
      {escopo !== "Pessoal" && (
        <p>
          Atendimentos recebidos · Pessoa física {mostrar(r.pf)} · CNPJ{" "}
          {mostrar(r.cnpj)} · Total {mostrar(r.pf + r.cnpj)}
        </p>
      )}
      <header className="secao">
        <h2>Pendências de todos os meses</h2>
      </header>
      <div className="flex gap-3 flex-wrap">
        {(
          [
            ["A receber", undefined, r.abertas.length, soma(r.abertas)],
            [
              "A receber atrasado",
              "atrasados",
              r.vencidas.length,
              soma(r.vencidas),
            ],
            [
              "Convênios a receber",
              "convenios",
              r.abertasConvenio.length,
              soma(r.abertasConvenio),
            ],
            [
              "Recibos e notas",
              "documentos",
              r.documentos.length,
              soma(r.documentos),
            ],
          ] as const
        ).map(([label, k, quantidade, n]) => (
          <Button
            key={label}
            aria-pressed={somente === k}
            className={somente === k ? "primario" : "contorno"}
            onClick={() => {
              mudar(k);
              selecionar([]);
            }}
          >
            {label} · {quantidade} · {mostrar(n)}
          </Button>
        ))}
      </div>
      {somente === "documentos" ? (
        <>
          {!r.documentos.length && (
            <p className="mt-4">Nenhuma emissão pendente.</p>
          )}
          {r.documentos.map((l) => {
            const p = d.pacientes.find((p) => p.id === l.paciente);
            return (
              <div className="cobranca" key={l.id}>
                <div>
                  <span className="serif">{nome(l)}</span>
                  <small className="block">
                    {l.recebido_como === "CNPJ"
                      ? "Emitir nota fiscal"
                      : "Emitir recibo no Receita Saúde"}{" "}
                    · {dataBr(l.pago_em!)}
                  </small>
                </div>
                <small>
                  {!oculto && (
                    <>
                      CPF do paciente {p?.cpf ? formatarCpf(p.cpf) : "ausente"}
                      <br />
                      CPF do pagador{" "}
                      {formatarCpf(
                        p?.responsavel_cpf ??
                          (p?.responsavel_nome ? null : p?.cpf) ??
                          "",
                      ) || "ausente"}
                    </>
                  )}
                </small>
                <b>{mostrar(l.valor)}</b>
                {!oculto && (
                  <Button
                    className="contorno"
                    onClick={() => executar(() => emitir(l))}
                  >
                    Já emiti
                  </Button>
                )}
              </div>
            );
          })}
        </>
      ) : (
        <>
          {!itens.length && (
            <p className="mt-4">
              {somente === "convenios"
                ? "Nenhum valor de convênio a receber."
                : "Nenhum recebimento pendente para esta seleção."}
            </p>
          )}
          {!!lote.length && (
            <header className="mt-4">
              <small>Selecione outras cobranças do mesmo paciente.</small>
              <Button
                className="primario"
                onClick={() =>
                  abrir({ tipo: "Recebi", ids: lote.map((l) => l.id) })
                }
              >
                Receber {lote.length} · {mostrar(soma(lote))}
              </Button>
            </header>
          )}
          {itens.map((l) => {
            const paciente = l.paciente
              ? d.pacientes.find((p) => p.id === l.paciente)
              : undefined;
            const ehConvenio = paciente?.tipo === "Convênio";
            return (
              <div key={l.id} className="cobranca">
                <label className="cobranca-check">
                  <input
                    type="checkbox"
                    checked={selecionados.includes(l.id)}
                    disabled={!!lote.length && lote[0].paciente !== l.paciente}
                    onChange={(e) =>
                      selecionar(
                        e.target.checked
                          ? [...selecionados, l.id]
                          : selecionados.filter((i) => i !== l.id),
                      )
                    }
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 flex-wrap">
                      <span className="serif block">{nome(l)}</span>
                      {ehConvenio && (
                        <span className="etiqueta-convenio">
                          {oculto
                            ? "Convênio"
                            : (paciente?.convenio_nome ?? "Convênio")}
                        </span>
                      )}
                    </span>
                    <small className="block">
                      Competência {dataBr(l.competencia)}
                    </small>
                  </span>
                </label>
                {l.vencimento && l.vencimento < hoje ? (
                  <small className="alerta">
                    <CircleAlert />
                    Atrasado · {dataBr(l.vencimento)}
                  </small>
                ) : (
                  <small>
                    {l.vencimento
                      ? "Vence em " + dataBr(l.vencimento)
                      : ehConvenio
                        ? "Sem data prevista"
                        : "Sem vencimento"}
                  </small>
                )}
                <b>{mostrar(l.valor)}</b>
                <Button
                  className="contorno"
                  onClick={() => abrir({ tipo: "Recebi", ids: [l.id] })}
                >
                  Recebi
                </Button>
              </div>
            );
          })}
        </>
      )}
    </>
  );
}

function Lancamentos({
  d,
  hoje,
  periodo,
  escopo,
  abrir,
  executar,
  oculto,
  mostrar,
  filtros,
  definir,
}: Props & { filtros: Filtros; definir: (f: Filtros) => void }) {
  const lista = filtrar(
    resumo(d, periodo, escopo, hoje).lista,
    filtros,
    d.pacientes,
  );
  function filtro(
    k: keyof Filtros,
    rotulo: string,
    opcoes: readonly (string | { nome: string; id: number })[],
  ) {
    return (
      <label>
        {rotulo}
        <Select
          valor={String(filtros[k] ?? "")}
          aoMudar={(v) => definir({ ...filtros, [k]: v || undefined })}
          placeholder="Tudo"
          opcoes={[
            { valor: "", rotulo: "Tudo" },
            ...opcoes.map((o) =>
              typeof o === "string"
                ? o
                : {
                    valor: String(o.id),
                    rotulo: oculto ? "••••" : o.nome,
                  },
            ),
          ]}
        />
      </label>
    );
  }
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        {filtro("natureza", "Natureza", ["Receita", "Despesa"])}
        {filtro(
          "categoria",
          "Categoria",
          d.categorias.map((c) => ({
            ...c,
            nome: c.nome + " · " + c.natureza + " · " + c.escopo,
          })),
        )}
        {filtro("forma", "Forma", formas)}
        {filtro("status", "Situação", ["Pago", "Pendente", "Cancelado"])}
        {filtro("paciente", "Paciente", d.pacientes)}
        <label>
          Origem
          <Select
            rotuloAcessivel="Origem"
            valor={filtros.convenio ?? ""}
            aoMudar={(v) =>
              definir({
                ...filtros,
                convenio: v ? (v as "sim" | "nao") : undefined,
              })
            }
            opcoes={[
              { valor: "", rotulo: "Tudo" },
              { valor: "sim", rotulo: "Convênio" },
              { valor: "nao", rotulo: "Particular" },
            ]}
          />
        </label>
      </div>
      <small>
        Com competência, vencimento ou pagamento no mês selecionado.
      </small>
      {!lista.length && (
        <p className="mt-4">
          Nenhum lançamento. Confira os filtros ou crie um lançamento.
        </p>
      )}
      {lista.map((l) => {
        const paciente = l.paciente
          ? d.pacientes.find((p) => p.id === l.paciente)
          : undefined;
        const ehConvenio = paciente?.tipo === "Convênio";
        return (
          <div key={l.id} className="cobranca">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <b>{oculto ? "••••" : l.descricao}</b>
                {ehConvenio && (
                  <span className="etiqueta-convenio">
                    {oculto
                      ? "Convênio"
                      : (paciente?.convenio_nome ?? "Convênio")}
                  </span>
                )}
              </div>
              <small className="block">
                {[
                  !oculto
                    ? d.pacientes.find((p) => p.id === l.paciente)?.nome
                    : "",
                  oculto
                    ? "••••"
                    : (d.categorias.find((c) => c.id === l.categoria)?.nome ??
                      ""),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </div>
            <div>
              {l.status}
              <small className="block">
                {l.vencimento
                  ? `Vencimento ${dataBr(l.vencimento)}`
                  : l.status === "Pendente" && ehConvenio
                    ? "Sem data prevista"
                    : "Vencimento —"}
              </small>
            </div>
            <b>
              {l.natureza === "Despesa" ? "− " : "+ "}
              {mostrar(l.valor)}
            </b>
            <div className="acoes">
              {!(l.sessao && l.status === "Cancelado") && (
                <Button
                  className="link"
                  onClick={() => abrir({ tipo: "Editar lançamento", id: l.id })}
                >
                  Editar
                </Button>
              )}
              {!oculto && !l.sessao && !l.recorrencia && (
                <Button
                  className="link"
                  onClick={async () => {
                    if (
                      await confirmar(
                        "Excluir este lançamento? Essa ação não pode ser desfeita.",
                      )
                    )
                      executar(() => excluir(l));
                  }}
                >
                  Excluir
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}

export function Dinheiro({ oculto, paciente, filtro, voltar }: Entrada) {
  const hoje = local();
  const [aba, mudar] = useState(paciente ? "Lançamentos" : "Resumo");
  const [escopo, filtrarEscopo] = useState<Escopo>("Consultório"),
    [periodo, alterar] = useState(mes(hoje));
  const [filtros, definir] = useState<Filtros>({ paciente });
  const [acao, abrir] = useState<Acao>();
  const [revisao, recarregar] = useState(0),
    [resultado, definirResultado] = useState<{ chave: string; d?: Dados }>();
  const [mensagem, avisar] = useState("");
  const chave = periodo + "-" + revisao;
  useEffect(() => {
    let ativo = true;
    carregar(periodo)
      .then((d) => {
        if (ativo) definirResultado({ chave, d });
      })
      .catch(() => {
        if (ativo) definirResultado({ chave });
      });
    return () => {
      ativo = false;
    };
  }, [periodo, chave]);
  function salvo() {
    abrir(undefined);
    recarregar((n) => n + 1);
    avisar("Salvo.");
  }
  async function executar(fn: () => Promise<void>) {
    try {
      await fn();
      salvo();
    } catch {
      avisar("Não foi possível salvar. Confira os dados e tente novamente.");
    }
  }
  const d = resultado?.d;
  if (resultado?.chave !== chave)
    return <p role="status">Carregando movimentações…</p>;
  if (!d)
    return (
      <p role="alert">
        Não foi possível abrir as movimentações.{" "}
        <Button className="link" onClick={() => recarregar((n) => n + 1)}>
          Tentar novamente
        </Button>
      </p>
    );
  const abrirComPrivacidade = (valor: Acao) => {
    if (oculto) avisar("Mostre os nomes e valores para editar.");
    else abrir(valor);
  };
  const props = {
    d,
    abrir: abrirComPrivacidade,
    executar,
    periodo,
    hoje,
    escopo,
    mostrar: (n: number) => (oculto ? "••••" : reais(n)),
    oculto,
  };
  async function exportar(dados: Dados) {
    if (oculto) {
      avisar("Mostre os nomes e valores para exportar.");
      return;
    }
    if (
      !(await confirmar(
        "O CSV inclui dados do mês e do escopo selecionados, inclusive nomes e observações. Guarde o arquivo em local seguro. Continuar?",
      ))
    )
      return;
    try {
      if (
        await invoke<boolean>("exportar_csv", {
          conteudo: csv(dados, periodo, escopo),
        })
      )
        avisar("CSV salvo.");
    } catch (e) {
      avisar(
        typeof e === "string" && e.trim()
          ? e
          : e instanceof Error && e.message
            ? e.message
            : "Não foi possível exportar. Confira as permissões da pasta.",
      );
    }
  }
  return (
    <div className="[overflow-wrap:anywhere]">
      {voltar && (
        <Button className="link" onClick={voltar}>
          <ArrowLeft />
          Voltar
        </Button>
      )}
      <header className="topo">
        <h1>Dinheiro</h1>
        <div className="acoes">
          <Button className="link" onClick={() => exportar(d)}>
            <Download />
            Exportar CSV
          </Button>
          <Novo
            texto="Novo lançamento"
            abrir={() => abrirComPrivacidade({ tipo: "Novo lançamento" })}
          />
        </div>
      </header>
      <header className="filtros">
        <div className="mes">
          <Button
            aria-label="Mês anterior"
            onClick={() => alterar(mes(periodo, -1))}
          >
            <ChevronLeft />
          </Button>
          {titulo(periodo + "-01", { month: "long", year: "numeric" })}
          <Button
            aria-label="Próximo mês"
            onClick={() => alterar(mes(periodo, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        <Abas
          grupo="Escopo"
          ativa={escopo}
          opcoes={[...escopos]}
          mudar={(s) => filtrarEscopo(s as Escopo)}
        />
      </header>
      <Abas
        opcoes={["Resumo", "Lançamentos", "Cartão", "Contas"]}
        ativa={aba}
        mudar={(s) => {
          mudar(s);
          avisar("");
        }}
      />
      {mensagem && (
        <p className="mb-3" role="status">
          {mensagem}
        </p>
      )}
      {aba === "Resumo" && (
        <>
          <Resumo key={escopo} {...props} filtro={filtro} />
          {escopo !== "Consultório" && d.pessoas.length > 0 && (
            <Reembolsos {...props} />
          )}
        </>
      )}
      {aba === "Lançamentos" && (
        <Lancamentos {...props} filtros={filtros} definir={definir} />
      )}
      {aba === "Cartão" && <Cartao {...props} />}
      {aba === "Contas" && <Contas {...props} />}
      {acao && !oculto && (
        <Formulario
          dados={d}
          acao={acao}
          periodo={periodo}
          escopo={escopo}
          paciente={filtros.paciente}
          fechar={() => abrir(undefined)}
          salvo={salvo}
        />
      )}
    </div>
  );
}
