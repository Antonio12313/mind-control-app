import { consultar, executarTransacao } from "@/shared/db";
import type { Convenio, DadosConvenio } from "./schema";

const agora = "datetime('now','localtime')";

export function listar() {
  return consultar<Convenio>(
    "SELECT id,nome,valor_sessao,duracao_sessao,prazo_dias,ativo FROM convenios ORDER BY ativo DESC, nome COLLATE NOCASE",
  );
}

export function buscarNome(nome: string, id?: number) {
  return consultar(
    "SELECT id FROM convenios WHERE nome=? COLLATE NOCASE AND id<>?",
    [nome, id ?? 0],
  );
}

export function gravar(dados: DadosConvenio, id?: number) {
  const campos = Object.keys(dados);
  const valores = Object.values(dados);
  const principal = id
    ? {
        sql: `UPDATE convenios SET ${campos.map((c) => c + "=?").join(",")},atualizado_em=${agora} WHERE id=?`,
        params: [...valores, id],
      }
    : {
        sql: `INSERT INTO convenios(${campos.join(",")}) VALUES (${campos.map(() => "?").join(",")})`,
        params: valores,
      };
  return executarTransacao(
    id
      ? [
          principal,
          {
            sql: `UPDATE pacientes SET convenio_nome=?,atualizado_em=${agora} WHERE convenio_id=?`,
            params: [dados.nome, id],
          },
        ]
      : [principal],
  );
}
