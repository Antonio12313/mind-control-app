import { invoke, isTauri } from "@tauri-apps/api/core";

export async function confirmar(mensagem: string) {
  if (!isTauri()) return window.confirm(mensagem);
  return invoke<boolean>("confirmar", { mensagem });
}
