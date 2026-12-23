import React from "react";
import ReactDOM from "react-dom/client";
import { isTauri } from "@tauri-apps/api/core";
import { Base } from "./app/Base";
import App from "./App";
import { ValidacaoCampos } from "@/shared/ui/validacao";
import { AvisoZoom } from "@/shared/ui/TamanhoTela";
import { restaurarZoom } from "@/shared/ui/zoom";
import "@/styles/app.css";
import "@/styles/celular.css";

async function iniciar() {
  if (!isTauri() && import.meta.env.DEV) {
    const { prepararNavegador } = await import("./dev/navegador");
    await prepararNavegador();
  }
  if (isTauri()) {
    document.addEventListener("contextmenu", (evento) => {
      const alvo = evento.target;
      if (
        alvo instanceof HTMLElement &&
        (alvo.closest("input, textarea, [contenteditable='true']") ||
          window.getSelection()?.toString())
      )
        return;
      evento.preventDefault();
    });
  }
  await restaurarZoom().catch(() => {});
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <ValidacaoCampos />
      <AvisoZoom />
      <Base>
        {(bloquear, contaNova) => (
          <App bloquear={bloquear} contaNova={contaNova} />
        )}
      </Base>
    </React.StrictMode>,
  );
}

void iniciar();
