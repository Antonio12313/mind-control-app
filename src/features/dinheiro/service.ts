import { z } from "zod";
import { dataBr, dois, mes } from "@/shared/datas";
import * as repo from "./repositorio";
import * as s from "./schema";
import type {
  Conta,
  Dados,
  Escopo,
  Lancamento,
  Filtros,
  Parcela,
} from "./schema";

export async function carregar(periodo: string) {
  await repo.gerarFixas(s.periodo.parse(periodo));
  return repo.ler();
}
export function filtrar(
  lista: Lancamento[],
  filtros: Filtros,
  pacientes: Dados["pacientes"] = [],
) {
  const f = s.filtros.parse(filtros);
  const convenio = new Set(
    pacientes.filter((p) => p.tipo === "Convênio").map((p) => p.id),
  );
  const campos = [
    "natureza",
    "status",
    "categoria",
    "paciente",
    "forma",
  ] as const;
  return lista.filter((l) => {
    if (f.convenio !== undefined) {
      const ehConvenio = l.paciente !== null && convenio.has(l.paciente);
      if (ehConvenio !== (f.convenio === "sim")) return false;
    }
    return campos.every((k) => f[k] === undefined || f[k] === l[k]);
  });
}
export const soma = <T extends { valor: number }>(valores: T[]) =>
  valores.reduce((s, v) => s + v.valor, 0);
const noMes = (data: string | null, periodo: string) =>
  data?.slice(0, 7) === periodo;
export function resumo(
  d: Dados,
  periodo: string,
  escopo: Escopo,
  hoje: string,
) {
  s.periodo.parse(periodo);
  z.enum(s.escopos).parse(escopo);
  z.iso.date().parse(hoje);
  const ids = new Set(
    d.categorias
      .filter((c) => escopo === "Tudo" || escopo === c.escopo)
      .map((c) => c.id),
  );
  const itens = d.lancamentos.filter((l) => ids.has(l.categoria));
  const pagas = itens.filter(
    (l) => l.status === "Pago" && noMes(l.pago_em, periodo),
  );
  const receitas = pagas.filter((l) => l.natureza === "Receita");
  const despesas = pagas.filter((l) => l.natureza === "Despesa");
  const abertas = itens
    .filter((l) => l.status === "Pendente" && l.natureza === "Receita")
    .sort((a, b) => (a.vencimento ?? "z").localeCompare(b.vencimento ?? "z"));
  const vencidas = abertas.filter((l) => l.vencimento && l.vencimento < hoje);
  const idsPacientesConvenio = new Set(
    d.pacientes.filter((p) => p.tipo === "Convênio").map((p) => p.id),
  );
  const abertasConvenio = abertas.filter(
    (l) => l.paciente !== null && idsPacientesConvenio.has(l.paciente),
  );
  const cartao = d.parcelas.filter(
    (p) => !p.pessoa && ids.has(p.categoria) && noMes(p.paga_em, periodo),
  );
  const entrou = soma(receitas),
    saiu = soma(despesas) + soma(cartao);
  const pf = soma(receitas.filter((l) => l.recebido_como === "Pessoa física"));
  const cnpj = soma(receitas.filter((l) => l.recebido_como === "CNPJ"));
  const documentos = itens.filter(
    (l) =>
      l.status === "Pago" &&
      l.natureza === "Receita" &&
      l.paciente &&
      !l.documento_emitido,
  );
  const lista = itens.filter(
    (l) =>
      noMes(l.competencia, periodo) ||
      noMes(l.pago_em, periodo) ||
      noMes(l.vencimento, periodo),
  );
  return {
    entrou,
    saiu,
    sobrou: entrou - saiu,
    pf,
    cnpj,
    abertas,
    vencidas,
    abertasConvenio,
    documentos,
    lista,
    cartao,
  };
}

export function saldo(d: Dados, conta: Conta, ate: string) {
  const data = (dia: string | null) =>
    !!dia && dia >= conta.data_saldo && dia <= ate;
  const movimento = d.lancamentos
    .filter(
      (l) => l.conta === conta.id && l.status === "Pago" && data(l.pago_em),
    )
    .reduce((s, l) => s + (l.natureza === "Receita" ? l.valor : -l.valor), 0);
  const transferencias = d.transferencias.filter((t) => data(t.data));
  const entrada = soma(
    transferencias.filter((t) => t.conta_destino === conta.id),
  );
  const saida = soma(transferencias.filter((t) => t.conta_origem === conta.id));
  const pago = soma(
    d.parcelas.filter((p) => p.conta_fatura === conta.id && data(p.paga_em)),
  );
  const reembolsado = soma(
    d.parcelas.filter((p) => p.conta === conta.id && data(p.reembolsada_em)),
  );
  return conta.saldo_inicial + movimento + entrada - saida - pago + reembolsado;
}

