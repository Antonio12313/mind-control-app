import { consultar, executarTransacao } from "@/shared/db";

export const idsPacientes = () =>
  consultar<{ id: number }>("SELECT id FROM pacientes ORDER BY id").then(
    (linhas) => linhas.map((l) => l.id),
  );
export const sessaoDoPaciente = (paciente: number) =>
  consultar<{ id: number; status: string }>(
    "SELECT id,status FROM sessoes WHERE paciente=? ORDER BY id DESC LIMIT 1",
    [paciente],
  ).then((linhas) => linhas[0]);
export const nomePaciente = (id: number) =>
  consultar<{ nome: string }>("SELECT nome FROM pacientes WHERE id=?", [
    id,
  ]).then((linhas) => linhas[0]?.nome);
export const apagarTudo = (paciente: number) =>
  executarTransacao([
    ...[
      "rascunhos_registro",
      "lancamentos",
      "registros_sessao",
      "avaliacoes_risco",
      "anamneses",
      "sessoes",
    ].map((tabela) => ({
      sql: `DELETE FROM ${tabela} WHERE paciente=?`,
      params: [paciente],
    })),
    { sql: "DELETE FROM pacientes WHERE id=?", params: [paciente] },
  ]);
