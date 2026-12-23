import { useSyncExternalStore } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";

export const original = 100;
const niveis = [80, 90, original, 110, 125, 150, 175, 200];
const chave = "sencia-zoom";
const ouvintes = new Set<() => void>();
let atual = original;

export type PassoZoom = "aumentar" | "diminuir" | "original";

export function proximoZoom(valor: number, passo: PassoZoom) {
  if (passo === "original") return original;
  const posicao = niveis.indexOf(valor) + (passo === "aumentar" ? 1 : -1);
  return niveis[posicao] ?? valor;
}

export function lerZoom(texto: string | null) {
  const valor = Number(texto);
  return niveis.includes(valor) ? valor : original;
}

export function passoDaTecla(e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}): PassoZoom | undefined {
  // AltGr arrives as Ctrl+Alt on Windows and must keep typing characters.
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  if (e.key === "+" || e.key === "=") return "aumentar";
  if (e.key === "-" || e.key === "_") return "diminuir";
  if (e.key === "0") return "original";
}

async function aplicar(valor: number) {
  if (isTauri()) await invoke("zoom", { porcentagem: valor });
  atual = valor;
  ouvintes.forEach((avisar) => avisar());
}

export async function mudarZoom(passo: PassoZoom) {
  const valor = proximoZoom(atual, passo);
  if (valor !== atual) {
    await aplicar(valor);
    localStorage.setItem(chave, String(valor));
  }
  window.dispatchEvent(new Event("sencia-zoom"));
}

/** Restores the size used last time on this computer. */
export async function restaurarZoom() {
  const valor = lerZoom(localStorage.getItem(chave));
  if (valor !== original) await aplicar(valor);
}

export const useZoom = () =>
  useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar);
      return () => ouvintes.delete(avisar);
    },
    () => atual,
    () => original,
  );

export const limites = { menor: niveis[0], maior: niveis[niveis.length - 1] };