export function diaDoMes(periodo: string, dia: number) {
  const ultimo = new Date(mes(periodo, 1) + "-01T12:00:00");
  ultimo.setDate(0);
  return periodo + "-" + dois(Math.min(ultimo.getDate(), dia));
}
export function dividir(compra: s.Compra, fechamento: number) {
  const { data, valor_total, numero_parcelas, primeira_parcela } = compra;
  const base = Math.floor(valor_total / numero_parcelas);
  const primeira = mes(data, data >= diaDoMes(mes(data), fechamento) ? 1 : 0);
  return Array.from(
    { length: numero_parcelas - primeira_parcela + 1 },
    (_, i) => {
      const numero = primeira_parcela + i;
      return {
        numero,
        valor: base + (numero === 1 ? valor_total % numero_parcelas : 0),
        mes_fatura: mes(primeira, numero - 1),
      };
    },
  );
}
export function divida(
  d: Dados,
  pessoa: number,
  periodo: string,
  hoje: string,
) {
  const parcelas = d.parcelas.filter(
    (p) => p.pessoa === pessoa && !p.reembolsada_em,
  );
  const porMes = new Map<string, number>();
  for (const p of parcelas)
    porMes.set(p.mes_fatura, (porMes.get(p.mes_fatura) ?? 0) + p.valor);
  const atrasado = soma(parcelas.filter((p) => vencimento(d, p) < hoje));
  return {
    atrasado,
    total: soma(parcelas),
    corrente: porMes.get(periodo) ?? 0,
    porMes,
  };
}
export const vencimento = (d: Dados, p: Parcela) =>
  diaDoMes(
    p.mes_fatura,
    d.cartoes.find((c) => c.id === p.cartao)!.dia_vencimento,
  );
export const sugerir = (contas: Conta[], id: number) =>
  contas.find((c) => c.id === id)?.tipo === "CNPJ" ? "CNPJ" : "Pessoa física";

export type Acao =
  | {
      tipo:
        | "Novo lançamento"
        | "Nova conta"
        | "Nova transferência"
        | "Nova categoria"
        | "Nova conta fixa"
        | "Novo cartão"
        | "Nova pessoa"
        | "Nova compra";
    }
  | {
      tipo:
        | "Editar lançamento"
        | "Editar categoria"
        | "Editar conta"
        | "Me pagou"
        | "Paguei a fatura";
      id: number;
    }
  | { tipo: "Recebi"; ids: number[] };
const buscar = <T extends { id: number }>(lista: T[], id: number) => {
  const valor = lista.find((i) => i.id === s.id.parse(id));
  if (!valor) throw Error("Item indisponível. Atualize a tela.");
  return valor;
};
export function gravar(
  d: Dados,
  acao: Acao,
  campos: Record<string, unknown>,
  periodo: string,
) {
  const id = "id" in acao ? s.id.parse(acao.id) : undefined;
  switch (acao.tipo) {
    case "Nova conta":
    case "Editar conta":
      return repo.salvar("contas", s.conta.parse(campos), id);
    case "Nova categoria":
    case "Editar categoria": {
      const cat = s.categoria.parse(campos);
      if (
        id === 1 &&
        (!cat.ativa ||
          cat.natureza !== "Receita" ||
          cat.escopo !== "Consultório")
      )
        throw Error(
          "A categoria de consultas deve permanecer ativa no consultório.",
        );
      if (
        id &&
        buscar(d.categorias, id).natureza !== cat.natureza &&
        (d.lancamentos.some((l) => l.categoria === id) ||
          d.fixas.some((l) => l.categoria === id) ||
          d.parcelas.some((p) => p.categoria === id))
      )
        throw Error(
          "A categoria já tem movimentações. Crie outra para mudar a natureza.",
        );
      return repo.salvar("categorias", cat, id);
    }
    case "Nova transferência":
      return repo.salvar("transferencias", s.transferencia.parse(campos));
    case "Nova conta fixa":
      return repo.salvar(
        "recorrencias",
        s.fixa.parse({ ...campos, inicio: periodo }),
      );
    case "Novo cartão":
      return repo.salvar("cartoes", s.cartao.parse(campos));
    case "Nova pessoa":
      return repo.salvar("pessoas", s.pessoa.parse(campos));
    case "Nova compra": {
      const compra = s.compra.parse(campos);
      if (buscar(d.categorias, compra.categoria).natureza !== "Despesa")
        throw Error("Escolha uma categoria de despesa.");
      const parcelas = dividir(
        compra,
        buscar(d.cartoes, compra.cartao).dia_fechamento,
      );
      const pagas = new Set(
        d.parcelas
          .filter((p) => p.cartao === compra.cartao && p.paga_em)
          .map((p) => p.mes_fatura),
      );
      if (parcelas.some((p) => pagas.has(p.mes_fatura)))
        throw Error(
          "Uma das faturas já está paga. Confira a data e a parcela atual.",
        );
      return repo.incluirCompra(compra, parcelas);
    }
    case "Me pagou": {
      const { conta, data } = s.baixa.parse(campos);
      const p = buscar(d.parcelas, acao.id);
      if (!p.pessoa || p.reembolsada_em)
        throw Error("A parcela não tem reembolso pendente.");
      return repo.salvar("parcelas", { conta, reembolsada_em: data }, p.id);
    }
    case "Paguei a fatura": {
      const { conta, data } = s.baixa.parse(campos);
      const parcelas = d.parcelas.filter(
        (p) => p.cartao === acao.id && p.mes_fatura === periodo,
      );
      if (!parcelas.length || parcelas.some((p) => p.paga_em))
        throw Error("Selecione uma fatura aberta.");
      return repo.salvar("faturas", {
        conta,
        paga_em: data,
        mes: s.periodo.parse(periodo),
        cartao: acao.id,
      });
    }
    case "Recebi": {
      const ids = z.array(s.id).min(1).parse(acao.ids);
      const lista = ids.map((i) => buscar(d.lancamentos, i));
      if (
        lista.some(
          (l) =>
            l.status !== "Pendente" ||
            l.natureza !== "Receita" ||
            l.paciente !== lista[0].paciente,
        )
      )
        throw Error("Escolha receitas pendentes do mesmo paciente.");
      return repo.receber(ids, s.pagamento.parse(campos));
    }
    case "Editar lançamento":
    case "Novo lançamento": {
      const novo = s.lancamento.parse(campos);
      const anterior = id ? buscar(d.lancamentos, id) : undefined;
      if (
        anterior?.sessao &&
        (anterior.paciente !== novo.paciente ||
          anterior.valor !== novo.valor ||
          anterior.competencia !== novo.competencia ||
          anterior.natureza !== novo.natureza ||
          anterior.categoria !== novo.categoria ||
          novo.status === "Cancelado" ||
          anterior.status === "Cancelado")
      )
        throw Error(
          "Altere a sessão na Agenda para manter a cobrança vinculada.",
        );
      const manter =
        anterior?.documento_emitido &&
        novo.status === "Pago" &&
        anterior.recebido_como === novo.recebido_como &&
        anterior.paciente === novo.paciente &&
        anterior.valor === novo.valor &&
        anterior.pago_em === novo.pago_em;
      return repo.salvar(
        "lancamentos",
        { ...novo, documento_emitido: manter ? 1 : 0 },
        id,
      );
    }
  }
}
export function desfazerFatura(cartao: number, periodo: string) {
  return repo.apagarFatura(s.id.parse(cartao), s.periodo.parse(periodo));
}

