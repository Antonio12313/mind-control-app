export type Parametro = string | number | null;
export type Comando = { sql: string; params: Parametro[] };
type Banco = {
  consultar: (
    sql: string,
    params: Parametro[],
  ) => Promise<Record<string, unknown>[]>;
  executarTransacao: (comandos: Comando[]) => Promise<void>;
};
let adaptador: Banco | undefined;
export function instalarBanco(banco: Banco) {
  adaptador = banco;
}
const banco = async () => adaptador ?? (await import("./native"));
export async function consultar<T = Record<string, unknown>>(
  sql: string,
  params: Parametro[] = [],
): Promise<T[]> {
  return (await banco()).consultar(sql, params) as Promise<T[]>;
}
export async function executarTransacao(comandos: Comando[]) {
  if (comandos.length) await (await banco()).executarTransacao(comandos);
}
