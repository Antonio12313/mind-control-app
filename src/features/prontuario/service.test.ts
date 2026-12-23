import { it, expect, beforeEach, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { bancoTeste } from "@/shared/db/teste";
import { consultar, executarTransacao } from "@/shared/db";
import {
  arquivar,
  excluirPaciente,
  listarPessoas,
  pacientes,
  removerPessoa,
  salvarPaciente,
  salvarPessoa,
} from "../pacientes/service";
import { gerarPdf } from "./pdf";
import { anamnese } from "./schema";
import {
  acompanhamento,
  carregar,
  descartarRascunho,
  desfazer,
  excluirAvaliacao,
  excluirRegistro,
  linhaDoTempo,
  novoRegistro,
  resumo,
  salvarAnamnese,
  salvarAvaliacao,
  salvarRascunho,
  salvarRegistro,
  sessaoSugerida,
} from "./service";

bancoTeste();
beforeEach(async () => {
  await salvarPaciente({ nome: "Paciente" });
  await salvarPaciente({ nome: "Outro" });
  await executarTransacao([
    {
      sql: "INSERT INTO sessoes(paciente,data,inicio,status) VALUES(1,'2026-10-30',550,'Realizada')",
      params: [],
    },
  ]);
});
it("salva ficha única com rascunho, família, estados clínicos distintos e resumo", async () => {
  await salvarAnamnese(1, { familia: [{}] });
  const { anamnese: a } = await carregar(1);
  expect(a).toMatchObject({
    rascunho: 1,
    risco: null,
    pensamento: null,
    linguagem: null,
  });
  expect(() => salvarAnamnese(1, { ...a, rascunho: 0 })).toThrow("Família");
  await salvarAnamnese(1, {
    familia: [{ nome: "Pai", idade: 49 }],
    rascunho: 0,
    risco: 1,
    linguagem: 0,
    medicacao: "Exemplo",
    rede: "Amigos",
  });
  const resultado = (await carregar(1)).anamnese!;
  expect(resultado).toMatchObject({
    risco: 1,
    linguagem: 0,
    pensamento: null,
    rascunho: 0,
  });
  expect(resumo(resultado).flat().join(" ")).toMatch(/Amigos.*Exemplo.*Pai/);
  expect((await pacientes(1))[0].risco).toBe(1);
  expect(await consultar("SELECT id FROM anamneses")).toHaveLength(1);
  expect(
    (await consultar("PRAGMA table_info(anamneses)")).map((c) => c.name),
  ).not.toContain("extra_fields");
});
it("gera registro em branco na data local e usa a sessão vinculada quando presente", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 11, 13, 23, 30));
    expect(novoRegistro()).toMatchObject({
      data: "2026-12-13",
      chegou: null,
      humor: null,
      saiu: null,
    });
  } finally {
    vi.useRealTimers();
  }
  const r = novoRegistro((await carregar(1)).sessoes[0]);
  expect(r).toMatchObject({ data: "2026-10-30", sessao: 1 });
  await expect(salvarRegistro(1, r)).rejects.toThrow("demanda");
  const dados = { ...r, demanda: "Sono" };
  await expect(salvarRegistro(2, dados)).rejects.toThrow("deste paciente");
  await salvarRegistro(1, dados);
  await expect(salvarRegistro(1, dados)).rejects.toThrow("deste paciente");
  await salvarRegistro(1, { ...dados, humor: "Bem", demanda: "Rotina" }, 1);
  expect(novoRegistro().humor).toBeNull();
  const [alterado] = (await carregar(1)).registros;
  expect(alterado.editado_em).not.toBeNull();
  expect(alterado.demanda).toBe("Rotina");
  await excluirRegistro(1, alterado.id);
  expect((await carregar(1)).registros).toHaveLength(0);
  await desfazer(1, alterado);
  await arquivar(1, true);
  await expect(excluirPaciente(1)).rejects.toThrow("histórico");
  expect((await carregar(1)).registros).toEqual([alterado]);
});
it("bloqueia troca de paciente no banco e preserva o registro se a sessão for removida", async () => {
  await salvarRegistro(1, {
    sessao: 1,
    demanda: "Demanda",
    data: "2026-10-30",
  });
  for (const sql of [
    "UPDATE sessoes SET paciente=2",
    "UPDATE registros_sessao SET paciente=2",
  ])
    await expect(executarTransacao([{ sql, params: [] }])).rejects.toThrow();
  await executarTransacao([{ sql: "DELETE FROM sessoes", params: [] }]);
  expect((await carregar(1)).registros[0].sessao).toBeNull();
});
it("gera PDF multipágina para notas longas sem metadados de paciente", async () => {
  await salvarAnamnese(1, { queixa: "Ansiedade diária. ".repeat(260) });
  const bytes = await gerarPdf((await pacientes(1))[0], await carregar(1));
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getPageCount()).toBeGreaterThan(1);
  expect(pdf.getTitle()).toBeUndefined();
});

