import { beforeEach, expect, it } from "vitest";
import { bancoTeste } from "@/shared/db/teste";
import { executarTransacao } from "@/shared/db";
import {
  alternarFixa,
  carregar,
  csv,
  divida,
  emitir,
  excluir,
  filtrar,
  gravar,
  resumo,
  saldo,
  sugerir,
  type Acao,
} from "./service";
import { lancamento, type Dados } from "./schema";

bancoTeste();
const data = "2026-12-14",
  periodo = "2026-12";
const receita = {
  natureza: "Receita",
  status: "Pendente",
  valor: "100,00",
  categoria: 1,
  paciente: 1,
  descricao: "Consulta",
  competencia: data,
  vencimento: "2026-12-12",
};
const pagamento = {
  conta: 1,
  pago_em: data,
  recebido_como: "Pessoa física",
  forma: "Pix",
};
let d: Dados;
async function salvar(acao: Acao, campos: Record<string, unknown>) {
  await gravar(d, acao, campos, periodo);
  d = await carregar(periodo);
}
beforeEach(async () => {
  await executarTransacao([
    {
      sql: "INSERT INTO pacientes(nome) VALUES(?),(?)",
      params: ["Teste A", "Teste B"],
    },
  ]);
  d = await carregar(periodo);
});
it("mantém filtros combinados, recebe em lote e acompanha documentos", async () => {
  for (const paciente of [1, 1, 2])
    await salvar({ tipo: "Novo lançamento" }, { ...receita, paciente });
  expect(resumo(d, periodo, "Tudo", data).vencidas).toHaveLength(3);
  await expect(
    salvar({ tipo: "Recebi", ids: [1, 3] }, pagamento),
  ).rejects.toThrow();
  await salvar({ tipo: "Recebi", ids: [1, 2] }, pagamento);
  const pago = resumo(d, periodo, "Consultório", data);
  expect(pago).toMatchObject({ entrou: 20000, pf: 20000, cnpj: 0 });
  expect(pago.documentos).toHaveLength(2);
  expect(
    filtrar(d.lancamentos, {
      paciente: 1,
      status: "Pago",
      forma: "Pix",
      categoria: 1,
      natureza: "Receita",
    }),
  ).toHaveLength(2);
  expect(
    filtrar(d.lancamentos, { paciente: 1, status: "Pendente" }),
  ).toHaveLength(0);
  await emitir(pago.documentos[0]);
  expect(
    resumo(await carregar(periodo), periodo, "Tudo", data).documentos,
  ).toHaveLength(1);
});
it("exige valor positivo, data de pagamento e no máximo 2000 caracteres", () => {
  for (const campos of [
    { valor: "0" },
    { valor: "-1" },
    { status: "Pago", conta: 1 },
    { observacoes: "a".repeat(2001) },
    { vencimento: "2026-02-29" },
  ])
    expect(lancamento.safeParse({ ...receita, ...campos }).success).toBe(false);
});
it("distingue competência e caixa e limpa a data ao estornar", async () => {
  const pago = {
    ...receita,
    ...pagamento,
    status: "Pago",
    competencia: "2026-11-26",
    recebido_como: "CNPJ",
  };
  await salvar({ tipo: "Novo lançamento" }, pago);
  expect(resumo(d, "2026-11", "Tudo", data).entrou).toBe(0);
  expect(resumo(d, periodo, "Tudo", data).cnpj).toBe(10000);
  await salvar(
    { tipo: "Editar lançamento", id: 1 },
    { ...pago, status: "Pendente" },
  );
  expect(d.lancamentos[0]).toMatchObject({
    pago_em: null,
    recebido_como: null,
  });
  expect(resumo(d, periodo, "Tudo", data).entrou).toBe(0);
  await excluir(d.lancamentos[0]);
  expect((await carregar(periodo)).lancamentos).toHaveLength(0);
});
it("move dinheiro sem receita e contabiliza escopos separados", async () => {
  await salvar(
    { tipo: "Nova conta" },
    {
      nome: "Empresa",
      tipo: "CNPJ",
      saldo_inicial: "900,00",
      data_saldo: data,
    },
  );
  expect(sugerir(d.contas, 2)).toBe("CNPJ");
  await salvar(
    { tipo: "Nova transferência" },
    { conta_origem: 2, conta_destino: 1, data, valor: "30" },
  );
  await salvar(
    { tipo: "Novo lançamento" },
    {
      natureza: "Despesa",
      status: "Pago",
      valor: "3,50",
      categoria: 8,
      descricao: "Café",
      competencia: data,
      pago_em: data,
      conta: 1,
    },
  );
  const saldos = d.contas.map((c) => saldo(d, c, data));
  expect(saldos.sort((a, b) => a - b)).toEqual([2650, 87000]);
  expect(resumo(d, periodo, "Tudo", data)).toMatchObject({
    entrou: 0,
    saiu: 350,
  });
  expect(resumo(d, periodo, "Consultório", data).saiu).toBe(0);
});
it("repete contas uma vez ao mês e ajusta fevereiro", async () => {
  await salvar(
    { tipo: "Nova conta fixa" },
    { conta: 1, valor: "100", dia: 31, categoria: 2, descricao: "Material" },
  );
  await carregar("2027-02");
  d = await carregar("2027-02");
  expect(d.lancamentos.map((l) => l.vencimento)).toEqual([
    "2027-02-28",
    "2026-12-31",
  ]);
  await alternarFixa(d.fixas[0]);
  expect((await carregar("2027-03")).lancamentos).toHaveLength(2);
});
it("protege células do CSV e mantém datas e valores locais", async () => {
  await salvar(
    { tipo: "Novo lançamento" },
    { ...receita, descricao: '=3+5;"teste"' },
  );
  const texto = csv(d, periodo, "Consultório");
  expect(texto).toContain("'=3+5");
  expect(texto).toContain("100,00");
  expect(texto).toContain("14/12/2026");
});
const compra = {
  data: "2026-12-07",
  valor_total: "100",
  numero_parcelas: 3,
  primeira_parcela: 1,
  categoria: 8,
  cartao: 1,
  descricao: "Compra",
};
const cartao = {
  nome: "Principal",
  dia_fechamento: 8,
  dia_vencimento: 12,
  conta: 1,
};
it("divide centavos, separa reembolso, fatura e despesa", async () => {
  await salvar({ tipo: "Novo cartão" }, cartao);
  await salvar({ tipo: "Nova pessoa" }, { nome: "Irmã" });
  await salvar({ tipo: "Nova compra" }, { ...compra, pessoa: 1 });
  expect(d.parcelas.map((p) => p.valor)).toEqual([3334, 3333, 3333]);
  expect(divida(d, 1, periodo, data)).toMatchObject({
    total: 10000,
    corrente: 3334,
    atrasado: 3334,
  });
  await salvar({ tipo: "Nova compra" }, compra);
  await salvar({ tipo: "Paguei a fatura", id: 1 }, { conta: 1, data });
  expect(saldo(d, d.contas[0], data)).toBe(-6668);
  expect(divida(d, 1, periodo, data).total).toBe(10000);
  await salvar({ tipo: "Me pagou", id: 1 }, { conta: 1, data });
  expect(divida(d, 1, periodo, data).total).toBe(6666);
  expect(saldo(d, d.contas[0], data)).toBe(-3334);
  expect(resumo(d, periodo, "Pessoal", data)).toMatchObject({
    entrou: 0,
    saiu: 3334,
  });
  await expect(salvar({ tipo: "Nova compra" }, compra)).rejects.toThrow();
});
it("move compra no fechamento para o mês seguinte e importa só parcelas restantes", async () => {
  await salvar({ tipo: "Novo cartão" }, cartao);
  await salvar(
    { tipo: "Nova compra" },
    {
      ...compra,
      data: "2026-12-08",
      numero_parcelas: 10,
      valor_total: "1.200,00",
      primeira_parcela: 4,
    },
  );
  expect(d.parcelas).toHaveLength(7);
  expect(d.parcelas[0]).toMatchObject({
    numero: 4,
    mes_fatura: "2027-04",
    valor: 12000,
  });
});

