import { it, expect, beforeEach, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { bancoTeste } from "@/shared/db/teste";
import { consultar, executarTransacao } from "@/shared/db";
import {
  arquivar,
  excluirPaciente,
  pacientes,
  salvarPaciente,
} from "../pacientes/service";
import { gerarPdf } from "./pdf";
import { anamnese } from "./schema";
import {
  carregar,
  desfazer,
  excluirRegistro,
  novoRegistro,
  resumo,
  salvarAnamnese,
  salvarRegistro,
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