export function desfazerReembolso(id: number) {
  return repo.salvar(
    "parcelas",
    { reembolsada_em: null, conta: null },
    s.id.parse(id),
  );
}

export function excluirTransferencia(id: number) {
  return repo.apagarTransferencia(s.id.parse(id));
}

export function excluir(l: Lancamento) {
  if (l.sessao || l.recorrencia)
    throw Error("Altere a sessão ou a conta fixa de origem.");
  return repo.apagar(s.id.parse(l.id));
}
export function emitir(l: Lancamento) {
  if (l.status !== "Pago" || !l.recebido_como || !l.paciente)
    throw Error("Escolha uma consulta paga.");
  return repo.salvar("lancamentos", { documento_emitido: 1 }, s.id.parse(l.id));
}
export function alternarFixa(f: s.Fixa) {
  return repo.salvar(
    "recorrencias",
    { ativa: f.ativa ? 0 : 1 },
    s.id.parse(f.id),
  );
}
const campo = (valor: string) => {
  const protegido = /^\s*[=+@-]/.test(valor) ? "'" + valor : valor;
  return '"' + protegido.replace(/"/g, '""') + '"';
};
export function csv(d: Dados, periodo: string, escopo: Escopo) {
  const { lista, cartao } = resumo(d, periodo, escopo, periodo + "-01");
  const data = (iso: string | null) => (iso ? dataBr(iso) : "");
  const reais = (n: number) => Math.floor(n / 100) + "," + dois(n % 100);
  const categoria = (id: number) => buscar(d.categorias, id).nome;
  const conta = (id: number | null) => (id ? buscar(d.contas, id).nome : "");
  const linhas = [
    [
      "Descrição",
      "Natureza",
      "Categoria",
      "Paciente",
      "Conta",
      "Valor (R$)",
      "Competência",
      "Vencimento",
      "Pagamento",
      "Status",
      "Forma",
      "Recebido como",
      "Observações",
    ],
    ...lista.map((l) => [
      l.descricao,
      l.natureza,
      categoria(l.categoria),
      l.paciente ? buscar(d.pacientes, l.paciente).nome : "",
      conta(l.conta),
      reais(l.valor),
      data(l.competencia),
      data(l.vencimento),
      data(l.pago_em),
      l.status,
      l.forma ?? "",
      l.recebido_como ?? "",
      l.observacoes ?? "",
    ]),
    ...cartao.map((p) => [
      p.descricao,
      "Despesa",
      categoria(p.categoria),
      "",
      conta(p.conta_fatura),
      reais(p.valor),
      data(p.mes_fatura + "-01"),
      data(vencimento(d, p)),
      data(p.paga_em),
      "Pago",
      "Cartão",
      "",
      "",
    ]),
  ];
  return "\uFEFF" + linhas.map((l) => l.map(campo).join(";")).join("\r\n");
}