it("identifica e filtra lançamentos de convênio", async () => {
  await executarTransacao([
    {
      sql: "INSERT INTO convenios(id,nome,valor_sessao,duracao_sessao) VALUES(1,'Bradesco',1300,30)",
      params: [],
    },
    {
      sql: "UPDATE pacientes SET tipo='Convênio', convenio_id=1, convenio_nome='Bradesco' WHERE id=1",
      params: [],
    },
  ]);
  d = await carregar(periodo);
  await salvar(
    { tipo: "Novo lançamento" },
    { ...receita, paciente: 1, vencimento: "" },
  );
  await salvar(
    { tipo: "Novo lançamento" },
    { ...receita, paciente: 2, vencimento: "" },
  );
  await executarTransacao([
    {
      sql: "UPDATE lancamentos SET convenio_id=1 WHERE paciente=1",
      params: [],
    },
    {
      sql: "UPDATE pacientes SET tipo='Particular', convenio_id=NULL, convenio_nome=NULL WHERE id=1",
      params: [],
    },
  ]);
  d = await carregar(periodo);
  const r = resumo(d, periodo, "Consultório", data);
  expect(r.abertasConvenio).toHaveLength(1);
  expect(r.abertasConvenio[0]).toMatchObject({
    paciente: 1,
    vencimento: null,
    convenio_id: 1,
    convenio_nome: "Bradesco",
  });
  expect(filtrar(d.lancamentos, { convenio: "sim" })).toMatchObject([
    { paciente: 1, convenio_nome: "Bradesco" },
  ]);
  expect(filtrar(d.lancamentos, { convenio: "nao" })).toMatchObject([
    { paciente: 2, convenio_id: null },
  ]);
});
