import { consultar, executarTransacao, type Comando } from "@/shared/db";
import { local } from "@/shared/datas";
import type { Paciente, Pessoa, entrada } from "./schema";
import type { z } from "zod";
const agora = "datetime('now','localtime')";
export function carregarPacientes(id?: number) {
  const data = new Date();
  return consultar<Paciente>(
    `SELECT p.*, k.risco,k.nivel nivel_risco,a.rascunho,
 (SELECT s.data || ' ' || printf('%02d:%02d',s.inicio/60,s.inicio%60) FROM sessoes s
 WHERE s.paciente=p.id AND s.status='Agendada' AND (s.data,s.inicio)>=(?,?) ORDER BY s.data,s.inicio LIMIT 1) proxima,
 (SELECT count(*) FROM lancamentos l WHERE l.paciente=p.id AND l.status='Pendente' AND l.natureza='Receita') pendencias
 FROM pacientes p LEFT JOIN anamneses a ON a.paciente=p.id LEFT JOIN risco_atual k ON k.paciente=p.id WHERE ? IS NULL OR p.id=?`,
    [
      local(data),
      data.getHours() * 60 + data.getMinutes(),
      id ?? null,
      id ?? null,
    ],
  );
}
export function buscarCpf(cpf: string, id?: number) {
  return consultar("SELECT id FROM pacientes WHERE cpf=? AND id<>?", [
    cpf,
    id ?? 0,
  ]);
}
export function convenio(id: number) {
  return consultar<{ id: number; nome: string }>(
    "SELECT id,nome FROM convenios WHERE id=?",
    [id],
  ).then((linhas) => linhas[0]);
}
export const carregarPessoas = (paciente: number) =>
  consultar("SELECT * FROM pessoas_paciente WHERE paciente=? ORDER BY rowid", [
    paciente,
  ]);
function comandosPessoa(p: Pessoa, paciente?: number): Comando[] {
  const campos = Object.keys(p).filter((c) => c !== "id") as (keyof Pessoa)[];
  // Without an id, the person belongs to the patient inserted in the same transaction.
  const dono = paciente ? "?" : "(SELECT max(id) FROM pacientes)";
  const donoParams = paciente ? [paciente] : [];
  return [
    ...(p.responsavel_pagamento
      ? [
          {
            sql: `UPDATE pessoas_paciente SET responsavel_pagamento=0 WHERE paciente=${dono} AND id<>?`,
            params: [...donoParams, p.id],
          },
        ]
      : []),
    {
      sql: `INSERT INTO pessoas_paciente(id,paciente,${campos}) VALUES (?,${dono},${campos.map(() => "?")}) ON CONFLICT(id) DO UPDATE SET ${campos.map((c) => c + "=excluded." + c)},atualizado_em=${agora} WHERE paciente=excluded.paciente`,
      params: [p.id, ...donoParams, ...campos.map((c) => p[c])],
    },
  ];
}
export const gravarPessoa = (paciente: number, p: Pessoa) =>
  executarTransacao(comandosPessoa(p, paciente));
const comandoSemResponsavel = (texto: string | null, id?: number) => ({
  sql: `UPDATE pacientes SET sem_responsavel=?,atualizado_em=${agora} WHERE id=${id ? "?" : "(SELECT max(id) FROM pacientes)"}`,
  params: id ? [texto, id] : [texto],
});
export const gravarSemResponsavel = (id: number, texto: string | null) =>
  executarTransacao([comandoSemResponsavel(texto, id)]);
export function removerPessoa(paciente: number, id: string) {
  return executarTransacao([
    {
      sql: "DELETE FROM pessoas_paciente WHERE paciente=? AND id=? AND familiar=0",
      params: [paciente, id],
    },
    {
      sql: `UPDATE pessoas_paciente SET responsavel_legal=0,responsavel_pagamento=0,emergencia=0,atualizado_em=${agora} WHERE paciente=? AND id=?`,
      params: [paciente, id],
    },
  ]);
}
export function gravar(
  dados: z.output<typeof entrada>,
  id?: number,
  pessoa?: Pessoa,
  motivo?: string | null,
) {
  const campos = Object.keys(dados),
    valores = Object.values(dados);
  return executarTransacao([
    id
      ? {
          sql: `UPDATE pacientes SET ${campos.map((c) => c + "=?")},atualizado_em=${agora} WHERE id=?`,
          params: [...valores, id],
        }
      : {
          sql: `INSERT INTO pacientes(${campos}) VALUES (${campos.map(() => "?")})`,
          params: valores,
        },
    ...(pessoa ? comandosPessoa(pessoa, id) : []),
    // Never cleared by a regular edit, which does not show this field.
    ...(motivo ? [comandoSemResponsavel(motivo, id)] : []),
  ]);
}
export const ultimoCadastro = () =>
  consultar<{ id: number }>("SELECT max(id) id FROM pacientes").then(
    ([linha]) => linha.id,
  );
export function definirArquivo(id: number, arquivar: boolean) {
  return executarTransacao([
    {
      sql: `UPDATE pacientes SET arquivado_em=CASE WHEN ? THEN ${agora} END, atualizado_em=${agora} WHERE id=?`,
      params: [Number(arquivar), id],
    },
  ]);
}
export function historico(id: number) {
  return consultar(
    `SELECT 1 FROM sessoes WHERE paciente=? UNION ALL SELECT 1 FROM registros_sessao WHERE paciente=?
 UNION ALL SELECT 1 FROM anamneses WHERE paciente=? UNION ALL SELECT 1 FROM lancamentos WHERE paciente=?
 UNION ALL SELECT 1 FROM rascunhos_registro WHERE paciente=? UNION ALL SELECT 1 FROM avaliacoes_risco WHERE paciente=? LIMIT 1`,
    [id, id, id, id, id, id],
  );
}
export function apagar(id: number) {
  return executarTransacao([
    { sql: "DELETE FROM pacientes WHERE id=?", params: [id] },
  ]);
}
export function cobrancas(id: number) {
  return consultar(
    "SELECT descricao,valor,status,competencia FROM lancamentos WHERE paciente=? ORDER BY competencia DESC,id DESC",
    [id],
  );
}
