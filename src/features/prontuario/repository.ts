import { consultar, executarTransacao } from "@/shared/db";
import { contato } from "../pacientes/schema";
import { carregarPessoas } from "../pacientes/repository";
import type { Anamnese, Historico, Rascunho, Registro } from "./schema";
const agora = "datetime('now','localtime')";
export async function carregar(id: number) {
  const [[anamnese], pessoas, registros, sessoes, rascunhos, avaliacoes] =
    await Promise.all([
      consultar("SELECT * FROM anamneses WHERE paciente=?", [id]),
      carregarPessoas(id),
      consultar(
        "SELECT * FROM registros_sessao WHERE paciente=? ORDER BY data DESC,id DESC",
        [id],
      ),
      consultar(
        "SELECT id,data,inicio,duracao,status,observacoes FROM sessoes WHERE paciente=? ORDER BY data DESC,inicio DESC",
        [id],
      ),
      consultar(
        "SELECT id,registro,dados FROM rascunhos_registro WHERE paciente=? ORDER BY atualizado_em DESC",
        [id],
      ),
      consultar(
        "SELECT id,data,nivel,observado,conduta,editado_em FROM avaliacoes_risco WHERE paciente=? ORDER BY data DESC,id DESC",
        [id],
      ),
    ]);
  return { anamnese, pessoas, registros, sessoes, rascunhos, avaliacoes };
}
export function gravarAnamnese(id: number, { familia, ...dados }: Anamnese) {
  const campos = Object.keys(dados);
  const ids = familia.map((f) => f.id);
  const ausentes = `paciente=? AND familiar=1 AND id NOT IN (${ids.map(() => "?")})`;
  return executarTransacao([
    {
      sql: `INSERT INTO anamneses (paciente,${campos}) VALUES (?,${campos.map(() => "?")}) ON CONFLICT(paciente) DO UPDATE SET ${campos.map((c) => c + "=excluded." + c)}, atualizado_em=${agora}`,
      params: [id, ...Object.values(dados)],
    },
    // People who hold a role stay in the registration when they leave the family list.
    {
      sql: `DELETE FROM pessoas_paciente WHERE ${ausentes} AND responsavel_legal=0 AND responsavel_pagamento=0 AND emergencia=0`,
      params: [id, ...ids],
    },
    {
      sql: `UPDATE pessoas_paciente SET familiar=0,atualizado_em=${agora} WHERE ${ausentes}`,
      params: [id, ...ids],
    },
    ...familia.map((f) => {
      // An incomplete number being typed never replaces the one already stored.
      const cpf = contato.cpf.safeParse(f.cpf),
        telefone = contato.telefone.safeParse(f.telefone);
      return {
        sql: `INSERT INTO pessoas_paciente (id,paciente,nome,idade,parentesco,ocupacao,faz_atendimento,telefone,cpf,familiar) VALUES (?,?,?,?,?,?,?,?,?,1)
 ON CONFLICT(id) DO UPDATE SET nome=excluded.nome,idade=excluded.idade,parentesco=excluded.parentesco,ocupacao=excluded.ocupacao,faz_atendimento=excluded.faz_atendimento,familiar=1,telefone=iif(?,excluded.telefone,telefone),cpf=iif(?,excluded.cpf,cpf),atualizado_em=${agora} WHERE paciente=excluded.paciente`,
        params: [
          f.id,
          id,
          f.nome,
          f.idade,
          f.parentesco,
          f.ocupacao,
          f.faz_atendimento,
          telefone.data ?? null,
          cpf.data ?? null,
          Number(telefone.success),
          Number(cpf.success),
        ],
      };
    }),
  ]);
}
export function gravarAvaliacao(
  paciente: number,
  v: { data: string; nivel: string; observado: string; conduta: string },
  id?: number,
) {
  const valores = [v.data, v.nivel, v.observado, v.conduta];
  return executarTransacao([
    id
      ? {
          sql: `UPDATE avaliacoes_risco SET data=?,nivel=?,observado=?,conduta=?,editado_em=${agora} WHERE paciente=? AND id=?`,
          params: [...valores, paciente, id],
        }
      : {
          sql: "INSERT INTO avaliacoes_risco(data,nivel,observado,conduta,paciente) VALUES(?,?,?,?,?)",
          params: [...valores, paciente],
        },
  ]);
}
export const apagarAvaliacao = (paciente: number, id: number) =>
  executarTransacao([
    {
      sql: "DELETE FROM avaliacoes_risco WHERE paciente=? AND id=?",
      params: [paciente, id],
    },
  ]);
export function validarVinculo(paciente: number, sessao: number, id?: number) {
  return consultar(
    "SELECT id,data FROM sessoes WHERE id=? AND paciente=? AND NOT EXISTS (SELECT 1 FROM registros_sessao WHERE sessao=? AND id<>?)",
    [sessao, paciente, sessao, id ?? 0],
  );
}
export function gravarRascunho(paciente: number, r: Rascunho) {
  return executarTransacao([
    {
      sql: `INSERT INTO rascunhos_registro(id,paciente,registro,dados) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET dados=excluded.dados,atualizado_em=${agora} WHERE paciente=excluded.paciente`,
      params: [r.id, paciente, r.registro, JSON.stringify(r.dados)],
    },
  ]);
}
const semRascunho = (paciente: number, id: string) => ({
  sql: "DELETE FROM rascunhos_registro WHERE paciente=? AND id=?",
  params: [paciente, id],
});
export const apagarRascunho = (paciente: number, id: string) =>
  executarTransacao([semRascunho(paciente, id)]);
export function gravarRegistro(
  paciente: number,
  dados: Registro,
  id?: number,
  rascunho?: string,
) {
  const campos = Object.keys(dados);
  return executarTransacao([
    id
      ? {
          sql: `UPDATE registros_sessao SET ${campos.map((c) => c + "=?")}, atualizado_em=${agora}, editado_em=${agora} WHERE paciente=? AND id=?`,
          params: [...Object.values(dados), paciente, id],
        }
      : {
          sql: `INSERT INTO registros_sessao (paciente,${campos}) VALUES (?,${campos.map(() => "?")})`,
          params: [paciente, ...Object.values(dados)],
        },
    ...(rascunho ? [semRascunho(paciente, rascunho)] : []),
  ]);
}
export function apagar(paciente: number, id: number) {
  return executarTransacao([
    {
      sql: "DELETE FROM registros_sessao WHERE paciente=? AND id=?",
      params: [paciente, id],
    },
  ]);
}
export function restaurar(paciente: number, dados: Historico) {
  const campos = Object.keys(dados);
  return executarTransacao([
    {
      sql: `INSERT INTO registros_sessao (paciente,${campos}) VALUES (?,${campos.map(() => "?")})`,
      params: [paciente, ...Object.values(dados)],
    },
  ]);
}
export async function profissional() {
  const [config] = await consultar(
    "SELECT nome,crp FROM configuracoes WHERE id=1",
  );
  return config;
}