it("mantém todos os campos da anamnese do projeto antigo", () => {
  const campos = [
    "genero",
    "escolaridade",
    "ocupacao",
    "estado_civil",
    "cor",
    "queixa",
    "desde",
    "situacoes",
    "rede",
    "acompanhamento",
    "duracao_anterior",
    "expectativas",
    "objetivos",
    "medicacao",
    "substancias",
    "choro",
    "tristeza",
    "pensamento",
    "linguagem",
    "risco",
    "observacoes",
    "familia",
  ];
  expect(Object.keys(anamnese.shape)).toEqual(expect.arrayContaining(campos));
  expect(anamnese.shape).not.toHaveProperty("extra_fields");
  expect(anamnese.shape).not.toHaveProperty("idade");
});

it("compartilha a mesma pessoa entre cadastro e família sem perder papéis", async () => {
  const mae = {
    id: "mae",
    nome: "Maria",
    parentesco: "Mãe",
    telefone: "(82) 99911-1001",
    cpf: "529.982.247-25",
    familiar: 1,
    responsavel_legal: 1,
    responsavel_pagamento: 1,
  };
  await salvarPessoa(1, mae);
  const [f] = (await carregar(1)).familia;
  expect(f).toMatchObject({
    id: "mae",
    telefone: "(82) 99911-1001",
    cpf: "52998224725",
  });
  // A number still being typed must not erase the stored one.
  await salvarAnamnese(
    1,
    { familia: [{ ...f, idade: 40, cpf: "529.9" }], rascunho: 0 },
    true,
  );
  expect((await listarPessoas(1))[0]).toMatchObject({
    idade: 40,
    cpf: "52998224725",
    responsavel_legal: 1,
  });
  expect(() =>
    salvarAnamnese(1, { familia: [{ ...f, cpf: "529.9" }], rascunho: 0 }),
  ).toThrow("CPF");
  await salvarPessoa(1, {
    id: "pai",
    nome: "José",
    familiar: 1,
    responsavel_pagamento: 1,
  });
  expect((await listarPessoas(1)).map((p) => p.responsavel_pagamento)).toEqual([
    0, 1,
  ]);
  await removerPessoa(1, "pai");
  await salvarAnamnese(1, { familia: [] });
  expect(await listarPessoas(1)).toMatchObject([
    { id: "mae", familiar: 0, responsavel_legal: 1 },
  ]);
  await expect(salvarPessoa(1, { id: "x", nome: "Sem papel" })).rejects.toThrow(
    "pelo menos uma",
  );
  await salvarPessoa(2, { ...mae, nome: "Invasora" });
  expect((await listarPessoas(1))[0].nome).toBe("Maria");
});

it("mantém a anamnese concluída durante uma correção", async () => {
  await salvarAnamnese(1, { queixa: "Sono", rascunho: 0 });
  const { anamnese: a } = await carregar(1);
  await salvarAnamnese(1, { ...a, queixa: "Sono leve", familia: [{}] }, true);
  expect((await carregar(1)).anamnese).toMatchObject({
    rascunho: 0,
    queixa: "Sono leve",
  });
});

it("guarda o rascunho sem alterar o registro salvo até a confirmação", async () => {
  const dados = { ...novoRegistro({ id: 1, data: "2026-10-30" }), demanda: "" };
  await salvarRascunho(1, {
    id: "r1",
    registro: null,
    dados: { ...dados, anotacoes: "Pela metade" },
  });
  expect((await carregar(1)).rascunhos).toMatchObject([
    { id: "r1", dados: { sessao: 1, anotacoes: "Pela metade" } },
  ]);
  await expect(excluirPaciente(1)).rejects.toThrow("histórico");
  const texto = "a".repeat(15000);
  await salvarRegistro(
    1,
    { ...dados, demanda: "Sono", anotacoes: texto, retomar: "Diário" },
    undefined,
    "r1",
  );
  let ficha = await carregar(1);
  expect(ficha.rascunhos).toHaveLength(0);
  expect(ficha.registros[0]).toMatchObject({
    anotacoes: texto,
    retomar: "Diário",
  });
  await salvarRascunho(1, {
    id: "r2",
    registro: 1,
    dados: { ...ficha.registros[0], demanda: "Alterada" },
  });
  ficha = await carregar(1);
  expect(ficha.registros[0].demanda).toBe("Sono");
  expect(linhaDoTempo(ficha, "2026-11-01", 0)[0].edicao?.id).toBe("r2");
  await descartarRascunho(1, "r2");
  expect((await carregar(1)).rascunhos).toHaveLength(0);
});

