import { invoke } from "@tauri-apps/api/core";

type Parametro = string | number | null;

export async function consultar(
  sql: string,
  params: Parametro[],
): Promise<Record<string, unknown>[]> {
  return invoke("consultar", { sql, params });
}

export async function executarTransacao(
  comandos: { sql: string; params: Parametro[] }[],
): Promise<void> {
  return invoke("executar_transacao", { comandos });
}
