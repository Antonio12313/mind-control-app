import { useSyncExternalStore } from "react";

// Same limit as src/styles/celular.css.
const consulta = () => window.matchMedia("(max-width: 760px)");
function assinar(aviso: () => void) {
  const largura = consulta();
  largura.addEventListener("change", aviso);
  return () => largura.removeEventListener("change", aviso);
}
export const useEstreita = () =>
  useSyncExternalStore(
    assinar,
    () => consulta().matches,
    () => false,
  );