it("reúne faltas, observações e registros no histórico e sugere a sessão", async () => {
  await executarTransacao([
    {
      sql: "INSERT INTO sessoes(paciente,data,inicio,status,observacoes) VALUES(1,'2026-10-23',550,'Falta','Avisou por mensagem'),(1,'2026-11-06',550,'Agendada',''),(1,'2026-11-13',550,'Agendada','')",
      params: [],
    },
  ]);
  const antes = await carregar(1);
  expect(sessaoSugerida(antes, "2026-10-31")).toBe(1);
  expect(sessaoSugerida(antes, "2026-12-31")).toBeUndefined();
  expect(sessaoSugerida(antes, "2026-11-06")).toBe(3);
  await salvarRegistro(1, {
    data: "2026-10-30",
    sessao: 1,
    demanda: "Insônia",
    retomar: "Rotina",
  });
  const dados = await carregar(1);
  expect(acompanhamento(dados, "2026-11-01", 0)).toMatchObject({
    proxima: { data: "2026-11-06" },
    ultima: { data: "2026-10-30" },
    realizadas: 1,
    faltas: 1,
    retomar: "Rotina",
  });
  const chaves = (termo: string) =>
    linhaDoTempo(dados, "2026-11-01", 0, termo).map((e) => e.chave);
  expect(chaves("")).toEqual(["r1", "s2"]);
  expect(chaves("insonia")).toEqual(["r1"]);
  expect(chaves("MENSAGEM")).toEqual(["s2"]);
});

it("mantém o histórico de risco e nunca esconde um risco mais novo da anamnese", async () => {
  const atual = async () => {
    const [p] = await pacientes(1);
    return [p.risco, p.nivel_risco];
  };
  const horario = (campo: string, valor: string) =>
    executarTransacao([{ sql: `UPDATE ${campo}=?`, params: [valor] }]);
  const base = { data: "2026-01-10", observado: "Relato" };
  expect(await atual()).toEqual([null, null]);
  await expect(
    salvarAvaliacao(1, { ...base, nivel: "Alto", conduta: " " }),
  ).rejects.toThrow("conduta");
  await expect(
    salvarAvaliacao(1, { ...base, data: "2999-01-01", nivel: "Baixo" }),
  ).rejects.toThrow("futura");
  await salvarAvaliacao(1, { ...base, nivel: "Alto", conduta: "CAPS" });
  expect(await atual()).toEqual([1, "Alto"]);

  await salvarAvaliacao(1, {
    ...base,
    data: "2026-02-10",
    nivel: "Sem risco identificado",
  });
  expect(await atual()).toEqual([0, "Sem risco identificado"]);
  // An older assessment added later does not replace the latest one.
  await salvarAvaliacao(1, {
    ...base,
    data: "2026-01-20",
    nivel: "Moderado",
    conduta: "Retorno",
  });
  expect(await atual()).toEqual([0, "Sem risco identificado"]);
  expect((await carregar(1)).avaliacoes.map((v) => v.nivel)).toEqual([
    "Sem risco identificado",
    "Moderado",
    "Alto",
  ]);

  await salvarAnamnese(1, { risco: 1 });
  expect(await atual()).toEqual([1, null]);
  await horario("anamneses SET risco_em", "2026-01-01 10:00:00");
  expect(await atual()).toEqual([0, "Sem risco identificado"]);
  // Saving other answers must not look like a new risk report.
  await salvarAnamnese(1, { risco: 1, ocupacao: "Estudante" });
  expect(await atual()).toEqual([0, "Sem risco identificado"]);

  const dados = await carregar(1);
  const pdf = await gerarPdf((await pacientes(1))[0], dados);
  expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThan(0);
  for (const v of dados.avaliacoes) await excluirAvaliacao(1, v.id);
  expect(await atual()).toEqual([1, null]);
  await salvarAvaliacao(2, { ...base, nivel: "Baixo", conduta: "Retorno" });
  await expect(excluirPaciente(2)).rejects.toThrow("histórico");
});
