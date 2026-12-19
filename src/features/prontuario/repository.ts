import { consultar, executarTransacao } from "@/shared/db";
import type { Anamnese, Historico, Registro } from "./schema";
const agora = "datetime('now','localtime')";
export async function carregar(id: number) {
  const [[anamnese], familia, registros, sessoes] = await Promise.all([
    consultar("SELECT * FROM anamneses WHERE paciente=?", [id]),
    consultar(
      "SELECT * FROM familiares WHERE anamnese=(SELECT id FROM anamneses WHERE paciente=?) ORDER BY id",
      [id],
    ),
    consultar(
      "SELECT * FROM registros_sessao WHERE paciente=? ORDER BY data DESC,id DESC",
      [id],
    ),
    consultar(
      "SELECT id,data,inicio,status FROM sessoes WHERE paciente=? ORDER BY data DESC,inicio DESC",
      [id],
    ),
  ]);
  return { anamnese, familia, registros, sessoes };
}
export function gravarAnamnese(id: number, { familia, ...dados }: Anamnese) {
  const campos = Object.keys(dados);
  const chave = "(SELECT id FROM anamneses WHERE paciente=?)";
  return executarTransacao([
    {
      sql: `INSERT INTO anamneses (paciente,${campos}) VALUES (?,${campos.map(() => "?")}) ON CONFLICT(paciente) DO UPDATE SET ${campos.map((c) => c + "=excluded." + c)}, atualizado_em=${agora}`,
      params: [id, ...Object.values(dados)],
    },
    { sql: `DELETE FROM familiares WHERE anamnese=${chave}`, params: [id] },
    ...familia.map((f) => ({
      sql: `INSERT INTO familiares (anamnese,nome,idade,parentesco,ocupacao,faz_atendimento) VALUES (${chave},?,?,?,?,?)`,
      params: [
        id,
        f.nome,
        f.idade,
        f.parentesco,
        f.ocupacao,
        f.faz_atendimento,
      ],
    })),
  ]);
}
export function validarVinculo(paciente: number, sessao: number, id?: number) {
  return consultar(
    "SELECT id,data FROM sessoes WHERE id=? AND paciente=? AND NOT EXISTS (SELECT 1 FROM registros_sessao WHERE sessao=? AND id<>?)",
    [sessao, paciente, sessao, id ?? 0],
  );
}
export function gravarRegistro(paciente: number, dados: Registro, id?: number) {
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
